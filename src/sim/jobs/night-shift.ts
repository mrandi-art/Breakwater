import { abs, dist, max, mod } from '../../core/math'
import type {Game} from '../game'
import type {Activity,Marker,Task,Action} from '../director'
import { clockText } from '../director'
import { shop } from '../../world/sunstop'

const curb:Marker={...shop.curb,label:'Sunstop Market',symbol:'J',key:'sunstop',color:'gold',radius:27.5}
const entrance:Marker={...shop.door,label:'Enter Sunstop',symbol:'J',key:'entry',color:'gold',radius:2.3}
const counter:Marker={...shop.till,label:'Talk to Jules',symbol:'J',key:'clerk',color:'gold',radius:2.19}
const parcel:Marker={...shop.bag,label:'Collect the tape',symbol:'♪',key:'tape',color:'gold',radius:1.65,y:.74}
const office:Marker={...shop.player,label:'Bonus • Tape deck',symbol:'♪',key:'studio',color:'mint',radius:2.05,y:1.89}
export const DJ:Marker={x:-10.8,z:-180,label:'Lido Pier',symbol:'S',key:'pier',color:'gold',radius:8.7}
const front:Marker={...shop.door,label:'Leave Sunstop',symbol:'↗',key:'exit-mart',color:'gold',radius:2.2}
const back:Marker={...shop.rear,label:'Leave Sunstop',symbol:'↗',key:'exit-yard',color:'gold',radius:2.2}

export class BeatMatch {
  active=false
  phase=0
  goal=.267
  strikes=0
  hits=0
  life=0
  feedback=0
  good=false
  get width(){return .176-.024*this.hits}
  get aligned(){return abs(mod(this.phase-this.goal+.5,1)-.5)<this.width*.5}
  start(){
    this.active=true
    this.strikes=this.hits=this.phase=this.feedback=0
    this.goal=.263
    this.life=16
  }
  tick(dt:number){
    this.feedback=max(0,this.feedback-dt)
    this.life=max(0,this.life-dt)
    this.phase=mod(this.phase+dt*(.389+this.hits*.059),1)
  }
  press(){
    if(this.feedback>.23)return
    this.good=this.aligned
    this.feedback=.53
    if(this.good){
      this.hits++
      this.goal=mod(this.phase+(this.hits===1?.59:.726),1)
    }else this.strikes++
  }
}

type Stage='idle'|'collect'|'bonus'|'return'|'outside'|'chase'|'drop'
export class NightShift implements Activity {
  readonly id='night-shift'
  readonly title='The Night Shift'
  readonly reward=640
  readonly bonusPay=320
  readonly maxPay=this.reward+this.bonusPay
  readonly start=curb
  readonly beat=new BeatMatch()
  stage:Stage='idle'
  remaining=0
  timer=0
  carry=false
  bonus=false
  fumbled=false
  get placed(){return this.stage==='collect'&&this.timer>.68}
  ready(g:Game):boolean{return g.jobs.shopClosed<=0&&(!g.jobs.busy||g.jobs.current===this)}
  private advance(g:Game,stage:Stage){
    this.timer=0
    this.stage=stage
    const goal=this.marker(g)
    g.jobs.guide(goal?{...goal,name:goal.label,job:true}:null,true)
  }
  begin(g:Game) {
    this.bonus=this.carry=this.fumbled=false
    this.beat.active=false
    this.remaining=185
    this.advance(g,'collect')
    g.cue('notice')
    g.say(this.title,'Signal 87.8   ·   $640',3.25)
    g.jobs.speak('Jules','The last pirate broadcast in town. Sol needs this tape at Lido Pier.',4.3)
  }
  private collect(g:Game){
    this.carry=true
    this.advance(g,'bonus')
    g.cue('cash')
    g.jobs.speak('Jules','Back office has the B-side. Get it in sync and Sol pays extra.',5.17)
  }
  private desk(g:Game){
    this.beat.start()
    g.cue('notice')
    g.jobs.talk.remaining=0
    g.notice.life=0
  }
  private finishBeat(g:Game){
    const match=this.beat
    if(!match.active)return
    match.active=false
    if(match.hits===3) {
      this.bonus=true
      g.say('B-side restored','+$'+this.bonusPay+' on delivery',3.1)
      g.cue('success')
      g.jobs.speak('Jules','That sound takes me back. Now go. Both doors are open.',4.3)
    }else{
      this.fumbled=true
      g.cue('offbeat')
      g.say('Lost the B-side','The first tape is still good.',3)
    }
    this.advance(g,'return')
  }
  skipBonus(g:Game){
    if(!this.beat.active)return
    this.beat.active=false
    this.advance(g,'return')
    g.say('One tape it is','Find your wheels.',2)
  }
  private activateChase(g:Game){
    g.jobs.shopClosed=89
    g.law.cooldown=0
    if(!g.heat)g.notifyHeat(this.fumbled?2:1)
    this.advance(g,'chase')
    g.jobs.speak('Sol','Patrol’s after the tape. Lose them before you come to the pier.',4.9)
  }
  private deliver(g:Game){
    const extra=this.bonus?this.bonusPay:0
    g.jobs.end(true,this.bonus?'Both sides delivered':'Master tape delivered',extra,this.bonus)
    g.jobs.speak('Sol',this.bonus?'Both sides? You just bought us another hour on the air.':'Signal is live. Listen out for your name.',4.65)
  }
  tick(g:Game,dt:number){
    this.timer+=dt
    if(this.beat.active){
      this.beat.tick(dt)
      if(!this.beat.life||dist(g.p,office)>office.radius)this.finishBeat(g)
      return
    }
    if(this.stage==='collect'&&dist(g.p,parcel)>80){
      g.jobs.end(false,'Jules packed up for the night.');return
    }
    if(this.carry){
      this.remaining-=dt
      if(this.remaining<=0){g.jobs.end(false,'The broadcast ended.');return}
      if(this.stage==='bonus'||this.stage==='return'){
        if(!g.interior) {
          this.advance(g,'outside')
          g.jobs.speak('Jules','Your ride’s outside. I’ll close up here.',3)
        }
      }else if(this.stage==='outside') {
        if(g.interior)this.advance(g,this.bonus||this.fumbled?'return':'bonus')
        else if(g.ride&&this.timer>.33||dist(g.p,shop.door)>25||this.timer>=17)this.activateChase(g)
      }else if(this.stage==='chase'&&!g.heat){
        this.advance(g,'drop')
        g.jobs.speak('Sol','I’m at the pier entrance, across from the hotels. Pull up and stop.')
      }else if(this.stage==='drop'&&g.heat){
        this.advance(g,'chase')
      }
    }
  }
  marker(g:Game):Marker|null {
    switch(this.stage) {
      case 'idle':
        if(g.interior)return counter
        if(dist(g.p,shop.curb)<28)return entrance
        return curb
      case 'collect':return parcel
      case 'bonus':return office
      case 'return':return g.p.x>36?back:front
      case 'outside':return {...g.lastRide,key:'car',label:'Get in a car',symbol:'↗',radius:3.38,color:'gold'}
      case 'chase':return null
      case 'drop':return DJ
    }
  }
  task(g:Game):Task {
    const title=this.title,counter=this.carry?clockText(this.remaining):undefined
    const base={title,counter,warn:this.carry&&this.remaining<30}
    switch(this.stage){
      case 'idle':return {title,objective:'Meet Jules at Sunstop.'}
      case 'collect':return {title,objective:'Take the master tape by the till.'}
      case 'bonus':return {...base,objective:'Leave the store with the tape.',aside:'Optional   ·   Sync the B-side in the office  +$'+this.bonusPay}
      case 'return':return {...base,objective:'Leave through either door.'}
      case 'outside':return {...base,objective:'Get a car for the getaway.'}
      case 'chase':return {...base,objective:g.law.searching?'Stay out of sight.':'Lose the patrol.'}
      case 'drop':return {...base,objective:'Stop beside Sol at Lido Pier.'}
    }
  }
  action(g:Game):Action|null{
    const near=(p:Marker)=>!g.ride&&dist(p,g.hero)<p.radius
    if(this.stage==='idle'&&!g.heat&&near(counter)&&g.interior){
      return {label:'Take job  ·  '+this.title+'  $640',run:()=>g.jobs.start(this)}
    }
    if(this.stage==='collect'&&this.placed&&near(parcel))return {label:'Take master tape',run:()=>this.collect(g)}
    if(this.stage==='bonus'&&near(office)){
      if(this.beat.active)return {label:'Sync',run:()=>{
        this.beat.press()
        g.cue(this.beat.good?'sync':'offbeat')
        if(this.beat.hits===3||this.beat.strikes>=3)this.finishBeat(g)
      }}
      return {label:'Sync B-side  ·  $'+this.bonusPay+' bonus',run:()=>this.desk(g)}
    }
    if(this.stage==='drop'&&dist(DJ,g.p)<(g.ride?DJ.radius:4.07)&&g.mph<=7){
      return {label:'Hand off to Sol',run:()=>this.deliver(g)}
    }
    return null
  }
  cancel(g:Game){
    this.stage='idle'
    this.beat.active=this.carry=false
  }
}
