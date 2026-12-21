import {needsService,repairCost} from './garage'
import {repair} from './damage'
import {abs, dist, max, min, round} from '../core/math'
import type {Point} from '../core/math'
import type {Game,Input,Waypoint} from './game'
import {vendors,wheel} from '../world/pier'
import {shop} from '../world/sunstop'
import {TwinBridges} from './jobs/twin-bridges'
import {NightShift} from './jobs/night-shift'
import {Cloudbreak} from './jobs/cloudbreak'
import {HighTide} from './jobs/high-tide'
import {Sunline} from './jobs/sunline'
import {CutThrough} from './jobs/cut-through'
import {FoamRun} from './jobs/foam-run'
import {FreshRoute} from './jobs/fresh-route'

export type Color='gold'|'mint'|'coral'|'blue'
export interface Marker extends Point {key:string;label:string;symbol:string;color:Color;radius:number;y?:number}
export interface Task {
  title:string
  objective:string
  aside?:string
  counter?:string
  warn?:boolean
}
export interface Activity {
  readonly id:string
  readonly title:string
  readonly reward:number
  readonly start:Marker
  ready(g:Game):boolean
  begin(g:Game):void
  tick(g:Game,dt:number):void
  action(g:Game):Action|null
  task(g:Game):Task
  marker(g:Game):Marker|null
  cancel(g:Game):void
}
export interface Dialogue {who:string;line:string;remaining:number}
export interface Action {label:string;run:()=>void;hold?:boolean}
export interface JobRecord {runs:number;best:number;earnings:number;gold:boolean}

export function clockText(seconds:number,precise=false){
  const t=Math.max(0,Math.ceil(seconds*(precise?10:1))/(precise?10:1))
  const whole=Math.floor(t)
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')+(precise?'.'+round((t-whole)*10):'')
}

export class Director {
  readonly night=new NightShift()
  readonly race=new TwinBridges()
  readonly sunline=new Sunline(()=>this.records.sunline?.runs??0)
  readonly tide=new HighTide()
  readonly cloud=new Cloudbreak()
  readonly fresh=new FreshRoute()
  readonly cut=new CutThrough()
  readonly foam=new FoamRun()
  readonly activities:Activity[]=[this.night,this.race,this.sunline,this.tide,this.cloud,this.fresh,this.cut,this.foam]
  current:Activity|null=null
  records:Record<string,JobRecord>={}
  task:Task|null=null
  action:Action|null=null
  marker:Marker|null=null
  talk:Dialogue={who:'',line:'',remaining:0}
  elapsed=0
  private arrests=0
  private interaction=0
  releaseAction(){this.interaction=.36;this.action=null}
  private previousGuide:Waypoint|null=null
  private tracking:string|null=null
  private retry:Activity|null=null
  private retryLife=0
  private shopCooldown=0
  shopClosed=0
  caffeine=0
  constructor(private g:Game){}
  get tracked(){return this.tracking}
  get busy(){return !!this.current}
  get racing(){return this.race.active||this.tide.active||this.cloud.active||this.cut.active||this.foam.active}
  get locked(){return this.night.beat.active||this.race.stage==='grid'||this.tide.stage==='grid'||this.cloud.stage==='grid'||this.cut.stage==='grid'||this.foam.stage==='grid'}
  get hasTape(){return this.current===this.night&&this.night.carry}
  get canRetry(){return !!this.retry&&this.retryLife>0&&!this.current}
  get displayed(){
    const g=this.g
    return this.activities.filter(a=>a.ready(g))
  }
  get totalJobs(){return Object.values(this.records).reduce((sum,e)=>sum+e.runs,0)}
  speak(who:string,line:string,life=4.25){
    this.talk={who,line,remaining:life}
  }
  /** Once a player changes the GPS manually, leave their route alone until a stage changes. */
  guide(target:Waypoint|null,force=false){
    if(!force&&this.previousGuide===target)return
    this.previousGuide=target
    this.g.waypoint(target)
  }
  track(job:Activity|null){
    if(this.busy)return
    this.tracking=job?.id??null
    this.marker=job?.start??null
    this.guide(job?{...job.start,name:job.start.label,job:true}:null,true)
  }
  customRoute(waypoint:Waypoint|null){
    this.tracking=null
    this.g.waypoint(waypoint)
  }
  start(job:Activity){
    const g=this.g
    if(g.heat){g.say('Lose the patrol','Come back when the coast is clear.');return}
    if(this.busy||g.gallery.active||g.bikes.active||g.surf.active&&job!==this.foam||g.flight.active&&job!==this.cloud||!job.ready(g))return
    this.current=job
    this.tracking=null
    this.retry=null
    this.arrests=g.law.arrests
    this.elapsed=0
    this.previousGuide=null
    job.begin(g)
  }
  end(success:boolean,message:string,bonus=0,gold=false) {
    const g=this.g,job=this.current
    if(!job)return
    job.cancel(g)
    this.current=null
    this.task=null
    this.action=null
    this.marker=null
    this.talk.remaining=0
    this.interaction=.38
    this.guide(null,true)
    if(success){
      const pay=job.reward+bonus
      const r=this.records[job.id]??{runs:0,best:Infinity,earnings:0,gold:false}
      r.runs+=1;r.earnings+=pay;r.best=min(r.best,this.elapsed);r.gold||=gold
      this.records[job.id]=r
      g.funds+=pay
      g.say('Job complete','+$'+pay+'   ·   '+message,5)
      g.cue('success')
    } else {
      if(job===this.night)this.shopClosed=0
      this.retry=job
      this.retryLife=20
      g.say('Job lost',message,4.1)
      g.cue('offbeat')
    }
  }
  private shopAction():Action|null{
    const g=this.g,p=g.p
    if(this.shopCooldown>0)return null
    if(!g.ride&&p.x<-96&&p.x>-135){
      if(dist(p,vendors[0])<4.26)return this.purchase('Lemon ice · restore health',5,()=>{g.hero.health=100},vendors[0].label)
      if(dist(p,vendors[2])<4.26)return this.purchase('Jet fuel coffee · fast sprint',7,()=>{this.caffeine=125},vendors[2].label)
    }
    if(this.shopClosed>0)return null
    if(g.ride&&dist(p,shop.pump)<6.23&&abs(g.ride.speed)<1.4&&needsService(g.ride)){
      const price=repairCost(g.ride)
      return this.purchase('Repair '+g.ride.model.name,price,()=>repair(g.ride!))
    }
    if(!g.interior)return null
    if(dist(p,shop.coffee)<2.12)return this.purchase('Espresso · fast sprint',6,()=>{this.caffeine=95})
    if(dist(p,shop.cooler)<2.55||p.x>33.19&&p.x<35.24&&p.z>=-3.6&&p.z<10.21){
      return this.purchase('Cold soda · restore health',8,()=>{g.hero.health=100})
    }
    return null
  }
  private purchase(what:string,price:number,apply:()=>void,location='Sunstop'):Action {
    return {label:what+'  $'+price,run:()=>{
      const g=this.g
      if(g.funds<price){g.say('Short on cash','You need $'+price);return}
      g.funds-=price
      apply()
      this.shopCooldown=3
      g.cue('cash')
      g.say(what,'−$'+price+'   ·   '+location,2)
    }}
  }
  private prompt(g:Game):Action|null {
    if(g.access||g.garage.active||g.traversal.active||g.gallery.active||g.bikes.active)return null
    if(g.surf.active)return this.foam.action(g)
    if(g.flight.active)return this.cloud.action(g)
    if(g.gallery.canOffer(g))return {label:'Prism Tide  ·  Free play',run:()=>g.gallery.begin(g)}
    const garage=g.garage.prompt()
    if(garage)return garage
    if(g.wheel.active)return {label:'End Ferris wheel ride',run:()=>g.wheel.exit(g)}
    if(g.wheel.canOffer(g))return {label:'Ride Windward Star  ·  $'+wheel.price,run:()=>g.wheel.board(g)}
    if(this.current===this.sunline)return this.sunline.action(g)
    if(this.current===this.tide||this.current===this.cut)return null
    if(this.current)return this.current.action(g)??this.shopAction()
    for(const a of this.activities){
      if(a.ready(g)&&!g.heat&&dist(g.p,a.start)<a.start.radius){
        const action=a.action(g)
        if(action)return action
      }
    }
    const rematch=this.tide.rematch(g)??this.cut.rematch(g)
    if(rematch)return rematch
    const shop=g.hotel.offer(g)??g.pomelo.offer(g)??this.shopAction()
    if(shop)return shop
    if(this.canRetry)return {label:'Route to '+this.retry!.title,run:()=>{
      this.track(this.retry);this.retry=null
    }}
    return null
  }
  update(i:Input,dt:number){
    const g=this.g
    this.talk.remaining=max(0,this.talk.remaining-dt)
    this.interaction=max(0,this.interaction-dt)
    this.caffeine=max(0,this.caffeine-dt)
    this.shopClosed=max(0,this.shopClosed-dt)
    this.shopCooldown=max(0,this.shopCooldown-dt)
    this.retryLife=max(0,this.retryLife-dt)
    if(this.current){
      this.elapsed+=dt
      if(this.arrests!==g.law.arrests)this.end(false,'The patrol caught you.')
      else this.current.tick(g,dt)
    }else if(this.tracking){
      const a=this.activities.find(a=>a.id===this.tracking)
      if(a&&a.ready(g)){
        const next=a.marker(g)
        if(next&&next.key!==g.goal?.key)this.guide({...next,name:next.label,job:true},true)
      }
    }
    this.action=this.prompt(g)
    if(i.action&&this.action&&this.interaction<=0){
      this.action.run()
      this.action=this.prompt(g)
      this.interaction=.154
    }
    if(i.cancel&&this.night.beat.active)this.night.skipBonus(g)
    const selected=this.current??this.activities.find(a=>a.id===this.tracking)
    this.marker=selected?.marker(g)??null
    this.task=g.wheel.active?{title:'Windward Star',counter:clockText(g.wheel.remaining),objective:'Look around from the pier.'}:this.current?.task(g)??null
  }
}
