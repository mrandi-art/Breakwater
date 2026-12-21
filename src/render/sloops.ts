import * as T from 'three'
import {cos,distSq,min,sin,sq} from '../core/math'
import type {Game} from '../sim/game'
import {departures,underSail} from '../world/offshore'
import type {SeaView} from '../world/tides'
import {waterHeight} from '../world/tides'
import {Batch,shade} from './mesh'
import type {XYZ} from './mesh'
import type {QualityControl} from './quality'

const panels=[
  [0xe34a36,0xffad40,0x2e415b],[0x009e9e,0x73e0d1,0x173b57],
  [0x425e9e,0x92c9dd,0x1b344d],[0xe08d1c,0xf9d149,0x673739]
]
const white=0xfffbeb,trim=0xdfdbc7,chrome=0x7c8b93,timber=0xb97641,glass=0x183545

/** Compound curvature across the roach and up the leech. Both sails take
 * the same offshore breeze, including on a reciprocal tack. */
function sail(b:Batch,jib:boolean,tack:number,theme:number){
  const [one,two,dark]=panels[theme]
  const point=(u:number,v:number):XYZ=>{
    const taper=1-.988*v
    const z=-1.05+(jib?-4.92*(1-u):4.94*u)*taper
    const curve=Math.sin(Math.PI*u)
    const x=tack*(u*(jib?.99:1.35)+curve*(.72-.46*v))*taper
    const y=(jib?1.32:2.55)+v*(jib?11.4:12.47)+u*(jib?.65:.18)*taper
    return [x,y,z]
  }
  for(let k=0;k<11;k++){
    const c=jib?(k<2?two:k===2?dark:white):
      [dark,one,one,two,white,white,white,white,one,two,white][k]
    for(let j=0;j<5;j++){
      const u=j/5,a=(j+1)/5,v=k/11,d=(k+1)/11
      const low=point(u,v),next=point(a,v)
      b.quad(low,next,point(a,d),point(u,d),shade(c,.944+.046*j))
      if(k>0&&k%2===0)b.tube(low,next,.021,trim,3,.021,false)
    }
  }
}

export function sloopGeometry(tack:number,theme:number){
  const b=new Batch()
  const [paint,accent,navy]=panels[theme]
  const hull=[[-6.32,.035,1.23],[-4.5,.936,1.12],[-2.2,1.62,1.01],[.5,1.87,.92],
    [2.74,1.86,.93],[4.89,1.58,.96],[5.78,1.37,1.03]]
  for(let j=0;j<hull.length-1;j++){
    const ring=(k:number,s:number,r:number):XYZ=>{
      const [z,width,deck]=hull[k]
      return [s*width*[.47,.89,.97,.99,1,1.02][r],[-1.12,.12,.56,.67,deck-.078,deck][r],z]
    }
    for(const s of [-1,1]){
      for(let r=0;r<5;r++){
        b.quad(ring(j,s,r),ring(j+1,s,r),ring(j+1,s,r+1),ring(j,s,r+1),[navy,paint,accent,navy,white][r])
      }
      b.tube(ring(j,s,5),ring(j+1,s,5),.047,chrome,4,.047,false)
    }
    b.quad(ring(j,-1,5),ring(j,1,5),ring(j+1,1,5),ring(j+1,-1,5),trim)
  }
  b.box(0,.42,5.78,2.73,1.18,.06,navy)
  b.box(0,.24,5.87,2.1,.132,.23,timber)
  b.box(0,1.234,.1,2.27,.46,4.62,white)
  b.box(0,1.545,.1,2.21,.24,4.21,glass)
  b.box(0,1.725,.1,2.31,.14,4.38,white)
  b.box(0,1.02,3.98,2.11,.18,2.65,timber)
  for(const s of [-1,1]){
    for(let j=-1;j<=1;j++)b.box(1.116*s,1.542,1.33*j,.13,.26,.092,white)
    b.box(s*1.13,1.2,3.84,.29,.36,2.14,trim)
    b.tube([0,11,-1],[s*1.73,1,.29],.022,chrome,3,.022,false)
    for(let i=0;i<3;i++)b.sphere(1.82*s,.36,i*1.15-.67,.057,.132,.179,glass,6)
  }
  b.tube([0,1,-1.05],[0,15.44,-1.05],.094,chrome,6,.056)
  b.tube([0,2.51,-1.05],[tack*1.36,2.68,3.95],.086,chrome,6)
  b.tube([0,15.35,-1.05],[0,1,5.62],.024,chrome,3,.024,false)
  b.tube([0,12.91,-1.05],[0,1.22,-6.19],.035,chrome,3,.035,false)
  b.tube([-1.48,8.24,-1.05],[1.48,8.24,-1.05],.047,chrome,4)
  sail(b,true,tack,theme);sail(b,false,tack,theme)
  // Helmsman beside the tiller.
  b.tube([.93,1.29,4.2],[.89,1.87,4.16],.168,accent,6,.233)
  b.sphere(.89,2.01,4.14,.127,.148,.126,0x8e5539,6)
  b.sphere(.89,2.12,4.13,.142,.071,.162,white,6)
  b.tube([.87,1.81,4.04],[.46,1.45,3.84],.056,0x9c6842,5)
  return b.geometry()
}

function wakeGeometry(){
  const b=new Batch()
  const alpha:number[]=[]
  for(const side of [-1,1])for(let j=0;j<3;j++)for(let k=0;k<34;k++){
    const point=(i:number,outer:boolean):XYZ=>{
      const u=i/34
      const r=(j>0?1.34:0)+u*(j>0?5:7.11)+.14*sin(i*2.54+j)
      const width=(j>0?.86:.48)*(1-.58*u)
      return [side*(r+(outer?width:0)),.024+(j+1)*.008,(j>0?3.02+j*1.56:-5.88)+24*u+.36*sin(i*.99)]
    }
    b.quad(point(k,false),point(k,true),point(k+1,true),point(k+1,false),0xe0fcfa)
    const a=(1-k/34)*(.55+.26*sin(k*4+j))
    alpha.push(a,.02,.02,a*.87)
  }
  const g=b.geometry()
  const colors=alpha.flatMap((a,i)=>[...b.col.slice(i*3,i*3+3),a])
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  return g
}

export class Sailing {
  root=new T.Group()
  private boats
  private lamps=new T.MeshBasicMaterial({vertexColors:true})
  constructor(){
    const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    const foam=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
    foam.forceSinglePass=true
    const wake=wakeGeometry()
    const b=new Batch()
    b.sphere(0,15.38,-1.05,.137,.18,.137,white,5)
    b.sphere(1.57,1.27,4.81,.14,.12,.12,0x33ffa2,5)
    b.sphere(-1.57,1.27,4.81,.14,.12,.12,0xff3627,5)
    b.box(0,1.55,2.23,1.587,.207,.09,0xffc17a)
    const bulbs=b.geometry(),designs=new Map<number,T.BufferGeometry>()
    this.boats=departures.map(({paint,lane})=>{
      const key=paint+4*lane
      if(!designs.has(key))designs.set(key,sloopGeometry(lane?-1:1,paint))
      const body=new T.Mesh(designs.get(key)!,cloth)
      const lights=new T.Mesh(bulbs,this.lamps)
      const trail=new T.Mesh(wake,foam)
      body.name='Sunport sloop'
      body.add(lights)
      this.root.add(body,trail)
      return {body,lights,trail}
    })
  }
  update(g:Game,q:QualityControl,night:number,view:SeaView){
    this.root.visible=g.p.x<(q.cheap?84:238)
    if(!this.root.visible)return
    this.lamps.color.setScalar(.65+night*2.49)
    const reach=q.cheap?297:g.flight.active?542:417
    for(const [i,{body,lights,trail}] of this.boats.entries()){
      const p=underSail(i,g.time,g.rain),d=distSq(g.p,p)
      body.visible=d<sq(reach)&&q.visible(p,6,15)
      trail.visible=body.visible&&d<sq(q.cheap?159:235)
      if(!body.visible)continue
      const level=waterHeight(p,g.time,g.rain,view)
      body.position.set(p.x,level+p.heave,p.z)
      body.rotation.set(p.pitch,-p.h,p.roll,'YXZ')
      lights.visible=night>.27
      if(trail.visible){
        trail.position.set(p.x,level+.027,p.z)
        trail.rotation.y=-p.h
        trail.scale.x=1+.041*sin(g.time*3.2+i)
        trail.scale.z=.95+.09*min(1,g.rain)+.04*cos(g.time*2.43+i)
      }
    }
  }
}
