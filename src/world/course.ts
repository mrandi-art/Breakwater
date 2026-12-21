import {abs,along,angle,bearing,clamp,cos,dist,distSq,sin,translate} from '../core/math'
import type {Pose,Point} from '../core/math'

interface Bend extends Pose {
  s:number
  turn:number
  exit:number
}
export interface Gate extends Bend {index:number;finish:boolean}

/** Distance s is measured along the straights. The smoothed racing line,
 * checkpoint order, arrows, leaderboard and minimap all use the same s. */
export class Course {
  readonly bends:Bend[]=[]
  readonly gates:Gate[]=[]
  readonly length:number
  readonly trace:Point[]
  constructor(coords:[number,number][]){
    this.trace=coords.map(([x,z])=>({x,z}))
    let s=0
    for(const [i,p] of this.trace.entries()){
      const prev=this.trace[i-1],next=this.trace[i+1]
      const h=prev?bearing(prev,p):bearing(p,next),exit=next?bearing(p,next):h
      const start=s
      const len=prev?dist(prev,p):0
      s+=len
      const bend={...p,s,h,exit,turn:angle(exit-h)}
      this.bends.push(bend)
      if(!prev)continue
      const spans=Math.ceil(len/166)
      for(let k=1;k<spans;k++){
        this.gates.push({...along(prev,p,k/spans),s:start+k*len/spans,h,exit:h,turn:0,index:this.gates.length,finish:false})
      }
      this.gates.push({...bend,index:this.gates.length,finish:!next})
    }
    this.length=s
  }
  /** Progress cannot be advanced by taking a shortcut to a different street.
   * Negative progress is possible on the grid and useful for standings. */
  progress(p:Point,index:number){
    const gate=this.gates[index]
    if(!gate)return this.length
    const along=(p.x-gate.x)*sin(gate.h)-(p.z-gate.z)*cos(gate.h)
    return clamp(gate.s+along,index>0?this.gates[index-1].s:-42,gate.s)
  }
  reached(p:Point,index:number){
    const gate=this.gates[index]
    if(!gate)return false
    const dx=p.x-gate.x,dz=p.z-gate.z
    const along=dx*sin(gate.h)-dz*cos(gate.h)
    const across=dx*cos(gate.h)+dz*sin(gate.h)
    if(abs(gate.turn)>.1)return distSq(p,gate)<=14.4**2
    return abs(across)<=9.2&&along>=(gate.finish?0:-3.4)&&along<9
  }
  line(s:number,offset=0,radius=15):Pose {
    const points=this.bends
    for(let j=1;j<points.length;j++){
      const b=points[j]
      if(s<b.s-radius||j===points.length-1){
        return {...translate(b,b.h,s-b.s,offset),h:b.h}
      }
      if(s<b.s+radius){
        const t=clamp(.5+(s-b.s)/(radius*2))
        const start=translate(b,b.h,-radius)
        const end=translate(b,b.exit,radius)
        const a=along(start,b,t),c=along(b,end,t)
        const h=bearing(a,c)
        return {...translate(along(a,c,t),h,0,offset),h}
      }
    }
    return points[0]
  }
  corner(s:number){
    for(let i=1;i<this.bends.length-1;i++)if(this.bends[i].s>s)return this.bends[i]
    return null
  }
}

// East over the retail strip, north through downtown, back across North Causeway
// and down the waterfront. Full circuit starts and finishes outside Sunstop.
export const twinBridges=new Course([
  [53,37],[696,37],[696,-215],[916,-215],[916,-418],
  [188,-418],[188,-90],[0,-90],[0,37],[53,37],
])
