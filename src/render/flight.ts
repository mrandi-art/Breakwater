import * as T from 'three'
import {cos,distSq,PI,sin,smooth,sq} from '../core/math'
import {airframe} from '../world/airfields'
import type {Game} from '../sim/game'
import type {Contacts} from './cars'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {Batch} from './mesh'
import {tourHelicopter} from './aircraft-model'
import {aircraftFrame,gripPosition} from './pilot'
import {Avionics} from './avionics'
import {PadView} from './airfields'

function sticks(m:Materials){
  return [-1,1].flatMap(d=>[-1,1].map(s=>{
    const root=new T.Group(),b=new Batch(m.detail)
    b.tube([0,-.582,.017],[0,0,0],.018,0x444e59,7)
    b.tube([-.071,0,0],[.071,0,0],.024,0x12212b,9)
    b.box(s*.064,.012,0,.032,.052,.047,0x07111a)
    b.box(s*.064,.041,0,.019,.012,.018,0xee5922)
    b.finish(root)
    return {d,s,root}
  }))
}

function compact(m:Materials){
  const root=new T.Group(),b=new Batch(m.detail)
  b.loft([[.433,.687,1.66,0,-.426],[.884,1.019,2.24,0,-.318],
    [1.322,1.032,2.325,0,-.376],[2.206,.883,1.84,0,-.064]],0xf16229,14,.73)
  b.loft([[1.1,1.05,2.37,0,-.363],[1.52,1.053,2.363,0,-.355],
    [2.138,.927,1.89,0,-.113]],0x224250,14,.77)
  b.loft([[2.13,.941,1.732,0,.05],[2.563,.629,1.228,0,.427]],0xffefe1,12,.8)
  b.tube([0,1.323,1.05],[0,2.031,5.65],.582,0xed622c,9,.231)
  b.ring(0,2.08,6.185,.65,.159,0xf06329,[0,PI*.5,0],15)
  b.tube([0,2.638,6.09],[0,3.48,6.867],.326,0xe65126,6,.14)
  b.box(0,1.918,4.81,3.41,.139,.561,0xeeeade)
  b.tube([0,2.409,0],[0,airframe.mast,0],.147,0x252f38,6,.079)
  for(const s of [-1,1]){
    for(const z of [-1.14,1])b.tube([s*.493,.617,z],[s*1.039,.086,z],.06,0x647884,5)
    b.tube([s*1.039,.08,-1.97],[s*1.039,.08,1.79],.074,0x142b38,6)
    b.frame(0,0,0,s*PI/4)
    b.box(0,airframe.mast,0,.259,.045,10.31,0x1c2225)
    b.frame()
  }
  b.finish(root,{name:'Distant Aster H4',cast:false})
  return root
}

// Four corners and a nose chevron, in the same local frame as the skids.
// The entire guide shares one material and is hidden outside an approach.
function landingGuide(){
  const b=new Batch()
  for(const [width,tint] of [[.31,0x123b3c],[.19,0xa7ffe7]]){
    for(const s of [-1,1]){
      for(const end of [-1,1]){
        const x=s*1.59,z=end*2.42-.12
        b.plane(x,0,z-.41*end,width,.82+width,tint)
        b.plane(x-.38*s,0,z,.76+width,width,tint)
      }
      b.frame(0,0,-3.04,-s*.59)
      b.plane(.29*s,0,0,.58+width,width,tint)
      b.frame()
    }
  }
  const m=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,transparent:true,depthWrite:false})
  const guide=new T.Mesh(b.geometry(),m)
  guide.name='Skid clearance'
  guide.renderOrder=3
  guide.visible=false
  return guide
}

export class FlightView {
  root=new T.Group()
  craft
  private deck=new Avionics()
  readonly guide=landingGuide()
  private far
  private pads
  private sticks
  constructor(m:Materials){
    this.craft=tourHelicopter(m)
    this.craft.root.add(this.deck.mesh)
    this.far=compact(m)
    this.pads=new PadView(m)
    this.sticks=sticks(m)
    for(const q of this.sticks)this.craft.root.add(q.root)
    this.root.add(this.craft.root,this.far,this.pads.root,this.guide)
  }
  update(g:Game,contacts:Contacts,q:QualityControl,night:number,exterior:boolean,inside=false){
    this.root.visible=exterior
    if(!exterior)return
    this.pads.update(g,q,night,exterior)
    const f=g.flight,{root,doors,main,tail,flash}=this.craft
    const d2=distSq(g.p,f)
    const visible=f.active||d2<sq(q.cheap?111:197)&&q.visible(f,f.y+1.69,7.37,12)
    root.visible=visible&&(f.active||d2<sq(q.cheap?22:53))
    this.far.visible=visible&&!root.visible
    const guide=this.guide
    guide.visible=f.active&&!inside&&!f.landed&&!g.jobs.cloud.active&&!f.space.pad&&
      f.space.clear&&f.speed<10&&f.vy<2&&f.elevation>1.2&&f.elevation<75
    if(guide.visible){
      guide.position.set(f.x,f.space.floor+.064,f.z)
      guide.rotation.y=-f.h
      guide.material.opacity=.89*smooth(1.2,3,f.elevation)*smooth(75,52,f.elevation)*
        smooth(10,4,f.speed)*smooth(2,.2,f.vy)
    }
    if(!visible)return
    aircraftFrame(root.visible?root:this.far,f)
    if(root.visible){
      for(const door of doors)door.root.rotation.y=door.d===f.boarding?.side?door.d*f.door*1.214:0
      this.craft.cockpit(inside)
      this.deck.update(g)
      main.update(f.rotor,f.rpm)
      tail.update(f.fan,f.rpm)
      flash.visible=f.rpm>.05&&(g.time%1.29)<.156
      for(const q of this.sticks)gripPosition(f,q.d,q.s,q.root.position)
    }
    const ground=g.city.ground(f)
    if(f.y-ground<12&&ground>-.4){
      contacts.add(f.x,ground,f.z,f.h,5.31,7.89)
      if(f.y-ground<.64)for(const d of [-1,1])
        contacts.add(f.x+d*cos(f.h)*1.076,ground,f.z+d*sin(f.h)*1.076,f.h,.489,4.97)
    }
  }
}
