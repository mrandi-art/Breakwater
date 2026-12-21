import {cos,dist,max,sin} from '../../core/math'
import {blocks,canRegister,cutGates,cutJumps,cutStart,detour,insideGate} from '../../world/cut-through'
import {carHit} from '../vehicle'
import type {Game} from '../game'
import {clockText} from '../director'
import type {Action,Activity,Task} from '../director'
import {onFoot} from '../action/combat'

const finish=cutGates.at(-1)!
const vaultSection=[0,1,1,2,4,7,7]
export const cutGold=26,cutSilver=35,cutLimit=68,cutVaultGoal=5
export const cutMedal=(best:number,gold:boolean)=>gold?'Gold':best<=cutSilver?'Silver':'Bronze'

export class CutThrough implements Activity {
  readonly id='cut-through'
  readonly title='Cut Through'
  readonly start=cutStart
  readonly reward=140
  readonly maxPay=350
  stage:'idle'|'grid'|'running'='idle'
  next=0
  countdown=0
  elapsed=0
  flash=0
  bypass=false
  missed=false
  private counted=new Set<number>()
  private last=0
  private retryUntil=0
  get gate(){return cutGates[this.next]}
  get active(){return this.stage!=='idle'}
  get vaults(){return this.counted.size}
  ready(g:Game):boolean{return !g.jobs.busy||g.jobs.current===this}
  marker(){return this.active?null:this.start}
  action(g:Game):Action|null{
    if(this.active||g.heat||!onFoot(g)||!canRegister(g.p))return null
    return {label:this.title+'  ·  Park run  ·  Up to $'+this.maxPay,run:()=>g.jobs.start(this)}
  }
  rematch(g:Game):Action|null{
    if(g.time>=this.retryUntil||g.jobs.busy||g.heat||!onFoot(g)||dist(g.p,finish)>6)return null
    return {label:'Run Cut Through again',run:()=>g.jobs.start(this)}
  }
  begin(g:Game){
    if(!onFoot(g)||g.autos.some(c=>carHit(c,blocks,.72))){
      g.jobs.end(false,'Make room at the start line and return on foot.')
      return
    }
    this.stage='grid'
    this.next=this.elapsed=this.flash=this.retryUntil=0
    this.missed=this.bypass=false
    this.counted.clear()
    this.countdown=3
    this.last=g.traversal.count
    g.traversal.reset();g.gait.reset()
    Object.assign(g.hero,blocks,{y:g.city.ground(blocks),speed:0,stride:0,vy:0,grounded:true})
    g.nearby=null
    g.notice.life=g.jobs.talk.remaining=0
    g.jobs.guide(null,true)
    g.cue('count')
  }
  tick(g:Game,dt:number){
    const h=g.hero
    if(g.driving||g.access||h.swimming||g.heat){
      g.jobs.end(false,'Finish on foot without a pursuit.')
      return
    }
    if(this.stage==='grid'){
      const n=Math.ceil(this.countdown)
      this.countdown=max(0,this.countdown-dt)
      if(this.countdown<1e-6){
        this.countdown=0;this.stage='running'
        g.jobs.elapsed=0
        g.cue('go')
      }else if(n!==Math.ceil(this.countdown))g.cue('count')
      return
    }
    this.elapsed+=dt
    this.flash=max(0,this.flash-dt)
    if(this.elapsed>=cutLimit||h.x<103||h.x>177||h.z<385||h.z>471){
      g.jobs.end(false,this.elapsed>=cutLimit?'Time ran out. Return to the start.':'You left the park course.')
      return
    }
    if(g.falls.has(h))return
    // Reward distinct, completed hand plants in the correct part of the lap.
    if(g.traversal.count!==this.last){
      const index=cutJumps.findIndex(o=>o===g.traversal.last)
      if(index>=0&&this.next===vaultSection[index])this.counted.add(index)
      this.last=g.traversal.count
    }
    const gate=this.gate
    const alternate=this.next===1&&insideGate(h,detour)
    this.missed=(h.x-gate.x)*sin(gate.h)-(h.z-gate.z)*cos(gate.h)>2.5
    if(!insideGate(h,gate)&&!alternate)return
    if(alternate)this.bypass=true
    this.next++
    this.flash=.54
    this.missed=false
    if(this.next<cutGates.length){g.cue('gate');return}
    const gold=!this.bypass&&this.vaults>=cutVaultGoal&&this.elapsed<=cutGold
    const medal=cutMedal(this.elapsed,gold)
    const bonus=gold?this.maxPay-this.reward:this.elapsed<=cutSilver?75:0
    const best=this.elapsed<(g.jobs.records[this.id]?.best??Infinity)
    g.jobs.elapsed=this.elapsed
    this.retryUntil=g.time+32
    const summary=medal+'  ·  '+clockText(this.elapsed,true)+'  ·  '+this.vaults+' vaults'+(best?'  ·  Best time':'')
    g.jobs.end(true,summary,bonus,gold)
  }
  task():Task{
    return {title:this.title,objective:this.gate.label,counter:clockText(this.elapsed,true)}
  }
  cancel(){
    this.stage='idle'
  }
}
