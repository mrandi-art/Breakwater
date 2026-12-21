import {bearing,clamp,cos,dist,distSq,hypot,max,min,sin,smooth,sq} from '../../core/math'
import type {Pos} from '../../core/math'
import {openWater} from '../../world/roads'
import type {Game} from '../game'
import type {Vehicle} from '../vehicle'
import {setSpeed} from '../vehicle'
import {recordStrike,repair} from '../damage'
import {lerpPoint,trace} from './trace'
import type {Contact} from './trace'
import type {Actor} from './ragdoll'
import {StreetDebris} from './street-debris'

export interface Flight extends Pos {
  type:'rpg'|'molotov'|'tank'
  source?:Vehicle
  origin:Pos
  end:Pos
  age:number
  span:number
  arc:number
  heading:number
  pitch:number
}
export interface Burst extends Pos {
  type:'rpg'|'car'|'tank'
  at:number
  size:number
  floor:number
}
export interface Fire extends Pos {
  at:number
  span:number
  size:number
  car?:Vehicle
}
const distance=(p:Pos,q:Pos)=>hypot(p.x-q.x,p.y-q.y,p.z-q.z)
function clear(g:Game,a:Pos,b:Pos){
  return g.city.trace(a,b,max(.38,min(a.y+.2,b.y+1.1)),0,true)>=.999
}
function approach(c:Vehicle,p:Pos){
  const x=p.x-c.x,z=p.z-c.z,co=cos(c.h),sn=sin(c.h)
  return hypot(max(0,Math.abs(x*co+z*sn)-c.model.width*.5),
    max(0,Math.abs(z*co-x*sn)-c.model.length*.5),max(0,p.y-c.y-c.model.height,c.y-p.y))
}

/** All events are clocked by the game. Transient visuals are bounded separately
 * from vehicle state so recycling an effect can never strand a wreck. */
export class StreetEffects {
  readonly debris=new StreetDebris()
  readonly flights:Flight[]=[]
  readonly bursts:Burst[]=[]
  readonly fires:Fire[]=[]
  private burning=new Set<Vehicle>()
  private tick=0
  afterArrest(home:Vehicle){
    // No delayed blast or burning patch under a newly recovered car.
    this.flights.length=0
    for(let i=this.fires.length-1;i>=0;i--){
      const f=this.fires[i]
      if(f.car===home||distSq(f,home)<sq(12))this.fires.splice(i,1)
    }
  }
  launch(g:Game,type:Flight['type'],origin:Pos,hit:Contact,source?:Vehicle){
    let end=hit.point
    if(type==='molotov'){
      const range=dist(origin,end)
      if(range>19||hit.kind==='air'){
        end=lerpPoint(origin,end,min(1,19/max(.01,range)))
        end.y=g.city.ground(end)
      }
    }
    const d=distance(origin,end)
    const span=type==='molotov'?.33+min(.63,d*.035):type==='tank'?clamp(.37+d*.012,.42,.91):max(.045,d*.024)
    const flight:Flight={...origin,origin,end,type,source,age:0,heading:bearing(origin,end),pitch:0,
      span,arc:type==='molotov'?min(2.58,d*.205):0}
    if(d<.52){
      this.land(g,flight,hit)
      return
    }
    if(this.flights.length<12)this.flights.push(flight)
  }
  private advance(g:Game,flight:Flight,dt:number){
    flight.age+=dt
    const t=clamp(flight.age/flight.span)
    const p=lerpPoint(flight.origin,flight.end,t)
    p.y+=4*flight.arc*t*(1-t)
    flight.pitch=Math.atan2(p.y-flight.y,max(.001,dist(p,flight)))
    const hit=trace(g,flight,t===1?lerpPoint(flight,p,1.005):p,flight.source??g.hero)
    if(hit.kind!=='air'||t===1){
      this.land(g,flight,hit)
      return true
    }
    Object.assign(flight,p)
    return false
  }
  private land(g:Game,f:Flight,hit:Contact){
    const p=lerpPoint(hit.point,f,.035)
    if(openWater(p)&&p.y<.5){g.cue('extinguish');return}
    if(f.type==='molotov'){
      const target=hit.car
      g.cue('ignite')
      if(target)this.damage(g,target,25,p)
      const where=target??p
      this.fire(g,{x:where.x,y:target?where.y+.39:g.city.ground(where)+.045,z:where.z},2.32,5.8,target)
      if(hit.actor&&hit.actor!==g.hero)g.falls.kill(g,hit.actor,bearing(p,hit.actor),3.8)
    }else this.explode(g,p,f.type,hit.car)
  }
  private fire(g:Game,p:Pos,size:number,span:number,car?:Vehicle){
    if(openWater(p))return
    if(car){
      const attached=this.fires.find(f=>f.car===car)
      if(attached){
        attached.at=g.time
        attached.span=span
        attached.size=size
        return
      }
    }
    if(this.fires.length>=12)this.fires.shift()
    this.fires.push({...p,size,span,at:g.time,car})
  }
  damage(g:Game,c:Vehicle,points:number,from:Pos){
    if(c.wreckedAt!==undefined||c.ignition!==undefined||c.role==='rival')return
    const n=max(.01,dist(from,c))
    // The dent is visual. Apply the effect's condition loss exactly once.
    recordStrike(c,min(24,5.6+points*.24),(from.x-c.x)/n,(from.z-c.z)/n,
      clamp((from.x-c.x)*sin(c.h)-(from.z-c.z)*cos(c.h),-1.6,1.6),true)
    c.health=max(0,c.health-points*(c.service==='tank'?.32:1))
    if(!c.health)this.ignite(g,c)
  }
  ignite(g:Game,c:Vehicle){
    if(c.wreckedAt!==undefined||c.ignition!==undefined||c.role==='rival'||openWater(c))return
    c.ignition=g.time+.32
    if(g.nearby===c)g.nearby=null
    this.burning.add(c)
  }
  private explode(g:Game,p:Pos,type:Burst['type'],direct?:Vehicle){
    const tank=type==='tank'
    const size=tank?5.23:type==='car'?5.95:6.7
    if(this.bursts.length>=12)this.bursts.shift()
    const burst={...p,type,at:g.time,size,floor:g.city.ground(p)}
    this.bursts.push(burst)
    this.debris.blast(g,burst)
    // A burst on the road below may share an aircraft's map position.
    const rangeToPlayer=distance(g.p,p)
    if(rangeToPlayer<96){
      g.cue('blast')
      g.shake=max(g.shake,1-smooth(2,31,rangeToPlayer))
    }
    for(const c of g.autos){
      if(c.wreckedAt!==undefined||c===direct&&type==='car'||distSq(c,p)>sq(size+4))continue
      const range=approach(c,p)
      if(range>=size||!clear(g,p,c))continue
      const strength=1-smooth(.85,size,range)
      const points=tank?(c===direct?46:41*strength):c===direct?140:(type==='rpg'?123:109)*strength
      this.damage(g,c,points,p)
    }
    const hero=g.hero
    if(!g.ride&&!g.access&&!g.wheel.active&&!hero.swimming&&distSq(p,hero)<sq(size+.9)&&clear(g,p,hero)){
      const scale=1-smooth(.76,size+.9,hypot(dist(p,hero),p.y-hero.y-.85))
      if(scale>.04)g.combat.injury(g,p,Math.round((tank?32:65)*scale),!tank&&scale>.32)
    }
    const react=(a:Actor)=>{
      if(distSq(p,a)>sq(size+.85)||Math.abs(p.y-a.y)>size||!clear(g,p,a))return
      const range=hypot(dist(p,a),p.y-a.y-.85)
      const power=3.2+4.3*(1-clamp(range/size))
      if(range<size*.55)g.falls.kill(g,a,bearing(p,a),power)
      else{
        g.falls.knock(g,a,bearing(p,a),power,1.27)
        if('panic' in a)a.panic=4.8
      }
    }
    for(let i=g.crowd.people.length-1;i>=0;i--)react(g.crowd.people[i])
    for(let i=g.law.units.length-1;i>=0;i--){
      const a=g.law.units[i].officer
      if(a)react(a)
    }
  }
  private destroy(g:Game,c:Vehicle){
    if(g.access?.car===c)g.finishAccess()
    if(g.nearby===c)g.nearby=null
    g.traffic.removeDriver(c)
    c.driver=null
    c.ignition=undefined
    c.wreckedAt=g.time
    c.panels=[1,.93,.84,.89,.95,1]
    c.health=c.spin=c.throttle=c.steer=c.yawRate=0
    setSpeed(c,0)
    c.brake=false
    c.role='parked'
    const p={x:c.x,y:c.y+c.model.height*.48,z:c.z}
    if(c===g.ride){
      if(g.jobs.current)g.jobs.end(false,'Vehicle destroyed')
      g.combat.injury(g,p,100,false)
      g.say('Vehicle destroyed','Recovering your car',1.4)
    }
    if(openWater(c)){g.cue('extinguish');return}
    this.explode(g,p,'car',c)
    this.fire(g,p,1.86,6.8,c)
  }
  private burn(g:Game){
    let hurt:Fire|undefined
    const touched=new Set<Vehicle>()
    for(const f of this.fires){
      const range=f.size*smooth(0,.42,g.time-f.at)
      if(!g.ride&&!g.access&&!g.hero.swimming&&!g.wheel.active&&distance(g.hero,f)<range&&clear(g,f,g.hero))hurt=f
      for(const c of g.autos){
        if(touched.has(c)||c.wreckedAt!==undefined||distSq(f,c)>sq(range+4))continue
        if(approach(c,f)>range||!clear(g,f,c))continue
        touched.add(c)
        this.damage(g,c,6.5,f)
      }
      for(const w of g.crowd.people)if(distSq(w,f)<sq(range+2))w.panic=max(w.panic,2.6)
    }
    if(hurt)g.combat.injury(g,hurt,5,false)
  }
  update(g:Game,dt:number){
    for(let k=this.flights.length-1;k>=0;k--)if(this.advance(g,this.flights[k],dt))this.flights.splice(k,1)
    for(const c of this.burning){
      if(c.ignition!==undefined){
        if(!g.autos.includes(c)){c.ignition=undefined;this.burning.delete(c);continue}
        if(g.time>=c.ignition)this.destroy(g,c)
      }else if(c.wreckedAt!==undefined){
        const age=g.time-c.wreckedAt
        if(c===g.home){
          if(age<15)continue
          repair(c)
          if(distSq(c,g.p)<sq(40))g.say('Car recovered',c.model.name)
        }else{
          if(age<40&&!(age>8&&distSq(c,g.p)>sq(95)))continue
          if(c===g.lastRide)g.lastRide=g.home
          g.traffic.remove(c)
        }
        this.burning.delete(c)
      }else this.burning.delete(c)
    }
    if(this.debris.fallen.size)this.debris.update(g)
    while(this.bursts.length&&g.time-this.bursts[0].at>2.85)this.bursts.shift()
    for(let i=this.fires.length-1;i>=0;i--){
      const f=this.fires[i]
      if(f.car)Object.assign(f,{x:f.car.x,z:f.car.z,y:f.car.y+.42})
      if(g.time-f.at>=f.span||openWater(f)||f.car&&(f.car.health>=100||!g.autos.includes(f.car)))this.fires.splice(i,1)
    }
    if(this.fires.length&&g.time>=this.tick){
      this.tick=g.time+.25
      this.burn(g)
    }
  }
}
