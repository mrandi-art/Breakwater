import {PI,TAU,abs,angle,clamp,cos,damp,dist,max,min,mix,mod,sin,smooth,translate} from '../core/math'
import type {Pose} from '../core/math'
import type {Game} from './game'

type Frame=Pick<Game,'hero'|'city'|'cue'> & Partial<Pick<Game,'access'|'ride'|'wheel'>>

export interface StepTarget extends Pose {
  y:number
  side:number
  grounded:boolean
  pitch:number
  phase:number
  lift:number
}
const foot=(side:number):StepTarget=>({side,x:0,y:0,z:0,h:0,grounded:false,pitch:0,phase:0,lift:0})

/** World-space targets sampled on the simulation clock. Stance feet remain
 * planted independently of frame rate, swing feet aim for the next contact. */
export class Gait {
  readonly feet=[foot(-1),foot(1)]
  phase=.31
  speed=0
  turn=0
  move=0
  run=0
  air=0
  landing=0
  stroke=0
  distance=0
  floor=0
  private landTime=0
  private strength=0
  private previous:Pose|null=null
  private falling=0
  private wasOnGround=false
  private onSwim=false
  private swimPhase=0
  get ready(){return !!this.previous}

  reset(){
    this.air=this.turn=this.speed=this.move=this.run=this.strength=this.falling=this.landing=this.distance=0
    this.stroke=this.swimPhase=0
    this.previous=null
    this.wasOnGround=this.onSwim=false
    for(const foot of this.feet)foot.grounded=false
  }
  update(g:Frame,dt:number){
    const h=g.hero
    this.stroke=this.distance=0
    if(g.ride||g.wheel?.active||g.access&&!g.access.approaching){
      if(this.ready)this.reset()
      return
    }
    let last=this.previous
    if(last&&dist(last,h)>max(.74,dt*13)){this.reset();last=null}
    this.distance=last?min(dist(last,h),dt*10.3):0
    const speed=this.distance/max(.001,dt)
    const spin=last?angle(h.h-last.h)/max(.001,dt):0
    this.turn=damp(this.turn,clamp(spin/4.6,-1,1),13,dt)
    this.speed=damp(this.speed,speed,speed>this.speed?23:19,dt)
    this.move=smooth(.08,1.94,this.speed)
    this.run=smooth(3.37,7.58,this.speed)
    this.previous={x:h.x,z:h.z,h:h.h}
    this.landTime+=dt
    if(h.swimming){
      const before=this.swimPhase
      this.swimPhase+=dt*(1.47+speed*1.81)
      h.stride=this.swimPhase
      this.air=this.falling=this.landing=this.strength=0
      this.wasOnGround=false;this.onSwim=true
      if(speed>.28&&Math.floor(before/PI)!==Math.floor(this.swimPhase/PI)){
        this.stroke=Math.floor(this.swimPhase/PI)%2===0?1:-1
        g.cue('splash')
      }
      for(const f of this.feet)f.grounded=false
      return
    }
    this.floor=!last||!h.grounded||!this.wasOnGround?h.y:damp(this.floor,h.y,17,dt)
    const landed=h.grounded&&!this.wasOnGround&&this.air>.07&&!this.onSwim
    this.onSwim=false
    if(landed){
      this.landTime=0
      this.strength=clamp((this.falling-1.1)/5.1)
      this.phase=this.phase<.5?0:.5
      if(this.strength>.12)g.cue('land')
    }
    this.wasOnGround=h.grounded
    this.air=h.grounded?0:this.air+dt
    this.falling=h.grounded?0:max(this.falling,-h.vy)
    this.landing=this.strength*smooth(0,.069,this.landTime)*smooth(.338,.069,this.landTime)
    if(!h.grounded){
      for(const f of this.feet)f.grounded=false
      return
    }

    // Walking has a short double-support phase. At a sprint there is a clear
    // flight between contacts, while the planted part stays within leg reach.
    const gaitSpeed=min(this.speed,speed+.27)
    const stepLength=.54+.21*smooth(0,1.82,gaitSpeed)+.386*smooth(1.51,3.63,gaitSpeed)+.78*this.run
    const cycle=stepLength*2
    const planted=clamp((.678+.058*this.run)/cycle,.176,.619)
    const prev=this.phase
    this.phase=mod(this.phase+this.distance/cycle,1)
    h.stride=this.phase*TAU
    const beat=Math.floor(prev*2)!==Math.floor(this.phase*2)
    if(!g.access&&!landed&&beat&&this.speed>.51)g.cue('step')
    for(const f of this.feet){
      const s=f.side
      const t=f.phase=mod(this.phase+(s===1?.5:0),1)
      const swing=clamp((t-planted)/(1-planted))
      const span=cycle*planted
      const reach=(t<planted?(t/planted-.5)*span:
        (.5-smooth(0,1,swing))*span+sin(TAU*swing)*(.088+.149*this.run))
      const ideal=translate(h,h.h,mix(s*.06,-reach,this.move),s*mix(.117,.078,this.move))
      const stance=t<planted&&this.move>.82
      // Permit a replant on a hairpin or hard reversal. Clamping the hip
      // instead would pull the player backwards against the input.
      const hold=stance&&f.grounded&&dist(f,ideal)<.185&&abs(angle(f.h-h.h))<.57
      if(!hold){
        f.x=ideal.x;f.z=ideal.z
        f.h=h.h+s*mix(.104,.024,this.move)
      }
      f.grounded=stance
      const drive=smooth(1.48,3.6,this.speed)
      const rise=sin(PI*swing)*(1+.35*sin(TAU*swing))
      f.lift=max(0,rise)*(.081+.119*drive+.238*this.run)*this.move
      const toe=t<planted?.141*smooth(.26,0,t/planted)-.36*smooth(.64,1,t/planted):
        -.36*(1-smooth(.25,.78,swing))-.57*rise*(1-smooth(.36,.75,swing))+.141*smooth(.49,.83,swing)
      f.pitch=toe*this.move
      // A shoe can be over a kerb while the ankle is still above the road.
      // Test its toe and heel, including the width of the rotating sole.
      let floor=g.city.ground(f,h.y)
      const pitchShift=.096*sin(f.pitch)
      for(const forward of [.207,.114,-.087]){
        const length=forward*cos(f.pitch)+pitchShift
        for(const side of [-.061,.061])floor=max(floor,g.city.ground(translate(f,f.h,length,side),h.y))
      }
      const base=h.y-g.city.ground(h)>.24?h.y:clamp(floor,h.y-.18,h.y+.18)
      f.y=base+f.lift
    }
  }
}
