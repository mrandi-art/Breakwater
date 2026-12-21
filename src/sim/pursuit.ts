import { abs, angle, bearing, clamp, dist, distSq, hypot, max, min, mix, PI, Random, sq, translate } from '../core/math'
import type { Point, Pose } from '../core/math'
import { START, lanePose, openWater } from '../world/roads'
import type { Game } from './game'
import { carHit, collide, contacts, resetCar, setSpeed } from './vehicle'
import type { Vehicle } from './vehicle'
import {drivePatrol,remember,visible} from './action/dispatch'
import {AirSupport} from './action/air-support'
import {policeVehicle,reinforcement,responseNames,serviceModel} from './action/response'
import type {Report} from './action/dispatch'
import {followOnFoot} from './action/officers'
import type {Intent} from './action/officers'
import {repair} from './damage'
import { Pilot } from './pilot'
import {TankFire} from './action/tank-fire'

export interface Officer extends Pose {
  y:number
  stride:number
  speed:number
  attackEnd?:number
  path:Point[]
  replan:number
  intent?:Intent
  destination?:Point
  sweep?:Point
  turn?:number
}
export interface Unit {
  car:Vehicle
  pilot:Pilot
  officer:Officer|null
  out:number
  disabled:number
  seen:boolean
}
const station={x:188,z:-36}
export class Pursuit {
  readonly tanks=new TankFire()
  units:Unit[]=[]
  helicopter:AirSupport|null=null
  age=0
  spawnIn=0
  arrest=0
  unseen=0
  duration=0
  evaded=0
  arrests=0
  triggerGrace=0
  cooldown=0
  sinceIncident=0
  closest=Infinity
  active=false
  private reports=0
  private random=new Random(287521)
  private lastKnown:Report={...START,speed:0,driving:true,length:4.88}
  get searching(){return this.active && this.unseen>=1.5}
  get fade(){return clamp((this.unseen-1.5)/max(1,this.duration))}
  // Reports are already batched by the source. Higher responses need a
  // sustained incident, even when a weapon fires many times per second.
  report(g:Game,severity:1|2|3) {
    if(this.cooldown>0)return
    const grace=this.triggerGrace,ongoing=this.active
    let levels=max(0,severity-g.heat)
    if(!levels&&g.heat<5&&(severity>1||g.heat<2)){
      const threshold=[1,1,2,3,5][g.heat]
      if(++this.reports>=threshold)levels=1
    }
    this.raise(g,levels)
    // Continue tracking new reports without restarting arrest protection.
    if(ongoing)this.triggerGrace=grace
  }
  raise(g:Game,value:number) {
    if(this.cooldown>0)return
    if(!this.active){
      this.active=true
      this.age=0;this.unseen=0;this.arrest=0
      this.spawnIn=1.16
    }
    this.lastKnown=remember(g)
    const was=g.heat
    g.heat=clamp(g.heat+value,1,5)
    g.crimes++
    this.duration=4.2+g.heat*1.51
    this.sinceIncident=0
    this.unseen=0
    this.triggerGrace=max(this.triggerGrace,2.55)
    if(was<g.heat) {
      this.reports=0
      g.cue('heat')
      if(g.heat>=3)this.helicopter??=new AirSupport(g.city,this.lastKnown)
      if(g.heat>=4)this.spawnIn=min(this.spawnIn,.68)
      if(was)g.say('Pursuit escalated',responseNames[g.heat]+'  ·  '+g.heat+' stars',1.8)
    }
  }
  private spawn(g:Game) {
    const p=this.lastKnown,rng=this.random,world=g.city
    const service=reinforcement(g.heat,this.units)
    const length=serviceModel(service).length
    const rear=this.units.length===0 || g.heat<2
    const angle0=p.h+(rear?PI:rng.pick([0,-1.57,1.57]))
    const range=p.driving?rng.range(39,54):rng.range(35,54)
    const best=translate(p,angle0,range)
    let choice:Pose|undefined,value=Infinity
    for(const r of world.roads.roads){
      if(distSq(r,p)>sq(211))continue
      for(const reverse of [false,true]){
        for(let k=0;k<6;k++){
          const s=mix(13,r.len-13,(k+.41)/6)
          const pose=lanePose(r,reverse,s)
          const d=dist(pose,p)
          if(d<range*.71||d>range*1.74)continue
          const score=dist(pose,best)+d*.16+abs(angle(bearing(pose,p)-pose.h))*16+(rear&&world.trace(pose,p,1.35,.075,true)<1?18:0)
          if(score>=value||!world.isFree(pose,service==='tank'?3:2.05))continue
          if(g.autos.some(v=>distSq(v,pose)<sq(v.role==='police'?13:max(6,(v.model.length+length)*.5+.18))))continue
          choice=pose;value=score
        }
      }
    }
    if(!choice)return false
    const c=policeVehicle(g,choice,service)
    setSpeed(c,p.driving?min(21,12+p.speed*.29):12)
    this.units.push({car:c,pilot:new Pilot(c),officer:null,out:0,disabled:0,seen:false})
    return true
  }
  private deploy(g:Game,u:Unit) {
    const c=u.car
    for(const side of [-1,1]){
      const p=translate(c,c.h,.36,side*1.53)
      if(openWater(p)||!g.city.isFree(p,.38)||g.autos.some(v=>carHit(v,p,.38)))continue
      u.officer={...p,y:g.city.ground(p),h:bearing(p,u.seen?g.p:this.lastKnown),stride:0,speed:0,path:[],replan:0}
      setSpeed(c,0);c.brake=true
      return
    }
  }
  private guide(g:Game,u:Unit,index:number,dt:number) {
    const c=u.car,p=g.p
    const deploy=drivePatrol(g,u,index,this.lastKnown,this.unseen,dt)
    c.lastHit=max(0,c.lastHit-dt)
    for(const b of g.autos){
      if(b===c||b===g.ride||b===g.access?.car)continue
      const hit=contacts(c,b)
      if(!hit)continue
      const impact=collide(c,b,hit)
      g.traffic.afterContact(b,impact,hit.depth)
      if(impact>6&&distSq(p,c)<sq(21)&&c.lastHit===0) {
        g.cue('impact');c.lastHit=.37
      }
    }
    if(deploy){
      u.out+=dt
      if(u.out>.36)this.deploy(g,u)
    }else u.out=0
  }
  private removeUnit(g:Game,u:Unit,leaveCar=false) {
    if(u.officer)g.falls.cancel(u.officer)
    if(leaveCar&&u.car.role==='police')u.car.role='loose'
    if(u.car.role==='police')g.traffic.remove(u.car)
    const k=this.units.indexOf(u)
    if(k>=0)this.units.splice(k,1)
  }
  loseOfficer(g:Game,u:Unit){
    if(!u.officer)return
    g.combat.standDown(u.officer)
    u.seen=false
    // The body now belongs to the street. Retire the whole unit so this
    // empty car cannot spot the player or deploy another officer.
    u.officer=null
    this.removeUnit(g,u,true)
    g.traffic.abandon(u.car)
    // Even when the dispatch timer expired at the unit cap, wait one
    // reinforcement interval before sending another car.
    this.spawnIn=max(this.spawnIn,1.18)
  }
  clear(g:Game) {
    this.tanks.clear(g)
    g.combat.clear()
    for(const u of this.units.slice())this.removeUnit(g,u,u.car===g.ride)
    this.active=false
    this.reports=0
    this.helicopter=null
    this.closest=Infinity
    this.duration=this.unseen=this.arrest=this.triggerGrace=0
    g.heat=0
    this.cooldown=2
  }
  evade(g:Game) {
    const level=g.heat
    this.clear(g)
    this.evaded++
    const bonus=35*level
    g.funds+=bonus
    g.cue('success')
    g.say('In the clear','Escape bonus  +$'+bonus,3.52)
  }
  busted(g:Game,crash=false) {
    const scene={x:g.p.x,z:g.p.z}
    if(g.surf.active)g.surf.reset()
    g.falls.cancel(g.hero)
    g.finishAccess()
    g.traversal.reset()
    const fine=min(g.funds,40+g.heat*25)
    this.clear(g)
    this.arrests++
    g.funds-=fine
    if(g.ride&&g.ride!==g.home){g.ride.role='loose';setSpeed(g.ride,0)}
    g.lastRide=g.ride=g.home
    g.home.role='player'
    repair(g.home);g.hero.health=100
    const road=g.city.roads.nearest(station).road
    resetCar(g.home,lanePose(road,true,23))
    g.home.throttle=0
    // The pilot can now leave an H4 on the road and get arrested on
    // foot. Keep the station exit free even if nobody is at the controls.
    const exitRadius=18
    const blocksExit=(p:Point)=>distSq(p,g.home)<sq(exitRadius)
    g.traffic.afterArrest(g.home,scene,exitRadius)
    g.bikes.clear(g,blocksExit)
    if(g.flight.active||g.flight.y<3&&blocksExit(g.flight))g.flight.clear(g)
    g.effects.afterArrest(g.home)
    g.nearby=null
    g.shake=0;g.submerged=0
    g.navigationUpdate=0
    g.say(crash?'Back from the clinic':'Busted',fine?'$'+fine+' paid  ·  Car recovered':'Car recovered',4.2)
    g.cue('notice')
  }
  update(g:Game,dt:number) {
    this.cooldown=max(0,this.cooldown-dt)
    if(!this.active)return
    if(g.combat.defeated){this.tanks.clear(g);return}
    this.age+=dt
    this.sinceIncident+=dt
    this.triggerGrace=max(0,this.triggerGrace-dt)
    this.spawnIn-=dt
    this.closest=Infinity
    let detected=false,locked=false
    const p=g.p
    const limit=g.heat===5?6:g.heat
    if(this.spawnIn<=0&&this.units.length<limit&&!this.searching){
      const found=this.spawn(g)
      this.spawnIn=!found?.7:reinforcement(g.heat,this.units)?1.18:max(2.41,6.7-.68*g.heat)
    }
    for(let i=this.units.length-1;i>=0;i--) {
      const unit=this.units[i],c=unit.car
      if(c===g.ride||c.role!=='police'){this.removeUnit(g,unit,true);continue}
      const d=dist(c,p)
      if(openWater(c)||d>267||unit.pilot.stalled>5.4&&d>65){
        this.removeUnit(g,unit)
        continue
      }
      unit.disabled=max(0,unit.disabled-dt)
      if(unit.officer&&g.falls.has(unit.officer)){
        unit.seen=false
        continue
      }
      const hunter=unit.officer??c
      const distance=g.flight.active?hypot(hunter.x-p.x,hunter.y-p.y,hunter.z-p.z):dist(hunter,p)
      const radius=(this.searching?40:59)+g.heat*5.5
      const sight=distance<radius&&visible(g,unit)
      unit.seen=unit.disabled<=0&&sight
      if(unit.seen)detected=true
      if(unit.officer)followOnFoot(g,unit,this.lastKnown,dt)
      else this.guide(g,unit,i,dt)
      this.closest=min(this.closest,distance)
      if(this.triggerGrace<=0&&unit.seen){
        if(g.flight.active&&g.flight.landed&&distance<5.4)locked=true
        if(g.roadVehicle&&distance<6.53&&hypot(g.roadVehicle.vx,g.roadVehicle.vz)<2.34)locked=true
        if(!g.driving&&unit.officer&&distance<1.64&&!g.hero.swimming)locked=true
      }
    }
    if(detected){
      this.lastKnown=remember(g)
      this.unseen=0
    }else if(this.triggerGrace<=0)this.unseen+=dt
    this.helicopter?.update(g.city,this.lastKnown,this.unseen,dt)
    this.arrest=clamp(this.arrest+dt*(locked?1/(g.driving?3.24:2.7):-.59))
    if(this.arrest>=1)this.busted(g)
    else if(this.fade>=1)this.evade(g)
    else if(g.heat===5)this.tanks.update(g,dt)
  }
}
