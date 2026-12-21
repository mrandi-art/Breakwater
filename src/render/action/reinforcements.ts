import * as T from 'three'
import {cos,mod,PI,sin,smooth} from '../../core/math'
import type {Vehicle} from '../../sim/vehicle'
import type {Turret} from '../../sim/action/tank-fire'
import type {Materials} from '../materials'
import {Batch} from '../mesh'
import {stencil} from './insignia'

const olive=0x596644,light=0x7d8559,shade=0x384330,black=0x1c2322,steel=0x454d4a
const cream=0xede5c4,gold=0xe2b650
function lightbar(b:Batch,lamps:Batch,y:number){
  b.box(0,y+.051,-.09,1.167,.08,.299,black)
  b.box(0,y+.123,-.09,.293,.086,.235,steel)
  lamps.box(-.352,y+.122,-.09,.391,.104,.244,0xff3532)
  lamps.box(.352,y+.122,-.09,.391,.104,.244,0x338aff)
}

/** Fits both detail levels of the Mesa Trail. Keep its door, wheel,
 * suspension and body damage logic in the existing vehicle renderer. */
export function militaryTrim(m:Pick<Materials,'matte'|'solid'|'detail'>){
  const root=new T.Group()
  const b=new Batch(m.detail),lamps=new Batch(m.matte)
  root.name='Military police transport'
  lightbar(b,lamps,1.88)
  for(const s of [-1,1]){
    b.box(s*.727,1.863,.792,.063,.124,1.866,black)
    for(const z of [.323,1.46])b.box(0,1.924,z,1.497,.071,.122,steel)
    b.box(s*1.002,.801,.021,.039,.487,1.821,shade)
    b.box(s*1.028,.948,.021,.028,.051,1.811,gold)
    b.box(s*1.027,.716,.46,.029,.113,.813,cream)
    stencil(b.frame(s*1.032,.739,-.409,s*PI/2),'MP',.279)
    b.tube([s*.459,.346,-2.43],[s*.459,.968,-2.44],.058,black)
    b.tube([s*.459,.968,-2.44],[s*.459,1.08,-2.259],.058,black)
    b.box(s*.644,1.107,-1.731,.021,.012,1.02,cream)
    lamps.box(s*.493,1.748,2.001,.341,.05,.071,s<0?0xff3532:0x328bff)
  }
  b.tube([-.714,.592,-2.427],[.714,.592,-2.427],.042,steel)
  b.tube([-.496,.913,-2.427],[.496,.913,-2.427],.044,steel)
  b.box(0,.847,-2.256,.611,.47,.3,olive)
  b.finish(root,{name:'Military police markings'})
  lamps.finish(root,{name:'Transport lights',cast:false})
  return root
}

const half=2.187,r=.446,around=4*half+2*PI*r,count=48
export function tankBody(m:Pick<Materials,'matte'|'solid'|'detail'>,root:T.Group){
  const b=new Batch(m.detail),lights=new Batch(m.matte)
  const cabin=new Batch(m.detail),bar=new Batch(m.matte),gun=new Batch(m.detail)
  b.loft([[.241,.772,2.116],[.755,1.043,2.565],[1.069,1.106,2.648],
    [1.402,1.026,2.188,0,.16]],olive,16,.221)
  b.box(0,.615,2.335,1.687,.366,.269,shade)
  for(let j=-5;j<=5;j++)b.box(j*.118,.935,2.59,.068,.331,.07,black)
  b.box(0,1.403,1.66,1.532,.079,1.15,shade)
  for(let j=-3;j<=3;j++)b.box(0,1.454,1.689+j*.128,1.323,.054,.054,steel)
  b.box(0,.847,-2.563,1.487,.268,.157,shade)
  b.box(0,.835,-2.655,1.398,.061,.023,cream)
  b.loft([[1.373,.914,1.053],[1.554,.939,1.08]],black,16)
  cabin.loft([[1.499,1.048,1.22,0,.048],[1.763,1.069,1.314,0,.048],
    [2.182,.827,1.019,0,.096]],olive,12,.457)
  cabin.loft([[2.181,.784,.997,0,.096],[2.267,.717,.949,0,.096]],light,12,.434)
  cabin.box(0,2.282,-.09,1.013,.204,.303,shade)
  lightbar(cabin,bar,2.39)
  cabin.tube([.292,2.266,.531],[.292,2.331,.531],.373,shade,12)
  cabin.tube([.292,2.331,.531],[.292,2.367,.531],.319,light,12)
  cabin.box(-.381,2.306,.658,.299,.13,.311,black)
  cabin.tube([-.681,2.162,.754],[-.686,2.86,.953],.017,black,5,.009)
  cabin.box(0,1.865,-1.117,.777,.543,.414,shade)
  gun.tube([0,1.88,-1.21],[0,1.902,-3.284],.131,olive,12,.091)
  gun.tube([0,1.898,-2.869],[0,1.904,-3.34],.125,shade,12,.121)
  gun.tube([0,1.902,-3.331],[0,1.902,-3.349],.085,black,12)
  for(const s of [-1,1]){
    const x=s*1.041
    b.box(x,.485,0,.452,.809,2*half,black)
    for(const z of [-half,half]){
      b.tube([x-.218,.49,z],[x+.218,.49,z],.428,black,14)
    }
    for(let i=-3;i<=3;i++){
      const z=i*.693
      b.tube([x+.155*s,.483,z],[x+s*.237,.483,z],.34,steel,12)
      b.tube([x+.228*s,.483,z],[x+s*.254,.483,z],.274,shade,12)
      b.tube([x+.252*s,.483,z],[x+s*.269,.483,z],.104,light,8)
    }
    b.box(x,1.051,0,.557,.191,5.279,shade)
    for(let j=-2;j<=2;j++){
      b.box(s*1.182,1.057,j*.914,.266,.389,.877,j%2?olive:light)
      b.box(s*1.317,1.096,j*.914,.021,.04,.796,shade)
      for(const d of [-1,1])b.box(s*1.322,.948,j*.914+d*.331,.022,.052,.052,steel)
    }
    cabin.box(s*.998,1.868,.194,.129,.409,1.64,shade)
    cabin.box(s*1.064,1.88,.576,.024,.343,.15,cream)
    cabin.box(s*1.064,1.88,.399,.024,.343,.077,gold)
    stencil(cabin.frame(s*1.067,1.883,-.167,s*PI/2),'MP',.282)
    b.box(s*.88,1.466,1.861,.228,.21,.755,light)
    b.box(s*.982,.919,-2.584,.438,.273,.201,black)
    lights.box(s*.982,.903,-2.694,.326,.105,.018,0xffefbd)
    lights.box(s*1.073,.907,2.644,.309,.12,.021,0xe74434)
    b.box(s*.637,1.354,-2.093,.271,.158,.41,shade)
  }
  b.finish(root,{name:'Sunport tank'})
  lights.finish(root,{name:'Armoured vehicle lights',cast:false})
  const turret=new T.Group(),pivot=new T.Group()
  turret.name='Turret'
  pivot.name='Recoil'
  root.add(turret)
  turret.add(pivot)
  cabin.finish(turret,{name:'Turret armour'})
  bar.finish(turret,{name:'Turret lightbar',cast:false})
  pivot.position.set(0,1.9,-1.21)
  gun.finish(pivot,{name:'Tank cannon'})!.position.set(0,-1.9,1.21)
}

/** All moving tread pads share one instanced draw. Distance travelled,
 * including reverse, drives their position along the loop. */
export class TankView {
  readonly root=new T.Group()
  private pads:T.InstancedMesh
  private turret:T.Object3D
  private pivot:T.Object3D
  private pose=new T.Matrix4()
  constructor(m:Pick<Materials,'matte'|'solid'|'detail'>,template?:TankView){
    this.root.name='Tracked patrol'
    if(template){
      for(const child of template.root.children)if(child!==template.pads)this.root.add(child.clone())
    }else tankBody(m,this.root)
    this.turret=this.root.getObjectByName('Turret')!
    this.pivot=this.root.getObjectByName('Recoil')!
    const pad=template?.pads.geometry??new Batch().box(0,0,0,.487,.068,around/count*.86,steel)
      .box(0,.043,0,.408,.033,.071,black).geometry()
    this.pads=new T.InstancedMesh(pad,m.solid,count*2)
    this.pads.name='Moving treads'
    this.pads.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.pads.frustumCulled=false
    this.root.add(this.pads)
  }
  update(c:Vehicle,near:boolean,pose?:Turret,time=0){
    this.root.position.set(c.x,c.y,c.z)
    this.root.rotation.set(-c.pitch*.34,-c.h,-c.roll*.36,'YXZ')
    this.turret.rotation.y=pose?c.h-pose.heading:0
    this.pivot.rotation.x=pose?.pitch??0
    const age=pose?time-pose.flash:1
    const recoil=smooth(0,.055,age)*(1-smooth(.055,.42,age))
    this.pivot.position.z=-1.21+recoil*.274
    this.pads.visible=near
    if(!near)return
    for(let i=0;i<count;i++){
      let t=mod(i*around/count-c.wheel*c.model.radius,around)
      const side=t<around/2?1:-1
      t%=around/2
      const a=Math.max(0,t-2*half)/r
      const y=.488+side*r*cos(a)
      const z=side*(a?half+r*sin(a):t-half)
      this.pose.makeRotationX(a+(side<0?PI:0))
      this.pads.setMatrixAt(i,this.pose.setPosition(-1.041,y,z))
      this.pads.setMatrixAt(i+count,this.pose.setPosition(1.041,y,z))
    }
    this.pads.instanceMatrix.needsUpdate=true
  }
}
