import * as T from 'three'
import { cos, distSq, floor, Random, sin, sq } from '../core/math'
import type { Point } from '../core/math'
import { signal } from '../world/roads'
import type { Game } from '../sim/game'
import type { Fixture, StreetLamp } from '../world/street'
import type { QualityControl } from './quality'
import type { Materials } from './materials'
import { Batch, canvasTexture, shade } from './mesh'
import {civicMaterial} from './civic-art'
import {civicProp} from './civic'
import type { Contacts } from './cars'
import { chalkboard, chalkMaterial } from './chalkboard'
import { rosette } from './planters'
import { SunlineSigns } from './sunline'
import {facing} from '../sim/action/street-debris'
import type {Fallen} from '../sim/action/street-debris'
import {StreetLabels,supportOffset,tipped} from './action/street-debris'

const bronze=0x887756,cream=0xe8e7db,dark=0x11181e
const post=0x495659
function lamp(b:Batch,style:StreetLamp['style']){
  const park=style==='park'
  const h=park?3.8:style==='street'?7.12:8.71
  const c=park?0x234740:style==='bridge'?0x8d969b:0x415353
  b.tube([0,0,0],[0,.21,0],.232,c,9,.205)
  b.tube([0,.21,0],[0,.98,0],.157,c,8,.118)
  b.tube([0,.97,0],[0,h-.46,0],.096,c,7,.064,false)
  b.tube([0,.99,0],[0,1.077,0],.133,park?bronze:post,8,.124)
  if(park){
    b.tube([0,h-.57,0],[0,h-.22,0],.076,c,7,.11)
    b.tube([0,h-.28,0],[0,h-.225,0],.162,bronze,9)
    b.tube([0,h+.216,0],[0,h+.308,0],.246,c,10,.071)
    b.tube([0,h+.3,0],[0,h+.39,0],.042,c,6)
    for (const s of [-1,1]) b.tube([s*.126,h-.24,0],[s*.211,h+.225,0],.012,c,4)
  }else{
    b.tube([0,h-.46,0],[0,h+.04,-.32],.065,c,7,.054,false)
    b.tube([0,h+.04,-.32],[0,h+.126,-2.38],.056,c,7,.046,false)
    b.tube([0,h-.57,0],[0,h+.089,-1.23],.029,c,5)
    b.box(0,h+.074,-2.388,.38,.197,.96,post)
    b.box(0,h-.012,-2.421,.325,.076,.873,0xc4c8c2)
    b.box(0,h+.18,-2.21,.295,.053,.63,0x687370)
    b.box(0,1.592,-.101,.161,.328,.067,0x606464)
  }
}
function makeSignal(b:Batch) {
  b.tube([0,0,0],[0,.42,0],.237,0x3b4544,8,.205)
  b.tube([0,.35,0],[0,6.31,0],.144,post,8,.082)
  b.tube([-.05,5.87,0],[-7.92,5.87,0],.087,post,8,.066)
  b.tube([-.02,5.13,0],[-1.41,5.9,0],.048,post,5)
  b.box(-3.28,5.89,0,2.58,.588,.076,0x116449)
  b.box(-3.28,6.173,.033,2.59,.026,.043,cream)
  b.box(-3.28,5.61,.033,2.59,.026,.043,cream)
  for(const dx of [-6.34,-1.09]){
    b.box(dx,5.735,0,.5,1.46,.313,0xd29029)
    b.box(dx,5.735,.161,.448,1.34,.052,0x262b2c)
    for(let k=0;k<3;k++){
      const y=6.161-k*.425
      b.tube([dx,y,.178],[dx,y,.203],.17,dark,9)
      b.box(dx,y+.17,.313,.353,.039,.28,0xdf9a33)
    }
  }
  b.box(0,2.31,.051,.399,.501,.31,dark)
  b.box(0,2.345,.214,.31,.303,.025,0x182125)
  b.box(0,2.359,.241,.103,.218,.014,0xc55939)
}
function planter(b:Batch) {
  b.tube([0,0,0],[0,.626,0],.29,0xbc7854,12,.417)
  b.tube([0,.539,0],[0,.63,0],.443,0xd98b5f,12)
  b.tube([0,.606,0],[0,.638,0],.392,0x453220,11)
  rosette(b,new Random(7384),0,.632,0,.977,20,true)
}

class Instances {
  matrix=new T.Matrix4()
  mesh:T.InstancedMesh
  private support?:WeakMap<Fallen,number>
  constructor(root:T.Object3D,b:Batch,count:number,cast=true,loose=false) {
    if(loose)this.support=new WeakMap()
    const m=this.mesh=new T.InstancedMesh(b.geometry(),b.material!,count)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false
    m.castShadow=cast
    m.receiveShadow=cast
    m.count=0
    root.add(m)
  }
  add(p:Point,y:number,h:number,color?:T.Color,fall?:Fallen) {
    const i=this.mesh.count
    if(i>=this.mesh.instanceMatrix.count)return
    if(fall){
      tipped(this.matrix,fall)
      if(this.support){
        let dy=this.support.get(fall)
        if(dy===undefined){
          dy=supportOffset(fall,this.mesh.geometry)
          if(fall.settled)this.support.set(fall,dy)
        }
        this.matrix.elements[13]+=dy
      }
    }else this.matrix.makeRotationY(-h).setPosition(p.x,y,p.z)
    this.mesh.setMatrixAt(i,this.matrix)
    if(color)this.mesh.setColorAt(i,color)
    this.mesh.count++
  }
  sync(){
    this.mesh.instanceMatrix.needsUpdate=true
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true
    this.mesh.visible=this.mesh.count>0
  }
}

export class Fixtures {
  root=new T.Group()
  lamps=new Map<StreetLamp['style'],Instances>()
  signs:Instances
  props=new Map<Fixture['kind'],Instances>()
  signals:Instances
  bulbs:Instances
  streetLabels=new Batch()
  private labels=new StreetLabels()
  private sunline:SunlineSigns
  constructor(g:Game,m:Materials){
    this.sunline=new SunlineSigns(this.root,m)
    for(const style of ['park','street','bridge'] as const){
      const b=new Batch(m.detail);lamp(b,style)
      this.lamps.set(style,new Instances(this.root,b,240))
    }
    const signs=new Batch(m.solid)
    makeSignal(signs)
    this.signs=new Instances(this.root,signs,120)
    const civic=civicMaterial(m)
    for(const kind of ['bench','bin','hydrant','box','planter','board','meter'] as const) {
      const b=new Batch(kind==='board'?chalkMaterial():kind==='planter'?m.solid:civic)
      if(kind==='board')chalkboard(b)
      else if(kind==='planter')planter(b)
      else civicProp(b,kind)
      this.props.set(kind,new Instances(this.root,b,128,true,true))
    }
    const bulb=new Batch(m.matte)
    bulb.sphere(0,0,0,.183,.143,.212,0xffecc2,7)
    this.bulbs=new Instances(this.root,bulb,300,false)
    const lens=new Batch(m.matte)
    for(const x of [-6.34,-1.09])lens.tube([x,0,.208],[x,0,.222],.147,0xffffff,10)
    this.signals=new Instances(this.root,lens,150,false)
    const roadNames=Array.from(new Set(g.city.roads.roads.map(r=>r.name)))
    const label=canvasTexture(1024,1024,c=>{
      c.fillStyle='#ffffff'
      c.font='700 53px "Barlow Condensed"'
      c.textAlign='center'
      c.textBaseline='middle'
      for(let j=0;j<roadNames.length;j++)c.fillText(roadNames[j],(j%4)*256+128,floor(j/4)*128+64,234)
    })
    this.streetLabels.material=new T.MeshBasicMaterial({map:label,vertexColors:true,alphaTest:.38})
    for(const p of g.city.furniture.signals){
      const r=p.junction.roads.find(r=>r.vertical!==p.vertical)
      if(!r)continue
      const i=roadNames.indexOf(r.name),u=i%4*.25,v=1-floor(i/4)*.125
      this.labels.first.set(p,this.streetLabels.count)
      this.streetLabels.frame(p.x,.14,p.z,-p.h).panel(-3.28,5.89,.06,2.47,1.06,cream,u,v-.125,u+.25,v)
    }
    this.labels.bind(this.streetLabels,this.root)
  }
  update(g:Game,q:QualityControl,night:number,contacts:Contacts) {
    this.sunline.update(g.p,q,contacts)
    const budget=q.cheap
    const all=[...this.lamps.values(),...this.props.values(),this.signs,this.signals,this.bulbs]
    for(const unit of all)unit.mesh.count=0
    const furniture=g.city.furniture
    const {fallen}=g.effects.debris
    this.labels.update(g,this.streetLabels)
    const shadow=(f:Fallen)=>{
      if(distSq(f,g.p)>sq(36))return
      const reach=f.height*sin(f.lean)
      const x=f.x+sin(f.direction)*reach*.5,z=f.z-cos(f.direction)*reach*.5
      contacts.add(x,g.city.ground({x,z})+.01,z,f.direction,f.radius*2+.49,reach+1.07)
    }
    for (const p of furniture.lights) {
      if(distSq(p,g.p)>sq(budget?120:218)||!q.visible(p,p.height*.5,p.height*.58+2,11))continue
      const fall=fallen.get(p)
      this.lamps.get(p.style)!.add(p,.147,p.h,undefined,fall)
      if(fall){shadow(fall);continue}
      if(distSq(p,g.p)<sq(36))contacts.add(p.x,.157,p.z,p.h,.96,.96)
      if(night>.03)this.bulbs.add(p.bulb,p.height+.095,p.h,new T.Color().setScalar(.4+night*4))
    }
    for(const p of furniture.signals){
      if(distSq(p,g.p)>sq(budget?139:240)||!q.visible(p,3.6,8,11))continue
      const fall=fallen.get(p)
      this.signs.add(p,.14,p.h,undefined,fall)
      if(fall){shadow(fall);continue}
      if(distSq(p,g.p)<sq(36))contacts.add(p.x,.157,p.z,p.h,1.12,1.12)
      const state=signal(p.junction,p.vertical,g.time)
      const y=state==='red'?6.161:state==='green'?5.311:5.736
      const col=state==='green'?0x2bff81:state==='red'?0xff2818:0xffb320
      this.signals.add(p,y+.14,p.h,shade(col,1.6))
    }
    for(const p of furniture.props){
      if(distSq(p,g.p)>sq(budget?41:83)||!q.visible(p,.86,1.42,7))continue
      const fall=fallen.get(p)
      this.props.get(p.kind)?.add(p,.151,facing(p),undefined,fall)
      if(fall){shadow(fall);continue}
      contacts.add(p.x,.161,p.z,p.h,p.kind==='bench'?2.76:1.16,1.04)
    }
    for(const unit of all)unit.sync()
  }
}
