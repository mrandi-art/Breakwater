import * as T from 'three'
import { cos, distSq, max, PI, sin, sq } from '../core/math'
import type { QualityControl } from './quality'
import type { Game } from '../sim/game'
import { models } from '../sim/vehicle'
import type { Vehicle, CarKind } from '../sim/vehicle'
import type { Materials } from './materials'
import {bodyHeight,CarLibrary,skylineCar} from './car-model'
import {plateGeometry,letterPlate,registration} from './registration'
import {rgb} from './mesh'
import {militaryTrim,TankView} from './action/reinforcements'
import {HelicopterView} from './action/helicopter'
import {Wrecks} from './action/wrecks'
import {DamageSkin} from './deformation'
import {steeringAngle,steeringTilt} from './driver-pose'

// Moulded reflectors use the lens's local coordinates. Fade the fine ridges
// before they become smaller than a pixel at normal driving distance.
function lensMaterial(){
  const lens=new T.MeshPhongMaterial({vertexColors:true,shininess:92,specular:0xab8792})
  lens.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 vLens;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLens=position.xy;
    `)
    s.fragmentShader='varying vec2 vLens;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 cell=abs(vLens)*vec2(18.,33.);
      vec2 q=sin(cell*6.2831853);
      vec2 k=1.-smoothstep(vec2(.24),vec2(.58),fwidth(cell));
      float prisms=1.+.14*q.x*k.x+.26*q.y*k.y;
      float spread=.79+.21*cos(vLens.x*41.);
      outgoingLight=outgoingLight*.53+diffuseColor.rgb*prisms*spread*.79;
      #include <opaque_fragment>
    `)
  }
  return lens
}

const columnAxis=new T.Vector3()
class CarObject {
  root=new T.Group()
  frame=new T.Group()
  body:T.Group
  wheels:{pivot:T.Group;wheel:T.Group;simple:T.Group;z:number}[]=[]
  paint:T.Mesh
  tail:T.Mesh
  private cabinKey=0
  private steering?:T.Object3D
  private plate:T.Mesh
  private plateId=-1
  private plateBuffer?:T.BufferGeometry
  readonly skin=new DamageSkin()
  private copies=new Map<number,T.Group>()
  private doorPaint?:T.Mesh
  private hinge?:T.Object3D
  constructor(public model:CarKind,readonly library:CarLibrary) {
    const {width,wheelbase,radius}=models[model]
    this.body=library.template(model).clone()
    this.copies.set(0,this.body)
    this.paint=this.body.getObjectByName('body') as T.Mesh
    this.tail=this.body.getObjectByName('tail') as T.Mesh
    this.tail.material=lensMaterial()
    this.plate=new T.Mesh(plateGeometry(model,bodyHeight(model),models[model].length),library.plate)
    this.plate.name='Registration'
    this.plate.position.y=-.41
    this.plate.receiveShadow=true
    this.frame.add(this.plate)
    this.root.add(this.frame)
    this.frame.add(this.body)
    for(const x of [-1,1])for(const z of [-1,1]) {
      const pivot=new T.Group()
      pivot.position.set(x*(width*.5-radius*.322),radius,z*wheelbase*.5)
      const wheel=library.wheels.get(model)!.clone()
      const simple=library.simple.get(model)!.clone()
      if(x<0)wheel.rotation.y=simple.rotation.y=PI
      pivot.add(wheel,simple)
      this.root.add(pivot)
      this.wheels.push({pivot,wheel,simple,z})
    }
  }
  private useCabin(side:number,inside:boolean) {
    // Keep the normal body and both hinged versions in the existing pool.
    // The articulated variant is built lazily, only when seen from inside.
    const key=side+(inside?3:0)
    if(key===this.cabinKey)return
    this.cabinKey=key
    const oldTail=this.tail.material
    this.body.removeFromParent()
    let next=this.copies.get(key)
    if(!next){
      next=this.library.template(this.model,side,inside).clone()
      this.copies.set(key,next)
    }
    this.body=next
    this.frame.add(next)
    this.paint=next.getObjectByName('body') as T.Mesh
    this.hinge=next.getObjectByName('Hinge')
    this.steering=next.getObjectByName('Steering wheel')
    this.doorPaint=next.getObjectByName('door-body') as T.Mesh|undefined
    this.tail=next.getObjectByName('tail') as T.Mesh
    this.tail.material=oldTail
  }
  sync(c:Vehicle,night:number,cheap:boolean,g:Game,inside:boolean) {
    const rider=g.jobs.sunline.rider
    const a=g.access?.car===c?g.access:rider?.car===c&&rider.open>0?rider:null
    this.useCabin(a?.side??0,inside)
    if(this.steering){
      const t=steeringTilt(c.kind)
      this.steering.quaternion.setFromAxisAngle(columnAxis.set(0,-sin(t),cos(t)),steeringAngle(c))
    }
    this.skin.sync(c,this.body,this.plate)
    const plateId=c.owner?-c.id:c.id
    if(this.plateId!==plateId||this.plateBuffer!==this.plate.geometry){
      this.plateBuffer=this.plate.geometry
      this.plateId=plateId
      letterPlate(this.plate.geometry,registration(c.id,c.owner,c.kind))
    }
    if(this.hinge)this.hinge.rotation.y=a?.rotation??0
    this.root.position.set(c.x,c.y,c.z)
    this.root.rotation.y=-c.h
    this.frame.position.y=.41+c.bounce
    this.body.position.y=-.41
    this.frame.rotation.set(-c.pitch,0,-c.roll)
    this.paint.material=this.library.paint(c.color)
    if(this.doorPaint)this.doorPaint.material=this.paint.material
    const tail=this.tail.material as T.MeshPhongMaterial
    const lit=c.role==='parked'||c.role==='loose'||g.garage.active&&c.id===g.ride?.id?0:max(night,g.rain*.46)
    tail.color.setScalar(c.brake?6.42:.62+lit*2.13)
    for(const {pivot,wheel,simple,z} of this.wheels){
      wheel.visible=!cheap
      simple.visible=cheap
      pivot.rotation.y=z===-1?-.52*c.steer:0
      wheel.rotation.x=simple.rotation.x=-c.wheel-(z>0?c.rearSpin:0)
    }
  }
}
export class Contacts {
  mesh:T.InstancedMesh
  private matrix=new T.Matrix4()
  private scale=new T.Vector3()
  constructor(m:Materials,max=1024){
    this.mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),m.contact,max)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=2
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.count=0
  }
  reset(){this.mesh.count=0}
  add(x:number,y:number,z:number,h:number,w:number,d:number){
    if(this.mesh.count>=this.mesh.instanceMatrix.count)return
    this.matrix.makeRotationY(-h).scale(this.scale.set(w,1,d)).setPosition(x,y+.021,z)
    this.mesh.setMatrixAt(this.mesh.count++,this.matrix)
  }
  finish(){this.mesh.instanceMatrix.needsUpdate=true}
}

export class Cars {
  library:CarLibrary
  private wrecks=new Wrecks()
  private tanks:TankView[]=[]
  private transports:T.Group[]=[]
  private helicopter?:HelicopterView
  root=new T.Group()
  near=new Map<number,CarObject>()
  private pool=new Map<CarKind,CarObject[]>()
  private groups=new Map<CarKind,T.InstancedMesh>()
  private skyline=new Map<CarKind,T.InstancedMesh>()
  private batches:T.InstancedMesh[]=[]
  private matrix=new T.Matrix4()
  constructor(readonly m:Materials) {
    this.library=new CarLibrary(m)
    this.root.add(this.wrecks.root)
    const farMat=new T.MeshPhongMaterial({vertexColors:true,shininess:60,specular:0x626568})
    // Each low-detail model stays a single instanced draw. Its vertex tags
    // retain glass, chrome, bodywork and lamp response through the LOD transition.
    farMat.onBeforeCompile=s=>{
      s.uniforms.cityCube=m.env
      s.vertexShader='attribute float surfaceId; attribute vec2 trafficLights; varying vec3 vSurface;\n'+s.vertexShader.replace('#include <color_vertex>',`
        vColor=color;
        vSurface=vec3(.0);
        if(surfaceId==1.){
          vColor*=instanceColor;
          vSurface.xy=vec2(.107,.52);
        }else if(surfaceId==2.)vSurface.xy=vec2(.324,.61);
        else if(surfaceId==3.)vSurface.xy=vec2(.36,.76);
        else if(surfaceId==4.)vSurface.z=.48+trafficLights.x;
        else if(surfaceId==5.)vSurface.z=.72+trafficLights.y;
      `)
      s.fragmentShader='uniform samplerCube cityCube; varying vec3 vSurface;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        if(vSurface.x>0.){
          vec3 toEye=normalize(vViewPosition);
          vec3 dir=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);
          float facing=max(0.,1.-abs(dot(toEye,normal)));
          outgoingLight=mix(outgoingLight,textureCube(cityCube,dir).rgb,mix(vSurface.x,vSurface.y,pow(facing,4.)));
        }
        outgoingLight+=diffuseColor.rgb*vSurface.z;
        #include <opaque_fragment>
      `)
    }
    m.fireLights?.receive(farMat)
    const batch=(geometry:T.BufferGeometry,near:boolean)=>{
      const mesh=new T.InstancedMesh(geometry,farMat,256)
      mesh.geometry.setAttribute('trafficLights',new T.InstancedBufferAttribute(new Float32Array(256*2),2).setUsage(T.DynamicDrawUsage))
      mesh.frustumCulled=false;mesh.castShadow=near;mesh.receiveShadow=near
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,new T.Color())
      mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
      this.batches.push(mesh)
      this.root.add(mesh)
      return mesh
    }
    for(const kind of Object.keys(models) as CarKind[]) {
      this.pool.set(kind,[])
      this.groups.set(kind,batch(this.library.distant(kind),true))
      this.skyline.set(kind,batch(skylineCar(kind),false))
    }
  }
  update(g:Game,contacts:Contacts,night:number,quality:QualityControl,inside=false) {
    const p=g.p
    const air=g.law.helicopter
    if(air&&!this.helicopter){
      this.helicopter=new HelicopterView(this.m)
      this.root.add(this.helicopter.root)
    }
    if(this.helicopter){
      this.helicopter.root.visible=!!air
      if(air)this.helicopter.update(air,night)
    }
    this.wrecks.start()
    for(const trim of this.transports)trim.visible=false
    for(const tank of this.tanks)tank.root.visible=false
    let tanks=0,transports=0
    const selected=new Set<number>()
    for(const mesh of this.batches)mesh.count=0
    const cutoff=sq(quality.standby?48:quality.cheap?23:quality.level==='performance'?49:quality.level==='balanced'?67:91)
    for(const c of g.autos){
      const d2=distSq(c,p)
      if (d2>sq(quality.settings.carFar) || (c!==g.ride&&!quality.visible(c,c.y+.86,max(3.2,c.model.length*.5+.44),quality.cheap?0:14)))continue
      const display=c===g.ride&&g.garage.preview?g.garage.preview:c
      const {length,width}=display.model
      if (d2<sq(92)) {
        contacts.add(c.x,c.y,c.z,c.h,width*1.58,length*1.33)
        if(d2<sq(26)){
          contacts.add(c.x,c.y,c.z,c.h,width*1.29,length*1.24)
          // A wide, soft cabin shadow alone leaves the tyres apparently floating.
          const lateral=width*.5-display.model.radius*.322
          const s=sin(c.h),b=cos(c.h),half=display.model.wheelbase*.5
          for(let l=-1;l<=1;l+=2)for(let k=-1;k<=1;k+=2){
            contacts.add(c.x+b*l*lateral-s*k*half,c.y,c.z+s*l*lateral+b*k*half,c.h,.61,.95)
          }
        }
      }
      if(c.wreckedAt!==undefined){
        this.wrecks.add(c,this.library,!quality.cheap&&d2<sq(quality.settings.carNear))
        continue
      }
      if(c.service==='tank'){
        if(!this.tanks[tanks]){
          const tank=new TankView(this.m,this.tanks[0])
          this.root.add(tank.root)
          this.tanks.push(tank)
        }
        const tank=this.tanks[tanks++]
        tank.root.visible=true
        tank.update(c,d2<sq(quality.cheap?24:48),g.law.tanks.poses.get(c),g.time)
        continue
      }
      if(c.service==='military'){
        if(!this.transports[transports]){
          const trim=this.transports[0]?.clone()??militaryTrim(this.m)
          this.root.add(trim)
          this.transports.push(trim)
        }
        const trim=this.transports[transports++]
        trim.visible=true
        trim.position.set(c.x,c.y+c.bounce,c.z)
        trim.rotation.set(-c.pitch,-c.h,-c.roll,'YXZ')
      }
      if(c===g.ride || c===g.access?.car || d2<sq(quality.settings.carNear+(this.near.has(c.id)?3:0))) {
        let obj=this.near.get(c.id)
        if(obj&&obj.model!==display.kind) {
          obj.skin.clear()
          obj.root.removeFromParent()
          this.pool.get(obj.model)!.push(obj)
          obj=undefined
        }
        if (!obj) {
          obj=this.pool.get(display.kind)!.pop()??new CarObject(display.kind,this.library)
          this.near.set(c.id,obj)
          this.root.add(obj.root)
        }
        selected.add(c.id)
        obj.sync(display,night,quality.cheap||d2>sq(13.85),g,inside&&c===g.ride)
      }else {
        const mesh=(d2<cutoff?this.groups:this.skyline).get(c.kind)!
        if(mesh.count>=mesh.instanceMatrix.count)continue
        const i=mesh.count++
        const lamps=c.role==='parked'||c.role==='loose'?0:max(night,g.rain*.57)
        mesh.geometry.getAttribute('trafficLights').setXY(i,lamps*2.78,c.brake?5.2:lamps*1.68)
        this.matrix.makeRotationY(-c.h).setPosition(c.x,c.y,c.z)
        mesh.setMatrixAt(i,this.matrix)
        mesh.setColorAt(i,rgb(c.color))
      }
    }
    this.wrecks.finish()
    for (const [id,obj] of this.near)if(!selected.has(id)) {
      this.near.delete(id)
      obj.skin.clear()
      obj.root.removeFromParent()
      this.pool.get(obj.model)!.push(obj)
    }
    for(const m of this.batches) {
      m.visible=m.count>0
      if(!m.count)continue
      m.instanceMatrix.needsUpdate=true
      m.instanceColor!.needsUpdate=true
      m.geometry.getAttribute('trafficLights').needsUpdate=true
    }
  }
}
