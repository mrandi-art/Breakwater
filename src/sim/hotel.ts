import {abs,bearing,clamp,dampAngle,dist,distSq,floor,PI} from '../core/math'
import {bed,desk,inLobby,inSuite,lift,listening,lobbyClock,lobbyY,onRoof,roofY,stage,stationMark,suiteDoor,suiteY} from '../world/orla'
import {SkylineSet} from './skyline-set'
import {onFoot} from './action/combat'
import type {Game,Input} from './game'
import type {Action} from './director'

export function clockFace(hour:number){
  const minutes=floor(hour*60)%1440
  return String(floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
}

export const roomPrice=1200
export const roomCost='$'+roomPrice.toLocaleString('en-US')
export const wakeHours=[6,12,18,23] as const
export type HotelPage='key'|'lift'|'rest'|'music'|'set'|'score'
export type Floor='lobby'|'suite'|'roof'
type Ride={to:Floor,time:number,moved:boolean}
export const tripTime=1.08

function atDesk(g:Game){
  const p=g.hero
  return abs(p.z-desk.z)<3.48&&p.x<desk.x&&p.x>desk.x-2.2
}
function atBed(g:Game){
  const p=g.hero
  return abs(p.x-bed.x)<bed.w*.5+1.62&&abs(p.z-bed.z)<bed.d*.5+1.65
}

export class Hotel {
  greeted=-10
  chimed=-10
  owned=false
  page:HotelPage|null=null
  ride:Ride|null=null
  station=-1
  arrival=0
  best=0
  round:SkylineSet|null=null
  result:SkylineSet|null=null
  terrace(g:Game){return !g.driving&&onRoof(g.hero)}
  upstairs(g:Game){return !g.driving&&(inSuite(g.hero)||onRoof(g.hero))}
  getName(g:Game){
    if(g.driving)return null
    if(onRoof(g.hero))return 'Alta  ·  Hotel Orla rooftop'
    if(inSuite(g.hero))return 'Hotel Orla  ·  Suite 1801'
    return inLobby(g.hero)?'Hotel Orla  ·  Lobby':null
  }
  restore(owned=false,best=0){
    this.best=best
    this.owned=owned
    this.cancel()
    this.station=-1
  }
  cancel(){
    this.page=null
    this.ride=null
    this.round=this.result=null
  }
  private ready(g:Game){
    return !g.heat&&!g.jobs.busy&&!g.combat.defeated&&!g.gallery.active&&onFoot(g)
  }
  private near(g:Game,page:HotelPage){
    if(!this.ready(g))return false
    switch(page){
      case 'key':return inLobby(g.hero)&&!this.upstairs(g)&&atDesk(g)
      case 'lift':return !!this.getName(g)&&distSq(g.hero,lift)<2.31**2
      case 'rest':return this.owned&&inSuite(g.hero)&&atBed(g)
      case 'set':case 'score':return onRoof(g.hero)&&g.hero.y<roofY+.11&&distSq(g.hero,stage)<3.06**2&&g.hero.x>stage.x+.975
      case 'music':return this.owned&&inSuite(g.hero)&&distSq(g.hero,listening)<2.91**2
    }
  }
  private open(g:Game,page:HotelPage){
    if(this.page||this.ride||!this.near(g,page))return
    this.page=page
    g.hero.speed=0
    g.cue('sync')
  }
  // The UI never owns a transaction. The simulation must still be at the
  // right fixture and the same choice must still be live when confirming.
  choose(g:Game,page:HotelPage,id:string){
    if(this.page!==page)return
    this.page=null
    g.jobs.releaseAction()
    if(id==='cancel'||!this.near(g,page))return
    if(page==='key'&&id==='buy'&&!this.owned){
      if(g.funds<roomPrice){this.short(g);return}
      this.owned=true
      g.funds-=roomPrice
      g.cue('cash')
      g.say('Key 1801','−'+roomCost+'  ·  Suite unlocked',2.55)
      g.jobs.speak('Mar','The suite is yours. Take the lift on the right to floor 18.')
    }else if(page==='lift'){
      const here=onRoof(g.hero)?'roof':inSuite(g.hero)?'suite':'lobby'
      if((id!=='lobby'&&id!=='suite'&&id!=='roof')||id===here||id==='suite'&&!this.owned)return
      g.jobs.talk.remaining=g.notice.life=0
      this.ride={to:id,time:0,moved:false}
      g.cue('latch')
    }else if((page==='set'||page==='score')&&(id==='practice'||id==='play')){
      this.round=new SkylineSet(id==='practice')
      this.result=null
      g.jobs.talk.remaining=g.notice.life=0
    }else if(page==='rest'){
      const hour=wakeHours.find(h=>id==='at-'+h)
      if(hour===undefined)return
      const added=Math.ceil(100-g.hero.health)
      g.clock=hour
      g.hero.health=100
      g.cue('clean')
      g.say('Rested until '+clockFace(hour),added?'+'+added+' health':'Full health',2.55)
    }else if(page==='music'){
      const track=['off','record-0','record-1','record-2'].indexOf(id)
      if(track<0)return
      this.station=track-1
      g.cue('latch')
    }
  }
  private short(g:Game){
    g.jobs.speak('Mar','Suite 1801 costs '+roomCost+'. You need $'+(roomPrice-g.funds)+' more. The Sun Dial is free.',5.2)
  }
  // Walk the last couple of metres during the count-in. Use ordinary
  // locomotion and wall collisions, so exiting early leaves both feet
  // on the floor at the exact position reached.
  takePosition(g:Game,i:Input,dt:number){
    const d=dist(g.hero,stationMark)
    if(d>.007){
      i.camera=bearing(g.hero,stationMark)
      i.gas=clamp(d*1.77,0,.87)
    }else g.hero.h=dampAngle(g.hero.h,-PI/2,16,dt)
    return i
  }
  control(g:Game,i:Input,dt:number){
    if(this.round){
      const round=this.round
      if(i.cancel||i.recover||!this.near(g,'set')){
        this.cancel()
        g.jobs.releaseAction()
        return !i.recover
      }
      if(round.advance(g,i,dt)){
        this.round=null
        this.result=round
        if(!round.practice&&round.points>this.best){
          this.best=round.points
          round.best=true
          g.cue('success')
        }else g.cue('sync')
        this.page='score'
      }
      return !!this.page||round.paused
    }
    const trip=this.ride
    if(!this.page&&!trip)return false
    if(i.recover||!this.ready(g)||this.page&&!this.near(g,this.page)){
      this.cancel()
      return false
    }
    if(!trip){
      if(i.cancel)this.cancel()
      return true
    }
    if(!trip.moved&&!this.near(g,'lift')){this.cancel();return false}
    trip.time+=dt
    if(!trip.moved&&trip.time>=tripTime*.5){
      if(trip.to==='suite'&&!this.owned){this.cancel();return false}
      Object.assign(g.hero,suiteDoor,{y:trip.to==='roof'?roofY:trip.to==='suite'?suiteY:lobbyY,h:trip.to==='roof'?-PI*.25:-PI*.463,speed:0,vy:0,grounded:true})
      g.gait.reset();g.traversal.reset();g.nearby=null
      g.navigationUpdate=0
      this.arrival++
      trip.moved=true
      g.cue('doorbell')
    }
    if(trip.time>=tripTime){
      this.ride=null
      g.jobs.releaseAction()
      g.jobs.speak('Hotel Orla',trip.to==='roof'?'Alta  ·  Follow the music note to play Skyline Set under the arch.':trip.to==='suite'?'Suite 1801  ·  Rest by the bed or choose a record at the stereo.':'Lobby  ·  Exit under the Luma Street sign.')
    }
    return true
  }
  offer(g:Game):Action|null{
    const p=g.hero
    if(this.page||this.ride||this.round||!this.getName(g)||!this.ready(g))return null
    if(distSq(p,lift)<2.31**2)return {label:onRoof(p)?'Call the lift':'Call the lift  ·  Free rooftop',run:()=>this.open(g,'lift')}
    if(onRoof(p)){
      if(this.near(g,'set'))return {label:'Skyline Set  ·  Free play',run:()=>this.open(g,'set')}
      return null
    }
    const upstairs=inSuite(p)
    if(upstairs){
      if(atBed(g))return {label:'Rest until…  ·  Restore health',run:()=>this.open(g,'rest')}
      if(distSq(p,listening)<2.91**2)return {label:'Choose a record',run:()=>this.open(g,'music')}
    }
    if(upstairs)return null
    if(atDesk(g)){
      return {label:'Talk to Mar  ·  '+(this.owned?'Reception':'Suite '+roomCost),run:()=>{
        this.greeted=g.time
        if(this.owned)g.jobs.speak('Mar','Welcome back. The lift on your right goes to Suite 1801.')
        else if(g.funds<roomPrice)this.short(g)
        else {
          g.jobs.speak('Mar','Welcome to the Orla. One key, as many nights as you like.')
          this.open(g,'key')
        }
      }}
    }
    if(distSq(p,lobbyClock)<3.17**2)return {label:'Ring the Sun Dial  ·  '+clockFace(g.clock),run:()=>{
      if(g.time-this.chimed<2)return
      this.chimed=g.time
      g.cue(g.clock>=6&&g.clock<18?'dayChime':'nightChime')
      g.jobs.speak('Sun Dial',clockFace(g.clock)+'  ·  A gift to Luma Street from the bell makers of Port Flores.',3.4)
    }}
    return null
  }
}
