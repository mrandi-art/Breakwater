import * as T from 'three'
import {cos,distSq,PI,sin,smooth,sq} from '../core/math'
import type {Game} from '../sim/game'
import type {Bike} from '../sim/motorcycles'
import type {Contacts} from './cars'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {Batch} from './mesh'
import {BikeDash} from './bike-dash'
import {bikeModel} from './bike-model'
import {bikeFrame,forkTurn} from './bike-pose'

function compact(m:Materials,b:Bike){
  const root=new T.Group(),batch=new Batch(m.solid)
  const spec=b.model,c=spec.colors[b.spot.colour],sport=b.kind==='sport'
  const r=spec.wheelbase*.5,rubber=0x21242a,frame=0x464a52
  for(const s of [-1,1]){
    const y=s<0?spec.nose:spec.radius
    batch.ring(0,y,s*r,y-.07,.07,rubber,[0,PI/2,0],13)
    batch.ring(0,y,s*r,y-.143,.028,frame,[0,PI/2,0],11)
    batch.tube([-.064,y,s*r],[.064,y,s*r],.129,0x8f949c,7)
    for(let i=0;i<3;i++){
      const a=i*PI/3,dy=sin(a)*(y-.14),dz=cos(a)*(y-.14)
      batch.tube([0,y+dy,s*r+dz],[0,y-dy,s*r-dz],.014,frame,3,.014,false)
    }
    const grip=spec.gripPoint
    batch.tube([.097*s,spec.nose,-r],[s*.117,spec.neck.y,spec.neck.z],.044,0xc4c7c9,5)
    batch.tube([0,spec.neck.y,spec.neck.z],[s*grip.x,grip.y,grip.z],.031,frame,5)
    batch.tube([s*.129,spec.radius,r],[s*.122,.426,.014],.045,frame,4)
  }
  batch.tube([0,.454,.314],[0,.448,-.261],.233,frame,7)
  batch.tube([.203,.297,.128],[.203,sport?.451:.297,r+.06],.064,0x999ca2,5)
  batch.loft([[.546,.116,.248,0,-.019],[spec.seat.y+.109,.226,.324,0,-.159],
    [sport?1.017:.955,.141,.121,0,-.097]],c,9,.76)
  batch.tube([0,spec.seat.y-.048,.14],[0,spec.seat.y+.017,.595],.118,rubber,6)
  batch.tube([0,spec.seat.y-.057,.49],[0,spec.seat.y+.025,r+.122],.127,c,6,.107)
  batch.box(0,spec.seat.y-.004,r+.136,.147,.052,.042,0xd12436)
  if(sport)batch.loft([[.355,.117,.122,0,-.263],[.812,.263,.266,0,-.487],[1.15,.138,.024,0,-.409]],c,7,.59)
  batch.tube([0,.984,-.441],[0,.922,-.713],.116,0xc7c8c9,7)
  batch.finish(root,{name:spec.name+' at distance',cast:false})
  return root
}

export class BikeView {
  root=new T.Group()
  private bikes
  dash?:BikeDash
  constructor(g:Game,m:Materials){
    this.root.name='Motorcycles'
    this.bikes=g.bikes.all.map(b=>{
      const full=bikeModel(m,b.kind,b.spot.colour)
      const far=compact(m,b)
      this.root.add(full.root,far)
      return {b,full,far}
    })
  }
  prepareMirrors(g:Game,q:QualityControl,pov:boolean){
    const b=g.bikes.active
    if(!pov||!b){this.dash?.hide();return}
    const mesh=this.bikes.find(entry=>entry.b===b)!
    this.dash??=new BikeDash()
    return this.dash.prepare(b,mesh.full.bars,g.mph,g.time,q)
  }
  update(g:Game,contacts:Contacts,q:QualityControl,exterior:boolean){
    this.root.visible=exterior
    if(!exterior)return
    for(const {b,full,far} of this.bikes){
      const active=g.bikes.active===b,d=distSq(g.p,b)
      const visible=active||d<sq(q.cheap?63:118)&&q.visible(b,b.y+.57,1.56,q.cheap?0:15)
      full.root.visible=visible&&(active||d<sq(q.cheap?8.5:31))
      far.visible=visible&&!full.root.visible
      if(!visible)continue
      bikeFrame(far.visible?far:full.root,b)
      if(full.root.visible){
        full.rear.rotation.x=-b.rear
        full.front.rotation.x=-b.front
        full.fork.rotation.y=full.bars.rotation.y=-forkTurn(b)*b.model.steer
        full.brake.visible=b.brake
        full.stand.visible=!b.down&&(!active||g.bikes.seat<.48)
        if(b.down)full.root.position.y+=smooth(.4,1.2,Math.abs(b.lean))*.123
      }
      contacts.add(b.x,b.y,b.z,b.h,b.down?2.23:1.24,b.model.length*1.46)
      if(full.root.visible)for(const s of [-1,1]){
        const k=b.model.wheelbase*s*.5
        contacts.add(b.x-sin(b.h)*k,b.y,b.z+cos(b.h)*k,b.h,.45,.71)
      }
    }
  }
}
