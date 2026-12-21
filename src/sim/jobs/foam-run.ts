import {abs,bearing,ceil,clamp,dist,max,min} from '../../core/math'
import {depth,foamCourses,foamStarts,lateral,nearLaunch,throughGate} from '../../world/foam-run'
import type {Game} from '../game'
import type {Action,Activity} from '../director'
import {clockText} from '../director'

export const foamGold=46,foamSilver=60,foamLimit=92,foamPenalty=4,airPay=40
const wavePay=150,silverPay=50

export class FoamRun implements Activity {
  readonly id='foam-run'
  readonly title='Foam Run'
  readonly reward=180
  readonly maxPay=this.reward+3*airPay+wavePay
  launch=0
  stage:'idle'|'grid'|'running'='idle'
  countdown=0
  elapsed=0
  next=0
  airs=0
  spins=0
  resets=0
  missed=false
  flash=0
  note=''
  pending=false
  private last={x:0,z:0}
  private lastSpins=0
  private lockout=0
  private rematchUntil=0
  get start(){return foamStarts[this.launch]}
  get course(){return foamCourses[this.launch]}
  get gate(){return this.course.gates[min(this.next,this.course.gates.length-1)]}
  get active(){return this.stage!=='idle'}
  get remaining(){return foamLimit-this.elapsed}
  get gold(){return !this.resets&&this.elapsed<=foamGold&&this.airs>=2&&this.spins>0}
  get silver(){return this.elapsed<=foamSilver}
  get bonus(){return this.airs*airPay+(this.gold?wavePay:this.silver?silverPay:0)}
  get progress(){
    const a=this.gate
    return clamp((a.metres-min(a.leg,dist(this.last,a)))/this.course.length)
  }
  ready(g:Game):boolean{return !g.jobs.busy||g.jobs.current===this}
  marker(){return this.active?null:this.start}
  track(g:Game,launch=nearLaunch(g.p)){
    if(g.jobs.busy)return
    this.launch=launch===1?1:0
    g.jobs.track(this)
  }
  private available(g:Game){
    const s=g.surf
    if(!s.active||!s.mounted||s.airborne||g.heat)return false
    const at=foamStarts[nearLaunch(s.active)]
    return g.time<this.rematchUntil&&dist(s.active,at)<43||s.speed<6&&dist(s.active,at)<at.radius
  }
  action(g:Game):Action|null{
    if(g.jobs.busy||!this.available(g))return null
    const label=g.time<this.rematchUntil?'Foam Run · Race back':'Foam Run · 12 gates · Up to $'+this.maxPay
    return {label,run:()=>g.jobs.start(this)}
  }
  begin(g:Game){
    if(!this.available(g)){g.jobs.end(false,'Ride a Skimmer at Pearl Beach or Tern Bay.');return}
    this.launch=nearLaunch(g.p)
    this.stage='grid'
    this.next=this.airs=this.spins=this.resets=this.elapsed=this.flash=this.lockout=this.rematchUntil=0
    this.missed=this.pending=false
    this.lastSpins=g.stats.spins
    this.countdown=3
    this.note=''
    g.jobs.guide(null,true)
    g.notice.life=g.jobs.talk.remaining=0
    this.position(g)
    g.cue('count')
  }
  private position(g:Game){
    const origin=this.course.points[this.next]
    g.surf.lineUp(g,origin,bearing(origin,this.gate))
    this.last={x:origin.x,z:origin.z}
    this.pending=this.missed=false
    this.lastSpins=g.stats.spins
  }
  reset(g:Game){
    if(this.stage!=='running'||this.lockout>0||!g.surf.active)return
    this.resets++
    this.lockout=.75
    this.elapsed+=foamPenalty
    g.jobs.elapsed=this.elapsed
    this.position(g)
    this.feedback('Reset   +'+foamPenalty+' s')
    g.cue('notice')
  }
  private feedback(note:string){
    this.note=note
    this.flash=1.45
  }
  private landing(g:Game){
    this.pending=false
    if(!g.surf.cleanLanding){this.feedback('Clipped edge');return}
    this.airs++
    const spun=g.stats.spins>this.lastSpins
    if(spun)this.spins++
    this.feedback((spun?'360':'Air')+'   +$'+airPay)
    if(!spun)g.cue('gate')
  }
  tick(g:Game,dt:number){
    if(!this.active)return
    const s=g.surf,b=s.active
    if(!b||!s.mounted||g.heat){g.jobs.end(false,'Race interrupted.');return}
    if(this.stage==='grid'){
      const n=ceil(this.countdown)
      this.countdown=max(0,this.countdown-dt)
      this.position(g)
      g.jobs.elapsed=0
      if(this.countdown<1e-7){this.stage='running';this.countdown=0;g.cue('go')}
      else if(ceil(this.countdown)<n)g.cue('count')
      return
    }
    this.elapsed+=dt
    this.lockout=max(0,this.lockout-dt)
    this.flash=max(0,this.flash-dt)
    g.jobs.elapsed=this.elapsed
    if(this.remaining<=0){g.jobs.end(false,'Time up · '+this.next+' gates');return}
    // The bonus is earned on a clean landing, never just for pressing jump.
    if(this.pending&&!s.airborne)this.landing(g)
    const gate=this.gate
    const crossed=throughGate(this.last,b,gate)
    this.last.x=b.x;this.last.z=b.z
    this.missed=depth(b,gate)>1.8
    if(crossed){
      this.next++
      this.missed=false
      if(gate.air&&(s.airborne||s.landing===1)){
        this.pending=true
        if(!s.airborne)this.landing(g)
      }else if(gate.air)this.feedback('Jump the striped gates')
      if(gate.finish){
        this.rematchUntil=g.time+30
        const medal=this.gold?'Gold':this.silver?'Silver':'Bronze'
        const best=this.elapsed<(g.jobs.records[this.id]?.best??Infinity)
        g.jobs.end(true,medal+'  ·  '+clockText(this.elapsed,true)+'  ·  '+this.airs+' air gates'+(best?'  ·  Best time':''),this.bonus,this.gold)
      }else g.cue('gate')
    }
    this.lastSpins=g.stats.spins
  }
  jumpNow(g:Game){
    const b=g.surf.active
    if(!b||this.stage!=='running'||!this.gate.air||g.surf.airborne||g.surf.speed<4)return false
    const d=-depth(b,this.gate)
    return d>0&&d<g.surf.speed*.72&&abs(lateral(b,this.gate))<this.gate.width+3
  }
  task(){
    return {title:this.title,objective:'Ride between the buoys',counter:clockText(this.elapsed,true)}
  }
  cancel(){this.stage='idle';this.pending=this.missed=false;this.flash=0}
}
