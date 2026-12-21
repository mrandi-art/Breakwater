import {cabin,pierLamps,pierY,rimAngle,wheel} from '../world/pier'
import * as T from 'three'
import { cos, distSq, max, sin, smooth, sq, translate } from '../core/math'
import type { Point } from '../core/math'
import type { Game } from '../sim/game'
import type { QualityControl } from './quality'
import { signal } from '../world/roads'
import { entranceLights,lampTone,type Tone } from './night-streets'
import { activeLights,bikeLampPosition,facing,headlightTone,lampPosition,lenses } from './vehicle-lights'

const capacity=512
const white:Tone=[1,.907,.746],amber:Tone=[1,.698,.388]
const red:Tone=[1,.044,.021],blue:Tone=[.081,.351,1],green:Tone=[.072,1,.314],yellow:Tone=[1,.513,.027]
const lamps:Tone[]=[[1,.51,.17],[1,.17,.29],[1,.38,.21],[.15,1,.67],[.27,.59,1],[1,.16,.75]]
const signalOffsets=[-6.34,-1.09]
const rings=[15.8,13.78,8.84,4.59]
const sides=[-1,1]

/** Slow smooth light-bar pattern, shared by the roof lenses and the road. */
export function flash(t:number,id:number){
  return .5+.5*sin(t*11.6+id*2.18)
}

/** Billboard glow for small light sources. One translucent instanced draw for all emitters.
 * Pixel size has a soft floor. Real lens geometry and walls occlude their own flares. */
export class Glows {
  geo=new T.InstancedBufferGeometry()
  private pos=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  private tint=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  mesh:T.Mesh
  private n=0
  private point=new T.Vector3()
  constructor(){
    const quad=new T.PlaneGeometry(1,1)
    this.geo.setIndex(quad.index)
    this.geo.setAttribute('position',quad.attributes.position)
    this.geo.setAttribute('emit',this.pos)
    this.geo.setAttribute('tint',this.tint)
    const mat=new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false,
      fog:true,uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),
      vertexShader:`
        #ifdef FOG_EXP2
          uniform float fogDensity;
        #endif
        attribute vec4 emit;
        attribute vec4 tint;
        varying vec2 vUV;
        varying vec4 vCol;
        void main(){
          vec4 center=viewMatrix*vec4(emit.xyz,1.);
          float depth=max(.1,-center.z);
          float diameter=max(emit.w,depth*.012);
          // Clear the housing without shifting the light off its axis at
          // the edge of the frame. Keep depth testing against foregrounds.
          center.xyz*=1.-min(depth*.18,min(.227,emit.w*.091))/depth;
          center.xy+=position.xy*diameter;
          vUV=position.xy*2.;
          vCol=tint;
          vCol.w*=smoothstep(.17,.85,depth);
          #ifdef FOG_EXP2
            float path=fogDensity*depth;
            vCol.w*=exp(-path*path);
          #endif
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        varying vec2 vUV;
        varying vec4 vCol;
        void main(){
          float r2=dot(vUV,vUV);
          float halo=.226*exp(-r2*7.43)+.688*exp(-r2*54.);
          float glint=.252*exp(-abs(vUV.y)*42.-abs(vUV.x)*3.9);
          float core=exp(-r2*287.);
          vec3 energy=vCol.rgb*(halo+glint)+mix(vCol.rgb,vec3(1.),.34)*core;
          gl_FragColor=vec4(energy,vCol.w*(1.-smoothstep(.73,1.,r2)));
        }`,
    })
    this.mesh=new T.Mesh(this.geo,mat)
    this.mesh.name='Vehicle and street lights'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=7
    this.geo.instanceCount=0
  }
  private emit(p:Point,y:number,diameter:number,color:Tone,strength:number) {
    if(strength<.016||this.n>=capacity)return
    this.pos.setXYZW(this.n,p.x,y,p.z,diameter)
    this.tint.setXYZW(this.n,color[0],color[1],color[2],strength)
    this.n++
  }
  update(g:Game,q:QualityControl,night:number,view:T.PerspectiveCamera){
    this.n=0
    const headlight=max(night,g.rain*.62)
    const eye=view.position
    const {carNear,carFar}=q.settings
    for(const c of g.autos){
      if(!activeLights(c)||g.garage.active&&c===g.ride)continue
      if(c.role!=='police'&&!c.brake&&headlight<.025)continue
      const d2=distSq(c,g.p)
      if(d2>sq(carFar)||!q.visible(c,c.y+1.4,4))continue
      const fade=1-smooth(carFar*.48,carFar,Math.sqrt(d2))
      const rig=lenses(c.kind),moving=c===g.ride||c===g.access?.car||d2<sq(carNear)
      const head=headlightTone(c.kind)
      const rear=c.brake?.68+.41*headlight:.31*headlight
      const flashAmount=flash(g.time,c.id)
      for(const s of sides){
        const p=lampPosition(this.point,c,rig.front,s,moving)
        const power=fade*headlight*facing(eye,p,c,true)
        if(power>.015&&g.city.trace(eye,p,max(eye.y,p.y),.02,true)===1)
          this.emit(p,p.y,2.42+g.rain*.53,head,power*1.36)
        lampPosition(p,c,rig.rear,s,moving)
        const tail=fade*rear*facing(eye,p,c,false)
        if(tail>.015&&g.city.trace(eye,p,max(eye.y,p.y),.02,true)===1)
          this.emit(p,p.y,c.brake?1.84:1.29,red,tail)
        if(c.role==='police'){
          const bar=translate(c,c.h,.09,s*.356)
          const f=s>0?flashAmount:1-flashAmount
          this.emit(bar,c.y+c.model.height+.13-s*c.roll*.356,1.98+1.09*f,s>0?blue:red,(.16+f*.84)*fade)
        }
      }
    }
    const bike=g.bikes.active
    if(bike&&!bike.down){
      const p=this.point
      const rear=facing(eye,bikeLampPosition(p,bike,false),bike,false)
      if(rear>.025)this.emit(p,p.y,bike.brake?1.29:.954,red,rear*(bike.brake?.94:.23*headlight))
      if(headlight>.015)for(const s of sides){
        if(bike.kind==='cruiser'&&s<0)continue
        const amount=facing(eye,bikeLampPosition(p,bike,true,s),bike,true)
        if(amount>.015)this.emit(p,p.y,bike.kind==='sport'?1.62:2.32,headlightTone(bike.kind),amount*headlight)
      }
    }
    if(night>.02){
      this.street(g,q,night,eye)
      this.pier(g,q,night,eye)
    }
    this.geo.instanceCount=this.n
    this.mesh.visible=this.n>0
    this.pos.needsUpdate=this.tint.needsUpdate=true
  }
  private street(g:Game,q:QualityControl,night:number,eye:T.Vector3){
    const far=q.cheap?120:218
    for(const light of g.city.furniture.lights){
      if(g.effects.debris.fallen.has(light))continue
      const d2=distSq(light,g.p)
      if(d2>sq(far)||!q.visible(light.bulb,light.height,2.4))continue
      const strength=night*.89*(1-smooth(far*.42,far,Math.sqrt(d2)))
      this.emit(light.bulb,light.height+.095,light.style==='park'?2.73:4.72,lampTone(light),strength)
    }
    // Match the two active discs on the crossarm, including the amber phase.
    for(const p of g.city.furniture.signals){
      if(g.effects.debris.fallen.has(p))continue
      const d2=distSq(p,g.p)
      if(d2>sq(110)||!q.visible(p,5.8,7))continue
      const front=(eye.z-p.z)*cos(p.h)-(eye.x-p.x)*sin(p.h)
      if(front<=0)continue
      const state=signal(p.junction,p.vertical,g.time)
      const y=state==='red'?6.161:state==='green'?5.311:5.736
      const tone=state==='red'?red:state==='green'?green:yellow
      const strength=.74*night*smooth(0,5,front)*(1-smooth(53,110,Math.sqrt(d2)))
      for(const x of signalOffsets)this.emit(translate(p,p.h,-.231,x),y+.14,1.84,tone,strength)
    }
    const range=q.cheap?26:60
    for(const p of entranceLights(g.city)){
      const d2=distSq(p,g.p)
      if(d2>sq(range)||p.face*(eye.x-p.x)<0||!q.visible(p,2.85,3))continue
      const strength=night*.413*(1-smooth(range*.49,range,Math.sqrt(d2)))
      for(const side of sides){
        this.point.set(p.x,2.835,p.z+side*p.span)
        this.emit(this.point,this.point.y,1.67,p.tone,strength)
      }
    }
  }
  private pier(g:Game,q:QualityControl,night:number,eye:T.Vector3){
    const far=q.cheap?199:320
    const fade=night*(1-smooth(far*.66,far,Math.sqrt(distSq(wheel,eye))))
    if(fade<.015)return
    for(const p of pierLamps){
      const y=pierY(p.x)+4.56
      if(q.visible(p,y,2))this.emit(p,y,3.61,amber,fade*.89)
    }
    if(!q.visible(wheel,wheel.y,24))return
    const side=eye.x>wheel.x?1:-1
    for(let j=0;j<wheel.seats;j++){
      const tone=lamps[j%lamps.length]
      const a=rimAngle(g.time,j)
      const strength=.66+.23*sin(g.time*2.38-j*1.047)
      for(const r of rings){
        const x=wheel.x+side*(1.5+r*.034)
        const z=wheel.z+r*sin(a)
        this.emit({x,z},wheel.y-r*cos(a),r>9?3.16:2.68,tone,fade*strength)
      }
      const c=cabin(g.time,j)
      this.emit({x:c.x+side*1.82,z:c.z},c.y,2.52,white,fade*.68)
    }
  }
}
