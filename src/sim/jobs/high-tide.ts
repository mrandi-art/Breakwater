import {abs,clamp,dist,distSq,max} from '../../core/math'
import {gridPlayer,gridRival,raceMetres,throughGate,tideGates,tideStart} from '../../world/high-tide'
import {hurdles} from '../../world/court'
import {carHit} from '../vehicle'
import {Surfer} from '../surfer'
import type {Game} from '../game'
import type {Action,Activity,Task} from '../director'
import {clockText} from '../director'

export const tideLimit=92
const finish=tideGates.at(-1)!
const vaultPoints=[1,2,4]
const hurdlePay=40
const winnerPay=(pro:boolean)=>pro?150:110

export class HighTide implements Activity {
  readonly id='high-tide'
  readonly title='High Tide'
  readonly reward=100
  readonly start=tideStart
  stage:'idle'|'grid'|'running'='idle'
  elapsed=0
  next=0
  countdown=0
  flash=0
  metres=0
  lead=0
  private lastCount=0
  private crossed=0
  private retryUntil=0
  rival:Surfer|null=null
  get active(){return this.stage!=='idle'}
  get pro(){return this.rival?.pro??false}
  get gate(){return tideGates[this.next]}
  get vaults(){return vaultPoints.filter(mask=>mask&this.crossed).length}
  maxPay(pro:boolean){return this.reward+winnerPay(pro)+hurdlePay}
  get remaining(){return tideLimit-this.elapsed}
  get position(){return this.rival?.finish||this.lead<-.05?2:1}
  get perfect(){return this.crossed===7}
  ready(g:Game):boolean{return !g.jobs.busy||g.jobs.current===this}
  marker(){return this.active?null:this.start}
  action(g:Game):Action|null{
    if(this.active||g.hero.swimming||!g.hero.grounded)return null
    if(g.ride)return {label:'High Tide · On foot',run:()=>g.say('High Tide','Park up and walk to the race flag.')}
    const pro=g.jobs.records[this.id]?.gold
    return {label:'High Tide'+(pro?' Pro':'')+' · Run and swim · Up to $'+this.maxPay(!!pro),run:()=>g.jobs.start(this)}
  }
  rematch(g:Game):Action|null{
    if(this.active||g.time>=this.retryUntil||g.heat||g.ride||!g.hero.grounded||dist(g.hero,finish)>6)return null
    return {label:'Race Ivo again',run:()=>g.jobs.start(this)}
  }
  begin(g:Game){
    if(g.ride||g.hero.swimming||g.access||g.traversal.active){
      g.jobs.end(false,'Return to the flag on foot.')
      return
    }
    const blocked=g.autos.some(c=>[gridPlayer,gridRival].some(p=>distSq(p,c)<25&&carHit(c,p,.61)))
    if(blocked){g.jobs.end(false,'Clear the start line and try again.');return}
    this.stage='grid'
    this.elapsed=this.next=this.flash=this.metres=this.lead=this.crossed=this.retryUntil=0
    this.countdown=3
    this.rival=new Surfer(g,!!g.jobs.records[this.id]?.gold)
    this.lastCount=g.traversal.count
    g.traversal.reset();g.gait.reset();g.wake.clear()
    Object.assign(g.hero,gridPlayer,{y:g.city.ground(gridPlayer),speed:0,stride:0,vy:0,grounded:true,swimming:false})
    g.nearby=null
    g.notice.life=g.jobs.talk.remaining=0
    g.jobs.guide(null,true)
    g.cue('count')
  }
  tick(g:Game,dt:number){
    const ivo=this.rival
    if(!ivo||!this.active)return
    if(g.ride||g.access||g.heat||g.wheel.active){
      g.jobs.end(false,'Finish on foot and in the water.')
      return
    }
    if(this.stage==='grid'){
      const n=Math.ceil(this.countdown)
      this.countdown=max(0,this.countdown-dt)
      ivo.tick(dt,0)
      if(this.countdown<1e-6){
        this.countdown=0;this.stage='running';g.jobs.elapsed=0
        g.cue('go')
      }else if(n!==Math.ceil(this.countdown))g.cue('count')
      return
    }
    this.elapsed+=dt
    this.flash=max(0,this.flash-dt)
    ivo.tick(dt,this.elapsed)
    if(this.elapsed>tideLimit||g.hero.x>18||g.hero.x< -147||abs(g.hero.z-101)>72){
      g.jobs.end(false,this.elapsed>tideLimit?'Out of time.':'You left the beach course.')
      return
    }
    if(this.next===0&&this.lastCount!==g.traversal.count){
      const n=hurdles.findIndex(o=>o===g.traversal.last)
      if(n>=0&&n<3)this.crossed|=vaultPoints[n]
      this.lastCount=g.traversal.count
    }
    const gate=this.gate
    if(throughGate(g.hero,gate)&&(gate.kind!=='buoy'||g.hero.swimming)){
      this.next++
      this.flash=.53
      if(this.next===tideGates.length){
        const won=!ivo.finish||this.elapsed<=ivo.finish
        const gold=won&&this.perfect
        const bonus=(won?winnerPay(ivo.pro):0)+(this.perfect?hurdlePay:0)
        const label=gold?'Gold':won?'1st place':'2nd place'
        const pb=this.elapsed<(g.jobs.records[this.id]?.best??Infinity)
        this.retryUntil=g.time+22
        g.jobs.elapsed=this.elapsed
        g.jobs.end(true,label+'  ·  '+clockText(this.elapsed,true)+(pb?'  ·  Best time':''),bonus,gold)
        return
      }
      g.cue('gate')
    }
    this.metres=raceMetres(g.hero,this.next)
    this.lead=clamp(this.metres-raceMetres(ivo.hero,ivo.next),-999,999)
  }
  task(_g:Game):Task{
    return {title:this.title,objective:this.gate?.label??'Finish',counter:clockText(this.elapsed,true)}
  }
  cancel(_g:Game){
    this.stage='idle'
    this.rival=null
  }
}
