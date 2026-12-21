import {dist,hypot,max,min} from '../../core/math'
import {pathLength} from '../../world/roads'
import {stops} from '../../world/sunline'
import {passengerSite} from '../access'
import type {Action,Activity,Task} from '../director'
import {clockText} from '../director'
import type {Game} from '../game'
import {Passenger} from '../passenger'
import {Fare} from './fare'

export class Sunline implements Activity {
  readonly id='sunline'
  readonly title='Sunline'
  readonly reward=Fare.minimum
  stage:'idle'|'boarding'|'driving'|'alighting'='idle'
  rider:Passenger|null=null
  fare:Fare|null=null
  private nextBy=0
  private chain=0
  private lastComment=0
  private lastDrop=-10
  constructor(private completed:()=>number){}
  get active(){return this.stage!=='idle'}
  get transferring(){return !!this.rider?.moving}
  get number(){return this.completed()%stops.length+1}
  get origin(){return stops[this.number-1]}
  get destination(){return stops[this.number%stops.length]}
  get start(){return this.origin.pickup}
  get waiting(){return this.active?this.destination:this.origin}
  get arriving(){return this.active&&this.stage!=='boarding'}
  connectionTime(g:Game){return max(0,this.nextBy-g.time)}
  ready(g:Game):boolean{return !g.jobs.busy||g.jobs.current===this}
  marker(){return this.arriving?this.destination.drop:this.start}
  private site(g:Game){
    const c=g.ride
    if(!c||hypot(c.vx,c.vz)>1.36||dist(c,this.marker())>=this.marker().radius)return null
    return passengerSite(g,c,this.waiting.curb)
  }
  action(g:Game):Action|null{
    if(this.transferring||g.time-this.lastDrop<1.4)return null
    const target=this.marker()
    if(dist(g.p,target)>=target.radius)return null
    const c=g.ride
    if(!c)return {label:'Sunline · Bring a car',run:()=>g.say(this.title,'Pull up in a car to take the fare.')}
    if(hypot(c.vx,c.vz)>1.36)return {label:this.active?'Stop for drop-off':'Stop for Sunline',run:()=>g.say('Slow down','Stop beside the blue S.',1.8)}
    const name=this.origin.name
    const connection=this.connectionTime(g)>0?'  +$'+25*this.chain:''
    return {label:this.active?'Drop off '+name:'Pick up '+name+'  ·  '+this.destination.place+connection,run:()=>{
      const site=this.site(g)
      if(!site){g.say('Passenger door blocked','Move closer to the blue S and leave room on the right.',2.8);return}
      if(!this.active){g.jobs.start(this);return}
      this.stage='alighting'
      this.rider!.leave(site)
    }}
  }
  begin(g:Game){
    const c=g.ride,site=this.site(g)
    if(!c||!site){g.jobs.end(false,'Leave room by the passenger door.');return}
    const d=pathLength(g.city.roads.path(this.start,this.destination.drop))
    const streak=this.connectionTime(g)>0?this.chain:0
    this.fare=new Fare(this.origin.preference,d,streak,this.number===stops.length)
    this.rider=new Passenger(c,this.origin.seed,site)
    this.stage='boarding'
    this.nextBy=this.chain=0
    this.lastComment=g.time
    g.horn=false
    g.notice.life=g.jobs.talk.remaining=0
    g.jobs.guide(null,true)
    g.cue('notice')
  }
  tick(g:Game,dt:number){
    const rider=this.rider!,fare=this.fare!
    if(rider.car!==g.ride||g.submerged>0){g.jobs.end(false,'The ride ended early.');return}
    if(g.heat){g.jobs.end(false,'Your passenger cancelled during the pursuit.');return}
    rider.tick(g,dt)
    if(rider.moving)return
    if(this.stage==='boarding'){
      this.stage='driving'
      const drop=this.destination.drop
      g.jobs.guide({...drop,name:drop.label,job:true},true)
      g.jobs.speak(this.origin.name,this.origin.line,4.7)
      this.lastComment=g.time
      return
    }
    if(this.stage==='alighting'){
      const name=this.origin.name
      const rating=fare.stars,tip=fare.tip
      this.lastDrop=g.time
      const receipt=rating+' stars  ·  $'+tip+' tip'+(fare.circuit?'  ·  $500 circuit':fare.connection?'  ·  $'+fare.connection+' streak':'')
      g.jobs.end(true,receipt,fare.total-this.reward,rating===5)
      this.nextBy=g.time+45
      this.chain=min(4,fare.streak+1)
      g.jobs.speak(name,rating===5?'Perfect. Five stars from me.':rating>=3?'Right here is good. Thanks.':'I think I’ll walk back.',3.2)
      return
    }
    fare.tick(rider.car,dt)
    if(fare.elapsed>=fare.limit){g.jobs.end(false,'Your passenger ran out of time.');return}
    if(fare.complaint&&g.time-this.lastComment>4.75){
      g.jobs.speak(this.origin.name,fare.complaint,3.31)
      this.lastComment=g.time
    }
  }
  task(g:Game):Task{
    const fare=this.fare!
    const stop=dist(g.p,this.destination.drop)<this.destination.drop.radius
    const objective=this.stage==='boarding'?'Picking up '+this.origin.name:this.stage==='alighting'?'Dropping off '+this.origin.name:
      stop?'Stop and let '+this.origin.name+' out.':'Take '+this.origin.name+' to '+this.destination.place+'.'
    return {title:this.title+'  ·  '+fare.request.label,objective,counter:clockText(fare.remaining),warn:fare.late||fare.remaining<8}
  }
  cancel(g:Game){
    this.rider?.release(g)
    this.rider=null
    this.fare=null
    this.stage='idle'
    this.nextBy=this.chain=0
  }
}
