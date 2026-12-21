import {abs,cos,distSq,hypot,max,min,sin,smooth,translate} from '../../core/math'
import type {Point,Pos,Pose} from '../../core/math'
import {openWater} from '../../world/roads'
import type {Game} from '../game'
import type {Walker} from '../walkers'
import {carHit} from '../vehicle'
import type {RoadBody} from '../vehicle'
import {Footing} from './footing'
import {Ragdoll} from './ragdoll'
import type {Actor,Reaction} from './ragdoll'

// Speed into the collision surface in metres per second. A fast graze
// along a door transfers much less momentum than a square bumper strike.
export const fatalSpeed=9
export const bodyLimit=24
export interface BloodPool extends Pos {at:number;heading:number}
export interface Casualty {
  body:Ragdoll
  uniform?:'baton'|'armed'|'military'
  variant:number
  pool?:BloodPool
}

function poolUnder(g:Game,body:Ragdoll):BloodPool|undefined{
  const [l,r]=body.sides
  const chest={x:(l.shoulder.x+r.shoulder.x)*.5,y:(l.shoulder.y+r.shoulder.y)*.5,z:(l.shoulder.z+r.shoulder.z)*.5}
  const x=.72*chest.x+.28*body.actor.x,z=.72*chest.z+.28*body.actor.z
  const y=g.city.ground({x,z},chest.y)
  // No floating stains beneath someone still resting on a roof or bonnet.
  if(openWater({x,z})||chest.y-y>.53)return
  return {x,y,z,at:g.time,heading:Math.atan2(chest.x-body.actor.x,body.actor.z-chest.z)}
}

/** Only actors in a fall own particles. Normal walking, races and distant
 * pedestrians retain their existing movement and instanced draw path. */
export class Falls {
  readonly active=new Map<Actor,Ragdoll>()
  readonly bodies=new Map<Actor,Casualty>()
  private protectedUntil=new WeakMap<Actor,number>()
  private touching=new WeakMap<Actor,RoadBody>()
  private standing=new WeakMap<Ragdoll,Footing>()
  private moving:RoadBody[]=[]
  has(a:Actor){return this.active.has(a)||this.bodies.has(a)}
  reserved(p:Point,owner:Ragdoll){
    for(const {body} of this.bodies.values()){
      if(distSq(p,body.actor)<.8**2||distSq(p,body.head)<.7**2)return true
    }
    for(const body of this.active.values()){
      const goal=this.standing.get(body)?.goal
      if(body!==owner&&goal&&distSq(p,goal)<.8**2)return true
    }
    return false
  }
  cancel(a:Actor){
    this.active.delete(a)
    this.bodies.delete(a)
    this.protectedUntil.delete(a)
    this.touching.delete(a)
  }
  /** Separate a fatal hit from the live crowd or pursuit immediately.
   * A settled body costs no solver ticks and never enters the recovery path. */
  kill(g:Game,a:Actor,heading:number,force:number){
    if(a===g.hero||this.bodies.has(a))return false
    const unit=g.law.units.find(u=>u.officer===a)
    if(!unit&&!('block' in a))return false
    const prior=this.active.get(a)
    const body=prior&&prior.mode!=='stumble'&&prior.rise<.5?prior:new Ragdoll(a,heading,force,1.16,'tumble')
    body.fatal=true
    const casualty:Casualty={body,variant:0}
    if(unit){
      casualty.uniform=unit.car.service==='military'?'military':g.heat===1?'baton':'armed'
      casualty.variant=unit.car.id%2
      g.law.loseOfficer(g,unit)
    }else{
      const walker=a as Walker
      casualty.variant=walker.seed%12
      g.crowd.retire(walker)
    }
    if(this.bodies.size>=bodyLimit){
      // Under extreme load retire the most distant site, oldest on ties.
      let farthest:Actor|undefined,range=-1
      for(const other of this.bodies.keys()){
        const d=distSq(other,g.p)
        if(d>range){range=d;farthest=other}
      }
      if(farthest)this.cancel(farthest)
    }
    this.bodies.set(a,casualty)
    this.active.set(a,body)
    if(!prior&&distSq(g.p,a)<225)g.cue('land')
    return true
  }
  knock(g:Game,a:Actor,heading:number,force:number,rest=1.16,mode?:Reaction){
    if(this.has(a)||g.time<(this.protectedUntil.get(a)??0)||openWater(a))return false
    if(a===g.hero){
      if(g.driving||g.access||g.wheel.active||g.garage.active||g.jobs.locked||g.jobs.tide.active||
        g.traversal.active||g.hero.swimming)return false
      g.traversal.reset()
      g.gait.reset()
      g.hero.vy=0
      g.hero.grounded=true
      g.nearby=null
      g.shake=max(g.shake,.29)
    }else if(this.active.size>=9){
      let recovering=0
      for(const f of this.active.values())if(!f.fatal&&++recovering>=9)return false
    }
    this.active.set(a,new Ragdoll(a,heading,force,rest,mode))
    if(distSq(g.p,a)<225)g.cue('land')
    return true
  }
  private release(g:Game,body:Ragdoll){
    const a=body.actor
    this.active.delete(a)
    this.protectedUntil.set(a,g.time+1.22)
    if(a===g.hero)g.gait.reset()
    if('path' in a&&'replan' in a){a.path=[];a.replan=0}
    if('block' in a)g.crowd.rejoin(a as Walker,body.start,g.autos)
  }
  /** Route around the torso without waiting for a permanent obstruction
   * to get up. Keep advancing along the original block at walking pace. */
  detour(p:Pose,y:number){
    if(!this.bodies.size)return
    const c=cos(p.h),s=sin(p.h)
    for(const {body} of this.bodies.values()){
      const {actor:a,head}=body
      if(distSq(a,p)>10||abs(a.y-y)>.48||this.active.has(a))continue
      const x=p.x-(a.x+head.x)*.5,z=p.z-(a.z+head.z)*.5
      const across=x*c+z*s,along=x*s-z*c
      const width=.8+abs((head.x-a.x)*c+(head.z-a.z)*s)*.5
      const side=(across<-.01?-1:1)*max(0,width-abs(across))*smooth(2.6,.53,abs(along))
      p.x+=c*side
      p.z+=s*side
    }
  }
  /** Make room for the upper body as well as the hips. Walkers ease back
   * onto their perimeter once the obstruction has gone. */
  giveRoom(a:Walker){
    if(!this.active.size)return false
    let displaced=false
    for(const body of this.active.values()){
      if(distSq(body.actor,a)>3.4)continue
      for(const p of body.mode==='stumble'||body.rise>.45?[body.actor]:[body.head,body.actor]){
        const x=a.x-p.x,z=a.z-p.z,d=hypot(x,z)
        if(d>=.84)continue
        a.x=p.x+.84*(d?x/d:cos(a.h))
        a.z=p.z+.84*(d?z/d:sin(a.h))
        displaced=true
      }
    }
    return displaced
  }
  private contact(g:Game,a:Actor){
    const prior=this.touching.get(a)
    if(prior&&!carHit(prior,a,.75))this.touching.delete(a)
    if(a===g.hero&&this.has(a))return
    for(const c of this.moving){
      if(c===prior||a.y>c.y+c.model.height-.14)continue
      const hit=carHit(c,a,.414)
      if(!hit)continue
      const speed=hit.nx*c.vx+hit.nz*c.vz
      if(speed<3.25)continue
      const direction=Math.atan2(hit.nx,-hit.nz)
      const along=cos(direction-a.h)
      const edge=translate(a,direction,.56)
      const drop=a.y-g.city.ground(edge,a.y)
      const balance=speed-min(a.speed,3)*along*.36+abs(sin(direction-a.h))*.75+max(0,drop)*5
      const mode=balance>=9?'tumble':balance>=5.35?'brace':'stumble'
      if(mode==='stumble'&&a===g.hero)continue
      // A broad bumper transfers momentum in the direction of travel.
      // Only a glancing blow follows the corner normal of the capsule.
      const path=Math.atan2(c.vx,-c.vz)
      const edgeHit=smooth(.29,.86,abs(sin(direction-path)))
      const heading=path+Math.atan2(sin(direction-path),cos(direction-path))*edgeHit
      const force=min(8.2,1.7+speed*.4)
      const fatal=a!==g.hero&&speed>=fatalSpeed
      if(fatal?this.kill(g,a,heading,force):this.knock(g,a,heading,force,mode==='brace'?.98:1.16,mode)){
        this.touching.set(a,c)
        if(c!==g.bikes.active&&mode!=='stumble'&&edgeHit<.8&&abs(c.speed)>5.5){
          this.active.get(a)!.bumper(c,speed,edgeHit)
        }
      }
      break
    }
  }
  update(g:Game,dt:number){
    for(const [a,{body}] of this.bodies){
      if(distSq(a,g.p)>145**2)this.cancel(a)
      else if(body.supportMoved(g.autos))this.active.set(a,body)
    }
    for(const body of this.active.values()){
      const a=body.actor
      if(a===g.hero&&g.driving||!body.fatal&&'replan' in a&&!g.law.units.some(u=>u.officer===a)){
        this.cancel(a)
        continue
      }
      const done=body.step(g.city,g.autos,dt,this.active.values())
      if(body.fatal){
        if(done){
          this.active.delete(a)
          this.bodies.get(a)!.pool??=poolUnder(g,body)
        }
        continue
      }
      if(body.rise>0||body.mode==='stumble'){
        let plan=this.standing.get(body)
        if(!plan){plan=new Footing(g,body);this.standing.set(body,plan)}
        plan.update(g,body)
      }
      if(done)this.release(g,body)
    }
    this.moving.length=0
    for(const c of g.autos)if(c.vx*c.vx+c.vz*c.vz>3.25**2&&distSq(c,g.p)<34**2)this.moving.push(c)
    const bike=g.bikes.active
    if(bike&&bike.vx*bike.vx+bike.vz*bike.vz>3.25**2)this.moving.push(bike)
    if(!this.moving.length)return
    if(!g.driving&&g.hero.grounded)this.contact(g,g.hero)
    // Fatal contacts remove the actor from the array being traversed.
    for(let i=g.law.units.length-1;i>=0;i--){
      const a=g.law.units[i].officer
      if(a)this.contact(g,a)
    }
    for(let i=g.crowd.people.length-1;i>=0;i--){
      const a=g.crowd.people[i]
      if(distSq(a,g.p)<30**2)this.contact(g,a)
    }
  }
}
