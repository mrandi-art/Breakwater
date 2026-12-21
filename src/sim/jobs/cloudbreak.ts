import {abs,bearing,ceil,clamp,dist,max,min,mix,smooth} from '../../core/math'
import {airfields} from '../../world/airfields'
import {cloudGates,cloudGrid,cloudLength,cloudStart,depth,missDistance,ringRadius,sweetSpot} from '../../world/cloudbreak'
import type {Game,Input} from '../game'
import type {Action,Activity,Task} from '../director'
import {clockText} from '../director'

export const flightLimit=165,goldTime=78,goldCentres=8,resetCost=4
const centrePay=15,goldPay=100,silverPay=50

export class Cloudbreak implements Activity {
  readonly id='cloudbreak'
  readonly title='Cloudbreak'
  readonly reward=340
  readonly start=cloudStart
  stage:'idle'|'grid'|'running'='idle'
  next=0
  elapsed=0
  countdown=0
  centres=0
  resets=0
  flash=0
  lastClean=false
  best=0
  missed=false
  metres=0
  private last={...cloudGrid}
  private retryUntil=0
  private launchY=0
  private lockout=0
  get maxPay(){return this.reward+centrePay*cloudGates.length+goldPay}
  get active(){return this.stage!=='idle'}
  get gate(){return cloudGates[Math.min(this.next,cloudGates.length-1)]}
  get remaining(){return flightLimit-this.elapsed}
  get gold(){return this.centres>=goldCentres&&this.resets===0&&this.elapsed<=goldTime}
  get progress(){return clamp(this.metres/cloudLength)}
  ready(g:Game):boolean{return !g.jobs.busy||g.jobs.current===this}
  marker(){return this.active?null:this.start}
  private available(g:Game){
    const f=g.flight
    if(!(f.active&&!f.boarding&&f.rpm>=.79&&!g.heat))return false
    return f.landed&&f.space.pad===airfields[0]||g.time<this.retryUntil&&f.speed<6&&!f.auto
  }
  action(g:Game):Action|null{
    if(!this.available(g)||g.jobs.busy)return null
    const label=g.time<this.retryUntil?'Fly Cloudbreak again':'Cloudbreak · '+cloudGates.length+' rings · Up to $'+this.maxPay
    return {label,run:()=>g.jobs.start(this)}
  }
  begin(g:Game){
    if(!this.available(g)){
      g.jobs.end(false,'Board the H4 at Pearl Beach.')
      return
    }
    this.stage='grid'
    this.next=this.elapsed=this.centres=this.flash=this.resets=this.metres=this.retryUntil=this.lockout=0
    this.countdown=3
    this.best=g.jobs.records[this.id]?.best??0
    this.lastClean=this.missed=false
    this.launchY=g.flight.landed&&g.flight.space.pad===airfields[0]?airfields[0].y:cloudGrid.y
    this.grid(g)
    g.notice.life=g.jobs.talk.remaining=0
    g.jobs.guide(null,true)
    g.cue('count')
  }
  private grid(g:Game){
    const y=mix(this.launchY,cloudGrid.y,smooth(2.94,.19,this.countdown))
    g.flight.lineUp(g,{...cloudGrid,y},bearing(cloudGrid,cloudGates[0]))
    Object.assign(this.last,cloudGrid)
  }
  reset(g:Game){
    if(this.stage!=='running'||this.lockout>0)return
    const gate=cloudGates[this.next-1]??cloudGrid
    g.flight.lineUp(g,gate,bearing(gate,this.gate))
    this.elapsed+=resetCost
    this.resets++
    this.lockout=.68
    this.missed=false
    this.flash=0
    this.metres=this.gate.metres-this.gate.leg
    Object.assign(this.last,{x:gate.x,y:gate.y,z:gate.z})
    g.shake=0
    g.say('Back on course','+'+resetCost+' seconds',1.4)
    g.cue('notice')
  }
  // The pilot still chooses up or down. Holding the correct button eases
  // the climb at the marked altitude. No input leaves manual hover intact.
  control(g:Game,i:Input){
    if(this.stage!=='running')return i
    const lift=i.lift??Number(i.handbrake)-Number(i.sprint)
    if(!lift)return i
    const dy=this.gate.y-g.flight.y
    if(dy*lift<0&&abs(dy)>2.32)return i
    return {...i,lift:lift*clamp(Math.sign(lift)*dy/6.67)}
  }
  private sample(g:Game){
    const f=g.flight
    this.last.x=f.x;this.last.y=f.y;this.last.z=f.z
  }
  tick(g:Game,dt:number){
    if(!this.active)return
    const f=g.flight
    if(!f.active||f.boarding||g.heat){g.jobs.end(false,'Return to Pearl Beach.');return}
    if(this.stage==='grid'){
      const count=ceil(this.countdown)
      this.countdown=max(0,this.countdown-dt)
      this.grid(g)
      if(this.countdown>1e-7){
        if(ceil(this.countdown)<count)g.cue('count')
      }else{
        this.stage='running';this.countdown=0;g.cue('go')
      }
      g.jobs.elapsed=0
      return
    }
    this.elapsed+=dt
    g.jobs.elapsed=this.elapsed
    this.lockout=max(0,this.lockout-dt)
    this.flash=max(0,this.flash-dt)
    if(this.remaining<=0){g.jobs.end(false,'Time up · '+this.next+' rings');return}
    const gate=this.gate
    this.metres=gate.metres-min(gate.leg,dist(f,gate))
    const error=missDistance(this.last,f,gate)
    this.sample(g)
    this.missed=depth(f,gate)>2.8
    if(error>ringRadius)return
    this.next++
    this.missed=false
    this.flash=.87
    this.lastClean=error<=sweetSpot
    if(this.lastClean)this.centres++
    g.cue(this.lastClean?'clean':'gate')
    if(this.next===cloudGates.length){
      this.metres=cloudLength
      const gold=this.gold,silver=this.elapsed<=112
      const bonus=this.centres*centrePay+(gold?goldPay:silver?silverPay:0)
      const rank=gold?'Gold':silver?'Silver':'Bronze'
      const record=this.best&&this.elapsed<this.best?'  ·  New best':''
      g.jobs.end(true,rank+'  ·  '+clockText(this.elapsed,true)+'  ·  '+this.centres+(this.centres===1?' centre':' centres')+record,bonus,gold)
    }
  }
  task(_g:Game):Task{
    return {title:this.title,objective:'Fly through ring '+(this.next+1),counter:clockText(this.elapsed,true)}
  }
  cancel(g:Game){
    if(this.active&&g.flight.active){
      this.retryUntil=g.time+32
      if(g.flight.landed)g.flight.manual()
    }
    this.stage='idle'
    this.missed=false
  }
}
