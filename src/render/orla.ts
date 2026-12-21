import * as T from 'three'
import {distSq,PI,sin,smooth,sq} from '../core/math'
import type {Game} from '../sim/game'
import {columns,door,host,lobby,lobbyY,orlaId,planters,posts,roof,roofPalms,roofTables,roofY,stage,suite,suitePlants,suiteY} from '../world/orla'
import type {Contacts} from './cars'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {orlaSigns,roomPaint} from './orla-art'
import {lobbyScene} from './orla-lobby'
import {roofScene} from './orla-roof'
import {suiteScene} from './orla-suite'
import {forecourt,tower} from './orla-tower'

export class Orla {
  readonly root=new T.Group()
  readonly salon=new T.Group()
  readonly suite=new T.Group()
  readonly terrace=new T.Group()
  private stage?:ReturnType<typeof roofScene>
  private tinted?:T.Mesh
  private stereo?:ReturnType<typeof suiteScene>
  private neon=new T.MeshBasicMaterial({vertexColors:true})
  private glow=new T.MeshBasicMaterial({vertexColors:true})
  private signs?:T.MeshBasicMaterial
  private dial?:(hours:number,ring:number)=>void
  constructor(private m:Materials){
    this.root.position.set(door.x,0,door.z)
    this.root.rotation.y=-PI/2
  }
  update(g:Game,q:QualityControl,night:number,contacts:Contacts,outdoors:boolean){
    const b=g.city.buildings[orlaId]
    this.root.visible=outdoors&&distSq(b,g.p)<sq(q.settings.skyline+46)&&q.visible(b,b.h*.5,49,48)
    if(!this.root.visible)return
    if(!this.signs){
      this.signs=new T.MeshBasicMaterial({map:orlaSigns()})
      this.tinted=tower(this.root,b,this.m,this.neon,this.signs)
      forecourt(this.root,this.m,this.neon,this.signs)
      this.root.add(this.salon,this.suite,this.terrace)
    }
    this.neon.color.setScalar(.928+1.51*night)
    this.signs.color.setScalar(1+.29*night)
    this.glow.color.setScalar(1.27+.25*night)
    const high=g.p.y>28
    const terrace=g.hotel.terrace(g)
    this.terrace.visible=terrace||g.p.y>roofY-6&&distSq(roof,g.p)<sq(q.cheap?112:171)&&q.visible(roof,roofY+3.6,29,25)
    if(this.terrace.visible){
      this.stage??=roofScene(this.terrace,this.m.solid,this.neon,this.signs)
      this.stage(g,night)
      for(const p of roofPalms)contacts.add(p.x,roofY,p.z,0,2.19,2.19)
      for(const p of roofTables)contacts.add(p.x,roofY,p.z,0,2.94,2.94)
      contacts.add(stage.x,roofY,stage.z,0,5.61,2.472)
    }
    const upper=high&&!terrace&&distSq(suite,g.p)<sq(q.cheap?72:128)&&q.visible(suite,suiteY+3,17,24)
    this.suite.visible=upper
    this.tinted!.visible=!upper
    if(upper){
      this.stereo??=suiteScene(this.suite,this.glow,this.signs)
      this.stereo(g.time,night,g.hotel.station>=0)
      for(const p of suitePlants)contacts.add(p.x,suiteY,p.z,0,2.45,2.45)
    }
    const close=!high&&distSq(lobby,g.p)<sq(q.cheap?55:91)&&q.visible(lobby,2.5,16,22)
    this.salon.visible=close
    if(close){
      this.dial??=lobbyScene(this.salon,roomPaint(),this.glow,this.signs)
      const age=g.time-g.hotel.chimed
      this.dial(g.clock,sin(age*17)*smooth(2,0,age))
      contacts.add(host.x,lobbyY,host.z,0,.99,.85)
      for(const p of planters)contacts.add(p.x,p.x<door.x?.155:lobbyY,p.z,0,2.32,2.32)
      for(const p of columns)contacts.add(p.x,.155,p.z,0,1.61,1.61)
      for(const p of posts)contacts.add(p.x,.174,p.z,0,.81,.81)
    }
  }
}
