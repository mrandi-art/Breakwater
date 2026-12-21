import {abs, angle, clamp, cos, damp, distSq, max, min, sin, smooth, sq} from '../core/math'
import type {Pose} from '../core/math'
import type {Game} from './game'
import type {Course} from '../world/course'
import {collide,contacts,resetCar} from './vehicle'
import type {Vehicle} from './vehicle'
import {Pilot} from './pilot'

/** Gate index is authoritative. Smooth coordinates are used for vehicle control only. */
export class Runner {
  next=0
  s=0
  finished=0
  constructor(readonly course:Course,readonly car:Vehicle,readonly name:string) {
    this.s=course.progress(car,0)
  }
  advance(time:number){
    if(this.finished)return false
    const hit=this.course.reached(this.car,this.next)
    if(hit){
      this.next++
      if(this.next===this.course.gates.length)this.finished=time
    }
    this.s=this.course.progress(this.car,this.next)
    return hit
  }
  reset(g:Game){
    const wanted=clamp(this.s-2,-10,this.course.length-12)
    for(const shift of [0,-6,-12,-20,-26,-32])for(const offset of [1.6,-1.6,3.35,-3.35]){
      const at=this.course.line(wanted+shift,offset)
      if(!g.city.isFree(at,2.5)||g.autos.some(v=>v!==this.car&&distSq(v,at)<sq(max(5.8,(v.model.length+this.car.model.length)*.5+.18))))continue
      resetCar(this.car,at)
      this.s=this.course.progress(at,this.next)
      return true
    }
    return false
  }
}

const lanes=[-3.49,-1.36,1.36,3.49]
export class Rival extends Runner {
  pilot:Pilot
  targetLane=0
  lane=0
  private pathS=0
  private decision=0
  private lastS=0
  private hold=0
  recoveries=0
  constructor(course:Course,car:Vehicle,name:string,readonly cruise:number,readonly preference:number,readonly delay:number){
    super(course,car,name)
    this.pilot=new Pilot(car)
    this.pathS=this.s
    this.lane=this.targetLane=preference
  }
  /** Find the closest point on the rounded line in a short interval. The
   * measured road distance jumps ahead at the midpoint of a turn. */
  private project(){
    const gate=this.course.gates[this.next]
    const s=clamp(this.pathS,this.s-23,this.s+23)
    let lo=s-4,hi=min(gate.s+1,s+6)
    for(let k=0;k<7;k++){
      const a=lo+(hi-lo)*.333,b=hi-(hi-lo)*.333
      if(distSq(this.course.line(a),this.car)<distSq(this.course.line(b),this.car))hi=b
      else lo=a
    }
    this.pathS=(lo+hi)*.5
  }
  private choose(g:Game,base:Pose,straight:boolean){
    const c=this.car,h=base.h
    const costs=lanes.map(x=>abs(x-this.preference)*.29+abs(x-this.lane)*.24+abs(x-this.targetLane)*.1+(straight?0:abs(x)*1.14))
    for(const other of g.autos){
      if(other===c||distSq(c,other)>sq(52))continue
      const dx=other.x-base.x,dz=other.z-base.z
      const ahead=dx*sin(h)-dz*cos(h)
      if(ahead< -2||ahead>49)continue
      const lateral=dx*cos(h)+dz*sin(h)
      if(abs(lateral)>7.25)continue
      const relative=c.speed-other.vx*sin(h)+other.vz*cos(h)
      const close=clamp((ahead-2)/max(1,relative),0,2.5)
      const weight=max(smooth(19,1,ahead),smooth(2.36,.34,close))
      const predicted=lateral+(other.vx*cos(h)+other.vz*sin(h))*min(close,.53)
      for(let k=0;k<lanes.length;k++){
        const gap=abs(lanes[k]-predicted)
        costs[k]+=weight*(10*smooth(2.55,1.74,gap)+3*smooth(3.64,1.96,gap))
        if(ahead<7&&gap<2.17)costs[k]+=5
      }
    }
    this.targetLane=lanes[costs.indexOf(min(...costs))]
    if(!straight)this.targetLane*=.53
  }
  step(g:Game,time:number,dt:number){
    const c=this.car
    if(this.finished)return
    if(time<this.delay)return
    this.project()
    const s=this.pathS
    const base=this.course.line(s)
    const bend=this.course.corner(s)
    const until=bend?bend.s-s:Infinity
    const straight=until>34&&abs(angle(base.h-this.course.line(s-14).h))<.14
    this.decision-=dt
    if(this.decision<=0){
      this.choose(g,base,straight)
      this.decision=.146
    }
    this.lane=damp(this.lane,this.targetLane,3.9,dt)
    const speed=abs(c.speed)
    const look=clamp(5.43+speed*.334,7.9,19.75)
    const aim=this.course.line(s+look,this.lane)
    const cornerSpeed=12.1+(.08*(this.cruise-30))
    const cap=Math.sqrt(cornerSpeed**2+max(0,until-11.5)*26)
    const pace=min(this.cruise,cap)*(1-.098*g.wet)
    // The line selector above owns avoidance. Use the pilot for low-level
    // steering, braking, collision with buildings and reversing out of trouble.
    this.pilot.drive(g.city,[],aim,pace,dt,{direct:true})
    for(const b of g.autos){
      if(c===b)continue
      const hit=contacts(c,b)
      if(!hit)continue
      const impact=collide(c,b,hit)
      g.traffic.afterContact(b,impact,hit.depth)
      if(impact>4&&b===g.ride&&b.lastHit<=0){
        g.shake=clamp(impact/29,.12,.88)
        g.cue('impact')
        b.lastHit=.26
      }
    }
    this.advance(time)
    if(this.finished){g.traffic.retire(c);return}
    if(this.s>this.lastS+2.1){
      this.lastS=this.s;this.hold=0
    }else this.hold+=dt
    if(this.hold>(distSq(c,g.p)>sq(55)?4.26:8.93)&&this.reset(g)){
      this.recoveries++
      this.pathS=this.lastS=this.s
      this.pilot=new Pilot(c)
      this.hold=0
    }
  }
}
