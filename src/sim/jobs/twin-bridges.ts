import {abs,angle,bearing,dist,distSq,max,PI,sq} from '../../core/math'
import {twinBridges} from '../../world/course'
import type {Game} from '../game'
import type {Activity,Marker,Task,Action} from '../director'
import {clockText} from '../director'
import {resetCar} from '../vehicle'
import {Runner,Rival} from '../racer'

export const place=['','1st','2nd','3rd','4th']
const names=['Paz','Orbit','Kit']
const bonuses=[0,720,400,170,0]
const colors=[0xe9b331,0x128f9b,0x3646ac]
const flag:Marker={x:53,z:39.4,label:'Twin Bridges',symbol:'R',key:'twin-grid',color:'mint',radius:12.4}
const limit=270

export class TwinBridges implements Activity {
  readonly id='twin-bridges'
  readonly title='Twin Bridges'
  readonly reward=180
  readonly maxPay=this.reward+bonuses[1]
  readonly start=flag
  readonly course=twinBridges
  stage:'idle'|'grid'|'running'='idle'
  player:Runner|null=null
  rivals:Rival[]=[]
  position=4
  countdown=0
  elapsed=0
  flash=0
  finishUntil=0
  best=0
  pro=false
  penalty=0
  nextGate=0
  get active(){return this.stage!=='idle'}
  get gate(){return this.course.gates[this.nextGate]}
  get remaining(){return limit-this.elapsed}
  get racers(){return this.player?[this.player,...this.rivals]:[]}
  get corner(){
    if(!this.player)return null
    const last=this.course.gates[this.player.next-1]
    if(last?.turn&&distSq(this.player.car,last)<sq(16)&&abs(angle(this.player.car.h-last.exit))>.4)return last
    return this.course.corner(this.player.s+.05)
  }
  get missed(){
    if(!this.player||!this.gate)return false
    const c=this.player.car,p=this.gate
    return dist(c,p)>17&&abs(angle(bearing(c,p)-c.h))>PI*.685
  }
  ready(_g:Game){return true}
  action(g:Game):Action|null{
    if(this.active||g.time<this.finishUntil-3)return null
    if(!g.ride)return {label:'Twin Bridges · Bring a car',run:()=>g.say('Twin Bridges','Stop in the starting area with any car.')}
    if(abs(g.ride.speed)>5)return {label:'Slow down to race',run:()=>g.say('Twin Bridges','Come to a stop at the flags.')}
    return {label:'Race Twin Bridges  ·  Up to $'+this.maxPay,run:()=>g.jobs.start(this)}
  }
  begin(g:Game){
    const car=g.ride
    if(!car){g.jobs.end(false,'Bring a car to the grid.');return}
    let grid=0
    for(const at of [0,-8,8,-16,16,-23,24]){
      const box=this.course.line(at-4)
      if(!g.autos.some(v=>v!==car&&abs(v.x-box.x)<9.54&&abs(v.z-box.z)<4.44)){grid=at;break}
    }
    this.pro=!!g.jobs.records[this.id]?.gold
    const racers=[
      ['coupe',0,-1.94,29.8,1.12,.391],
      ['cabrio',-1,1.94,26.35,-1.31,.164],
      ['sedan',-8,-1.94,23.1,1.61,.523],
    ] as const
    const p=this.course.line(grid-9,1.94)
    // If all alternative grids are full, temporarily clear only ambient cars
    // touching a starting slot. The home car and owned vehicles are retained.
    for(const v of [...g.autos]){
      if(v!==car&&!v.owner&&(v.role==='traffic'||v.role==='loose')&&abs(v.x-p.x-4)<9.51&&abs(v.z-37)<4.5)g.traffic.remove(v)
    }
    resetCar(car,p)
    this.player=new Runner(this.course,car,'You')
    this.rivals=racers.map(([kind,along,across,speed,preference,delay],index)=>{
      const c=g.traffic.create(this.course.line(grid+along,across),kind,'rival',colors[index])
      const rival=new Rival(this.course,c,names[index],speed+(this.pro?6.8:0),preference,delay)
      rival.lane=rival.targetLane=across
      return rival
    })
    this.position=4
    this.best=g.jobs.records[this.id]?.best??0
    this.stage='grid'
    this.countdown=3.56
    this.flash=this.elapsed=this.penalty=this.nextGate=0
    this.guide(g)
    g.notice.life=g.jobs.talk.remaining=0
  }
  private guide(g:Game){
    const m=this.marker(g)
    if(m)g.jobs.guide({...m,name:m.label,job:true},true)
  }
  reset(g:Game){
    if(!this.player||this.stage!=='running')return
    if(this.player.reset(g)){
      g.shake=g.submerged=0
      this.penalty+=2.5
      this.guide(g)
      g.say('Back on course','+2.5 seconds',1.7)
    }else g.say('Road blocked','Wait for an opening.',1.5)
  }
  private rank(){
    const p=this.player!
    this.position=1+this.rivals.filter(r=>r.finished||r.next>p.next||r.next===p.next&&r.s>p.s+.03).length
  }
  tick(g:Game,dt:number){
    if(!this.player||g.ride!==this.player.car){g.jobs.end(false,'You left the car.');return}
    if(this.stage==='grid'){
      const now=Math.ceil(this.countdown)
      this.countdown=max(0,this.countdown-dt)
      if(!this.countdown){
        g.jobs.elapsed=0
        this.stage='running'
        g.cue('go')
      }else if(Math.ceil(this.countdown)!==now)g.cue('count')
      return
    }
    this.flash=max(0,this.flash-dt)
    this.elapsed=g.jobs.elapsed+this.penalty
    if(this.elapsed>limit){g.jobs.end(false,'Time ran out.');return}
    for(const rival of this.rivals)rival.step(g,g.jobs.elapsed,dt)
    const hit=this.player.advance(g.jobs.elapsed)
    this.rank()
    if(hit){
      this.nextGate=this.player.next
      this.flash=.48
      if(this.player.finished){
        const p=this.position,time=this.elapsed,earnings=this.reward+bonuses[p]
        const pb=this.best&&time<this.best
        this.finishUntil=g.time+8
        g.jobs.elapsed=time
        const unlocked=g.fleet.locked(g,'coupe')
        g.jobs.end(true,this.title,bonuses[p],p===1)
        if(unlocked)g.jobs.speak('Marlin Motor Works','You qualified for the Vela GT. Come see it on Tamarind Road.',5.4)
        const line=p===1&&!this.pro?'Pro grid unlocked':pb?'Personal best':'Twin Bridges'
        g.say(place[p]+' place  ·  '+clockText(time,true),line+'   ·   +$'+earnings,5)
        return
      }
      this.guide(g)
      g.cue('gate')
    }
  }
  task(_g:Game):Task{
    const warning=this.remaining<30
    return {title:this.title,objective:'Pass each gate in order.',counter:clockText(this.elapsed,true),warn:warning}
  }
  marker(_g:Game):Marker|null {
    if(!this.active)return this.start
    const p=this.gate
    if(!p)return null
    return {x:p.x,z:p.z,key:'gate-'+p.index,label:p.finish?'Finish':p.turn>0?'Turn right':p.turn<0?'Turn left':'Straight ahead',symbol:p.finish?'★':p.turn>0?'↱':p.turn<0?'↰':'↑',color:'mint',radius:11.5,y:3.76}
  }
  cancel(g:Game){
    for(const r of this.rivals){
      if(!r.finished)g.traffic.retire(r.car)
    }
    this.stage='idle'
    this.player=null
    this.rivals=[]
    this.countdown=0
  }
}
