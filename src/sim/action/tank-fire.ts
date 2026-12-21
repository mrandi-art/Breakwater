import {abs,angle,bearing,clamp,cos,dampAngle,dist,max,sin,translate} from '../../core/math'
import type {Pos} from '../../core/math'
import type {Game} from '../game'
import type {Unit} from '../pursuit'
import type {Vehicle} from '../vehicle'

export interface Turret {
  heading:number
  pitch:number
  flash:number
}
interface Lock {
  unit:Unit
  point:Pos
  at:number
  span:number
}

function point(g:Game):Pos{
  return {x:g.p.x,y:g.city.ground(g.p)+.07,z:g.p.z}
}

export function barrelTip(c:Vehicle,pose:Turret){
  return {...translate(c,pose.heading,1.21+2.13*cos(pose.pitch)),y:c.y+1.9+2.13*sin(pose.pitch)}
}

/** One warning across both reinforcements. The marked spot stops following
 * the player as soon as it appears. The visible flight can still be blocked. */
export class TankFire {
  readonly poses=new WeakMap<Vehicle,Turret>()
  warning:Lock|null=null
  private next=0
  private last?:Vehicle
  clear(g:Game){
    this.warning=null
    this.last=undefined
    this.next=0
    const flights=g.effects.flights
    for(let i=flights.length-1;i>=0;i--)if(flights[i].type==='tank')flights.splice(i,1)
  }
  private clearView(g:Game,u:Unit){
    const c=u.car,d=dist(c,g.p)
    return u.seen&&!u.disabled&&c.ignition===undefined&&c.wreckedAt===undefined&&d>6&&d<51
  }
  update(g:Game,dt:number){
    // Ground warnings have no meaningful marker under an airborne pilot.
    if(g.heat!==5||g.combat.defeated||g.law.searching||g.wheel.active||
      g.flight.active&&!g.flight.landed||g.surf.active||g.hero.swimming&&!g.ride){
      this.warning=null
      return
    }
    let selected:Unit|undefined,score=Infinity
    for(const u of g.law.units){
      const c=u.car
      if(c.service!=='tank')continue
      let pose=this.poses.get(c)
      if(!pose){
        pose={heading:c.h,pitch:0,flash:-10}
        this.poses.set(c,pose)
      }
      const eligible=this.clearView(g,u)
      const target=this.warning?.unit===u?this.warning.point:eligible?point(g):null
      const h=target?bearing(c,target):c.h
      const pitch=target?Math.atan2(target.y-c.y-1.9,max(1,dist(c,target)-1.21)):0
      pose.heading=dampAngle(pose.heading,h,6.8,dt)
      pose.pitch=dampAngle(pose.pitch,clamp(pitch,-.34,.18),7.2,dt)
      if(!eligible||abs(angle(pose.heading-h))>.26)continue
      const cost=dist(c,g.p)+(c===this.last?51:0)
      if(cost<score){score=cost;selected=u}
    }
    const lock=this.warning
    if(lock){
      const u=lock.unit,c=u.car
      if(!g.law.units.includes(u)||!this.clearView(g,u)||dist(c,lock.point)<5.2||
        g.city.trace(c,lock.point,1.17,.06,true)<.999){
        this.warning=null
        this.next=g.time+.81
        return
      }
      if(g.time-lock.at<lock.span)return
      this.warning=null
      const pose=this.poses.get(c)!
      pose.heading=bearing(c,lock.point)
      pose.pitch=Math.atan2(lock.point.y-c.y-1.9,dist(c,lock.point)-1.21)
      pose.flash=g.time
      g.effects.launch(g,'tank',barrelTip(c,pose),{point:lock.point,kind:'street'},c)
      g.cue('cannon')
      this.last=c
      this.next=g.time+3.18
      return
    }
    if(!selected||g.time<this.next||g.law.age<3.24||g.law.triggerGrace>.32||g.combat.warning||g.access)return
    this.warning={unit:selected,point:point(g),at:g.time,span:1.46}
    g.cue('incoming')
  }
}
