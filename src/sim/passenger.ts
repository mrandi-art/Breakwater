import {PI,along,bearing,clamp,dampAngle,dist,min,sin,smooth,translate} from '../core/math'
import type {Point} from '../core/math'
import {pathPoint} from '../world/roads'
import {accessLayout,passengerSite} from './access'
import type {Game} from './game'
import {setSpeed} from './vehicle'
import type {Vehicle} from './vehicle'

type Site=NonNullable<ReturnType<typeof passengerSite>>
const strideSpeed=2.86
const span=1.24

/** Passenger movement runs on the fixed simulation clock. The visible actor,
 * opening door, brake lights and camera all use the same transition. */
export class Passenger {
  x:number
  z:number
  h:number
  seat=0
  stride=0
  walk=0
  open=0
  readonly side=1
  private elapsed=0
  private site:Site|null
  private latched=false
  private entering=true
  constructor(readonly car:Vehicle,readonly seed:number,site:Site){
    this.site=site
    const [start,next]=site.route
    this.x=start.x;this.z=start.z
    this.h=bearing(start,next)
    this.hold()
  }
  get moving(){return !!this.site}
  get rotation(){return (this.site?.angle??0)*this.open}
  get camera(){
    if(!this.site)return 0
    const duration=span+(this.entering?this.site.length/strideSpeed:0)
    return smooth(0,.49,this.elapsed)*smooth(0,.51,duration-this.elapsed)
  }
  private hold(){
    const c=this.car
    setSpeed(c,0)
    c.spin=c.yawRate=c.steer=c.throttle=0
    c.brake=true
  }
  leave(site:Site){
    this.site=site
    this.entering=this.latched=false
    this.elapsed=this.open=0
    this.hold()
  }
  private moveTo(p:Point){
    this.x=p.x;this.z=p.z
  }
  tick(g:Game,dt:number){
    const c=this.car,site=this.site
    const l=accessLayout(c.kind),inside=translate(c,c.h,-l.seatZ,l.seatX)
    if(!site){
      this.moveTo(inside)
      this.h=c.h
      return
    }
    this.elapsed+=dt
    this.hold()
    const approach=this.entering?site.length/strideSpeed:0
    if(this.elapsed<approach){
      const s=this.elapsed*strideSpeed
      const p=pathPoint(site.route,s),next=pathPoint(site.route,min(s+.38,site.length))
      this.stride+=dt*strideSpeed*4.48
      this.walk=smooth(0,.21,site.length-s)
      this.h=dampAngle(this.h,bearing(p,next),16,dt)
      this.moveTo(p)
      return
    }
    if(!this.latched){this.latched=true;g.cue('latch')}
    this.walk=0
    const t=clamp((this.elapsed-approach)/span)
    const pose=this.entering?t:1-t
    this.open=smooth(.04,.274,pose)*smooth(1,.744,pose)
    this.seat=smooth(.28,.735,pose)
    this.moveTo(along(site.outside,inside,this.seat))
    const facing=c.h+1.38*sin(PI*smooth(.122,.806,pose))
    this.h=this.entering&&pose<.18?dampAngle(this.h,facing,22,dt):facing
    if(t===1){
      g.cue('latch')
      c.brake=false
      this.site=null
    }
  }
  release(g:Game){
    const c=this.car
    if(this.moving)c.brake=false
    if(!this.entering&&this.seat<.04&&dist(this,c)<17)
      g.crowd.disembark(this.seed,{x:this.x,z:this.z},c.h+PI*.5,g.autos,true)
  }
}
