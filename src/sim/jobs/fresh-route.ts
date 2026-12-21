import {dist,max,min} from '../../core/math'
import {crate,manifest} from '../../world/fresh-route'
import type {Ticket} from '../../world/fresh-route'
import {clockText} from '../director'
import type {Action,Activity,Task} from '../director'
import type {Game} from '../game'
import type {Vehicle} from '../vehicle'
import {onFoot} from '../action/combat'

export const parkRange=24,freshGoal=90
export class FreshRoute implements Activity {
  readonly id='fresh-route'
  readonly title='Fresh Route'
  readonly reward=260
  readonly timeBonus=90
  readonly freshBonus=50
  readonly limit=175
  readonly goldTime=90
  readonly start=crate
  remaining:Ticket[]=[]
  next:Ticket|null=null
  receipt:{order:Ticket;at:number}|null=null
  freshness=100
  car:Vehicle|null=null
  private condition=100
  private down=false
  get active(){return this.next!==null}
  get maxPay(){return this.reward+this.timeBonus+this.freshBonus}
  ready(g:Game):boolean{return !g.jobs.busy||g.jobs.current===this}
  marker(){return this.next??this.start}
  select(g:Game,order:Ticket){
    if(!this.remaining.includes(order))return
    this.next=order
    g.jobs.guide({...order,name:order.label,job:true},true)
  }
  private suggest(g:Game){
    const closest=this.remaining.reduce((a,b)=>dist(g.p,a)<=dist(g.p,b)?a:b)
    this.select(g,closest)
  }
  begin(g:Game){
    if(!onFoot(g)||dist(g.hero,crate)>crate.radius){
      g.jobs.end(false,'Collect the boxes on foot at The Crate.')
      return
    }
    this.receipt=null
    this.remaining=manifest(g.jobs.records[this.id]?.runs??0)
    this.freshness=100
    this.down=false
    this.suggest(g)
    g.notice.life=0
    g.cue('notice')
    g.jobs.speak('Kit','Three boxes for three neighbours. Take a car and pick any stop on the map.',5.8)
  }
  private close(g:Game){
    return this.remaining.find(p=>dist(g.p,p)<p.radius)
  }
  private parked(order:Ticket){
    return this.car&&dist(this.car,order)<=parkRange
  }
  action(g:Game):Action|null{
    if(!this.active){
      if(dist(g.p,crate)>=crate.radius||!onFoot(g)||g.hero.x>245.22)return null
      return {label:'Fresh Route  ·  Three stops  ·  $'+this.reward+'+',run:()=>g.jobs.start(this)}
    }
    if(!onFoot(g))return null
    const order=this.close(g)
    if(!order)return null
    if(!this.parked(order))return {label:'Bring your car closer',run:()=>g.say('Boxes in the car','Park within '+parkRange+' m of '+order.customer+'.',2.2)}
    return {label:'Hand box to '+order.customer,run:()=>this.deliver(g,order)}
  }
  private deliver(g:Game,order:Ticket){
    if(!this.remaining.includes(order)||!onFoot(g)||this.close(g)!==order||!this.parked(order))return
    this.remaining.splice(this.remaining.indexOf(order),1)
    if(this.remaining.length){
      this.receipt={order,at:g.time}
      const count=3-this.remaining.length
      this.suggest(g)
      g.cue('gate')
      g.say('Delivered to '+order.customer,count+' of 3  ·  '+this.remaining.length+' left',2.1)
      g.jobs.speak(order.customer,order.line,2.65)
      return
    }
    const fast=g.jobs.elapsed<=this.goldTime,clean=this.freshness>=freshGoal,gold=fast&&clean
    const time=fast?this.timeBonus:0,fruit=clean?this.freshBonus:0
    g.jobs.end(true,(gold?'Gold  ·  ':'')+'$'+this.reward+' base  ·  $'+time+' time  ·  $'+fruit+' fresh',time+fruit,gold)
    this.receipt={order,at:g.time}
    g.jobs.speak('Kit',gold?'Three clean drops before the rush. I’ll keep a spot for you.':'That’s all three. Come back for the next orders.',4.2)
  }
  tick(g:Game){
    if(this.receipt&&g.time-this.receipt.at>=4.25)this.receipt=null
    if(g.heat){g.jobs.end(false,'Kit recalled the order during the pursuit.');return}
    if(g.jobs.elapsed>=this.limit){g.jobs.end(false,'Delivery window closed. Return to The Crate.');return}
    if(g.ride&&this.car!==g.ride){
      this.car=g.ride
      this.condition=this.car.health
    }
    if(this.car){
      if(this.car.wreckedAt!==undefined||this.car.ignition!==undefined||g.submerged>0){
        g.jobs.end(false,'The boxes were lost with the car.')
        return
      }
      // Score new damage only. An older car can still make a perfect run.
      this.freshness-=max(0,this.condition-this.car.health)*3
      this.condition=this.car.health
    }
    const fallen=g.falls.has(g.hero)
    if(fallen&&!this.down)this.freshness-=14
    this.down=fallen
    if(this.freshness<=0)g.jobs.end(false,'The fruit is bruised. Pick up a new batch.')
  }
  task(g:Game):Task{
    const target=this.next!,left=this.limit-g.jobs.elapsed
    const nearby=this.remaining.find(p=>dist(g.p,p)<parkRange)
    const order=nearby??target
    const objective=g.driving?nearby?'Park, then walk to '+order.customer+'.':'Try '+target.customer+' or any numbered stop.':
      this.close(g)&&this.parked(order)?'Hand over the box to '+order.customer+'.':
      nearby&&this.parked(order)?'Walk to '+order.customer+'.':!this.car?'Get in a car to load the boxes.':
      nearby?'Park within '+parkRange+' m of '+order.customer+'.':'Return to the car for the next stop.'
    const gold=this.goldTime-g.jobs.elapsed
    const status=gold>0&&this.freshness>=freshGoal?'Gold ≥'+freshGoal+'%  ·  '+clockText(gold):'Base $'+this.reward
    return {title:this.title+'  ·  '+(3-this.remaining.length)+'/3',counter:clockText(left),
      objective,aside:min(100,Math.floor(this.freshness))+'% fresh  ·  '+status,warn:left<=20}
  }
  cancel(){
    this.next=null
    this.receipt=null
    this.car=null
    this.remaining=[]
    this.down=false
  }
}
