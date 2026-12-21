import {clamp,floor,hypot,smooth,translate} from '../core/math'
import type {Point,Pos} from '../core/math'
import {waterHeight} from '../world/tides'
import type {Game} from './game'
import type {Runner} from './runner'
import {handEntry} from './swim'

export const wakeCapacity=16,wakeLife=2.64
export interface Pulse extends Pos {
  at:number
  vy:number
  power:number
  spray:number
  seed:number
}

/** Fixed-clock history of water contacts. Only fresh impacts throw spray.
 * Older pulses stay anchored in the surface as the swimmer moves away. */
export class Wake {
  readonly pulses:Pulse[]=[]
  private player={wet:false,next:0}
  private rival={wet:false,next:0}
  private car=false
  private next=0

  clear(){
    this.pulses.length=0
    this.next=0
    this.car=this.player.wet=this.rival.wet=false
  }
  private add(g:Game,p:Point,power:number,spray=0){
    if(this.pulses.length>=wakeCapacity)this.pulses.shift()
    const y=waterHeight(p,g.time,g.rain)
    const vy=spray?(waterHeight(p,g.time+.02,g.rain)-y)*50:0
    this.pulses.push({x:p.x,z:p.z,y,vy,at:g.time,power,spray,
      seed:floor(g.time*12837+p.x*907+p.z*531)})
  }
  boardLanding(g:Game,p:Point,speed:number){
    const strength=.61+.63*clamp(speed/20)
    this.add(g,p,strength,strength)
  }
  update(g:Game){
    while(this.pulses.length&&g.time-this.pulses[0].at>=wakeLife)this.pulses.shift()
    const c=g.ride
    if(c&&g.submerged>0){
      const speed=clamp(hypot(c.vx,c.vz)/14)
      if(!this.car||g.time>=this.next){
        const first=!this.car
        for(const s of [-1,1]){
          const p=translate(c,c.h,c.model.length*(first?.32:.12),s*c.model.width*.52)
          this.add(g,p,first?1.49:.69+speed*.37,first?1.25:speed*.63)
        }
        this.next=g.time+.19
      }
      this.car=true
      this.player.wet=false
      return
    }
    this.car=false
    const rival=g.jobs.tide.rival
    if(rival)this.swimmer(g,rival,this.rival)
    else this.rival.wet=false
    if(!c)this.swimmer(g,g,this.player)
    else this.player.wet=false
  }
  private swimmer(g:Game,runner:Runner,state:{wet:boolean,next:number}){
    const {hero:h,gait}=runner
    if(!h.swimming){state.wet=false;return}
    if(!state.wet){
      this.add(g,h,1,.86)
      state.wet=true
      state.next=g.time+.18
    }
    const motion=smooth(.22,3.38,gait.speed)
    if(gait.stroke){
      const p=handEntry(h,h.stride,gait.stroke,gait.speed)
      this.add(g,p,.4+.4*motion,.27+.374*motion)
    }
    if(g.time>=state.next){
      this.add(g,translate(h,h.h,-.48*motion),.29+.174*motion,.244*motion)
      state.next=g.time+.69-.425*motion
    }
  }
}
