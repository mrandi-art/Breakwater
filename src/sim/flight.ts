import {abs,angle,approach,bearing,clamp,cos,damp,dampAngle,dist,distSq,hypot,max,min,mix,mixAngle,round,sin,smooth,sq,TAU,translate} from '../core/math'
import type {Point,Pos,Pose} from '../core/math'
import {airfields,airframe,closestPad,helipad} from '../world/airfields'
import type {LandingPad} from '../world/airfields'
import {openWater} from '../world/roads'
import {Airspace,ceiling,crossingHeight} from './airspace'
import {carDisc,carHit,discOffset,localSpeed} from './vehicle'
import type {RoadBody} from './vehicle'
import type {Game,Input,Waypoint} from './game'

export type PilotMode='manual'|'climb'|'cruise'|'settle'|'here'
interface Boarding {
  start:Pose
  side:number
  elapsed:number
  leave:boolean
  walk:number
  step:Point
}
const boardTime=1.03
const sideDoor=(f:Pose,s:number)=>translate(f,f.h,.844,s*1.723)
const noHeading=1e-3

export class Flight {
  readonly space=new Airspace()
  x=airfields[0].x
  z=airfields[0].z
  h=airfields[0].h
  y=airfields[0].y
  vx=0;vz=0;vy=0
  bank=0;pitch=0;yawRate=0
  rpm=0
  rotor=.38
  fan=.29
  active=false
  pilotSide=1
  landed=true
  boarding:Boarding|null=null
  mode:PilotMode='manual'
  destination:LandingPad|null=null
  next:LandingPad|null=null
  near=false
  private lastBump=-10
  private startHeight=this.y
  private coast=0
  private touchdown={x:0,z:0}
  constructor(){this.clear()}
  get speed(){return hypot(this.vx,this.vz)}
  get mph(){return round(this.speed*2.23694)}
  get auto(){return this.mode!=='manual'}
  get seat(){
    const b=this.boarding
    if(!b)return this.active?1:0
    const t=clamp((b.elapsed-b.walk)/boardTime)
    return b.leave?1-t:t
  }
  get door(){
    const t=this.seat
    return smooth(.01,.24,t)*(1-smooth(.735,.986,t))
  }
  get wash(){
    return smooth(.29,.97,this.rpm)*(1-smooth(4,35,this.speed))
  }
  get elevation(){return max(0,this.y-this.space.floor)}
  get title(){return this.next?'Call '+airframe.name:'Fly '+airframe.name}
  get waypoint():Waypoint{
    return {x:this.x,y:this.y+2.46,z:this.z,key:'aircraft',name:airframe.name}
  }
  private reset(pad:LandingPad){
    this.x=pad.x;this.z=pad.z;this.h=pad.h;this.y=pad.y
    this.vx=this.vz=this.vy=this.rpm=this.bank=this.pitch=this.yawRate=0
    this.startHeight=this.y
    this.space.impact=0
    this.space.floor=this.y
    this.space.pad=pad;this.space.surface='Pad';this.space.clear=true;this.space.passing=false;this.space.caution=''
    this.active=this.near=false
    this.landed=true
    this.boarding=this.destination=this.next=null
    this.mode='manual'
    this.coast=0
    this.lastBump=-10
  }
  clear(g?:Game){
    const vacant=g&&airfields.find(p=>!this.occupied(g,p))
    this.reset(vacant??airfields[0])
  }
  private occupied(g:Game,pad:LandingPad){
    return g.autos.some(c=>distSq(c,pad)<sq(7))||g.bikes.all.some(b=>distSq(b,pad)<sq(6))
  }
  recover(g:Game){
    const pad=[...airfields].sort((a,b)=>distSq(a,this)-distSq(b,this)).find(p=>!this.occupied(g,p))
    if(!pad){
      g.say('All pads occupied','Land on open ground',2.3)
      return
    }
    this.reset(pad)
    this.active=true
    this.rpm=.47
    g.interaction=.35;g.horn=false;g.shake=0
    g.gait.reset()
    g.traversal.reset()
    this.follow(g)
    g.navigationUpdate=0
    g.say('Back at the pad',pad.name,2.4)
  }
  private stepFree(g:Game,p:Point){
    const floor=g.city.ground(p,this.y)
    return !openWater(p)&&abs(floor-this.y)<.31&&g.city.isFree(p,.411,floor)&&
      !g.autos.some(c=>c.y+c.model.height>floor&&distSq(p,c)<36&&carHit(c,p,.428))&&
      !g.bikes.all.some(b=>b.y+b.model.height>floor&&distSq(p,b)<7&&carHit(b,p,.427))
  }
  private offer(g:Game){
    this.near=false;this.next=null
    if(this.active||g.driving||g.access||g.wheel.active||g.traversal.active||g.gallery.active||
      g.garage.active||g.jobs.busy||!g.hero.grounded||g.hero.swimming||g.falls.has(g.hero))return
    const p=g.hero
    if(distSq(p,this)<3.82**2&&abs(p.y-this.y)<.63){
      this.near=g.city.trace(p,this,p.y+.95,.143)===1
      return
    }
    const pad=closestPad(p)
    if(distSq(p,pad)<3.36**2&&distSq(this,pad)>sq(17)){
      this.next=pad;this.near=true
    }
  }
  private call(g:Game,pad:LandingPad){
    if(this.occupied(g,pad)){
      g.say('Pad occupied','Move the vehicle outside the circle',2.47);return
    }
    this.reset(pad)
    // Keep a caller in the centre of an empty pad clear of the new skids.
    const side=distSq(g.hero,sideDoor(this,-1))<distSq(g.hero,sideDoor(this,1))?-1:1
    const step=sideDoor(this,side)
    Object.assign(g.hero,step,{h:bearing(step,this),y:pad.y,speed:0})
    g.gait.reset()
    g.interaction=.49
    g.say(airframe.name+' ready',pad.name,1.82)
    g.cue('notice')
  }
  interact(g:Game){
    if(this.boarding)return true
    if(this.active&&!this.landed){
      if(this.auto){
        this.manual()
        g.say('Manual flight','Landing assist off',1.29)
      }else{
        const pad=this.selectedPad(g)
        if(pad)this.assist(g,pad)
        else this.landHere(g)
      }
      return true
    }
    if(!this.active){
      this.offer(g)
      if(!this.near)return false
      if(this.next){this.call(g,this.next);return true}
    }
    const leave=this.active,h=g.hero
    const prefer=leave?this.pilotSide:distSq(h,sideDoor(this,1))<distSq(h,sideDoor(this,-1))?1:-1
    for(const side of [prefer,-prefer]){
      const step=sideDoor(this,side)
      if(!this.stepFree(g,step))continue
      if(!leave&&g.city.trace(h,step,h.y+.82,.312)<1)continue
      const walk=leave?0:clamp(dist(h,step)/4.48,.115,.867)
      if(!leave)this.pilotSide=side
      this.boarding={start:{x:h.x,z:h.z,h:h.h},step,elapsed:0,walk,leave,side}
      this.active=true
      this.near=false;this.next=null
      g.nearby=g.bikes.nearby=null
      h.grounded=h.swimming=false
      h.speed=h.vy=0
      g.horn=false
      // Keep a race route when boarding on another island. The assist
      // selector then targets Pearl Beach until the pilot reaches it.
      const raceRoute=g.jobs.tracked===g.jobs.cloud.id&&this.space.pad!==airfields[0]
      if(!leave&&!raceRoute&&(g.goal?.key==='aircraft'||g.goal?.job))g.jobs.customRoute(null)
      g.traversal.reset();g.gait.reset()
      g.navigationUpdate=0
      return true
    }
    g.say('Door blocked','Move to a clear spot',1.56)
    return true
  }
  private transfer(g:Game,t:Boarding,dt:number){
    const h=g.hero
    t.elapsed+=dt
    if(t.elapsed<t.walk){
      const u=smooth(0,t.walk,t.elapsed)
      h.x=mix(t.start.x,t.step.x,u);h.z=mix(t.start.z,t.step.z,u)
      h.h=mixAngle(t.start.h,this.h-t.side*1.22,u)
      h.y=g.city.ground(h,this.y)
    }else{
      const u=smooth(.188,.787,this.seat)
      h.x=mix(t.step.x,this.x,u);h.z=mix(t.step.z,this.z,u)
      h.y=mix(g.city.ground(t.step,this.y),this.y,u)
      h.h=this.h-t.side*1.22*(1-u)
    }
    if(t.elapsed<t.walk+boardTime)return
    this.boarding=null
    g.interaction=.26
    if(t.leave&&this.stepFree(g,t.step)){
      this.active=false
      Object.assign(h,t.step,{h:this.h+t.side*.63,y:g.city.ground(t.step,this.y),grounded:true,speed:0})
      g.cue('exit')
      g.gait.reset()
    }else{
      this.follow(g)
      g.cue('enter')
      g.say(airframe.name,'Sunport Air',1.76)
    }
  }
  private follow(g:Game){
    Object.assign(g.hero,{x:this.x,y:this.y,z:this.z,h:this.h,speed:this.speed,grounded:false,swimming:false,vy:0})
  }
  lineUp(g:Game,p:Pos,h:number){
    if(!this.active||this.boarding)return
    this.manual()
    this.vx=this.vy=this.vz=this.bank=this.pitch=this.yawRate=0
    this.coast=0
    this.x=p.x;this.z=p.z;this.y=p.y;this.h=h
    this.landed=false
    this.y=max(p.y,this.space.inspect(g,this,false))
    this.startHeight=this.y
    this.follow(g)
    g.navigationUpdate=0
  }
  manual(){
    this.mode='manual'
    this.destination=null
  }
  selectedPad(g:Game){
    if(g.jobs.tracked===g.jobs.cloud.id)return airfields[0]
    return this.destination??helipad(g.goal?.key)
  }
  targetPad(g:Game){return this.selectedPad(g)??closestPad(this)}
  private landHere(g:Game){
    this.space.inspect(g,this,false)
    if(!this.space.clear&&!this.space.passing){
      g.say(this.space.caution,'Move over a clear spot',1.9)
      return
    }
    this.touchdown.x=this.x;this.touchdown.z=this.z
    this.mode='here'
    this.coast=0
    g.say('Landing here',this.space.surface,1.5)
  }
  assist(g:Game,pad=this.targetPad(g)){
    if(!this.active||this.boarding||g.jobs.cloud.active)return
    this.destination=pad
    this.mode=distSq(this,pad)<sq(5.5)&&this.speed<6?'settle':'climb'
    this.landed=false
    this.startHeight=this.y
    this.coast=0
    g.jobs.customRoute({...pad})
    g.say('Landing assist',pad.name,1.87)
  }
  private arrive(g:Game){
    this.vx=this.vy=this.vz=this.bank=this.pitch=this.yawRate=0
    this.landed=true
    this.startHeight=this.y
    const pad=this.space.pad
    this.manual()
    this.coast=0
    g.stats.landings++
    g.interaction=.32
    if(g.goal?.key===pad?.key&&pad)g.jobs.customRoute(null)
    g.cue('land')
    g.say('Landed',pad?.name??g.district,2.3)
    g.navigationUpdate=0
  }
  private guided(dt:number){
    if(this.mode==='here'){
      // Brake first, then return to the chosen footprint while descending.
      // Holding this point leaves any unrelated map route untouched.
      const dx=this.touchdown.x-this.x,dz=this.touchdown.z-this.z
      this.vx=damp(this.vx,dx*2.1,5.9,dt)
      this.vz=damp(this.vz,dz*2.1,5.9,dt)
      this.yawRate=damp(this.yawRate,0,6,dt)
      const aligned=this.speed<3.2&&dx*dx+dz*dz<1.96
      this.vy=damp(this.vy,aligned?-min(13.6,.71+this.elevation*1.31):0,5.18,dt)
      return
    }
    const pad=this.destination!
    const d=dist(this,pad),bearingTo=bearing(this,pad)
    if(this.mode==='climb'&&this.y>crossingHeight-1.06)this.mode='cruise'
    if(this.mode==='cruise'&&d<1.35&&this.speed<2.27)this.mode='settle'
    const cruise=this.mode==='cruise',settle=this.mode==='settle'
    const target=settle?pad.h:bearingTo
    this.h=dampAngle(this.h,target,settle?2.3:1.919,dt)
    const approachSpeed=cruise?min(43,d*1.3,Math.sqrt(d*22)):settle?min(4,d*1.719):0
    const heading=smooth(1.37,.073,abs(angle(target-this.h)))
    const speed=approachSpeed*(settle?1:heading)
    const stop=settle?2.81:cruise?2.32:4.19
    this.vx=damp(this.vx,sin(bearingTo)*speed,stop,dt)
    this.vz=damp(this.vz,-cos(bearingTo)*speed,stop,dt)
    const wanted=settle?pad.y:crossingHeight
    const climb=clamp((wanted-this.y)*(settle?1.342:1.827),-13.6,15.85)
    this.vy=damp(this.vy,climb,4.95,dt)
  }
  private pilot(i:Input,dt:number){
    const speed=this.speed
    const yaw=i.steer*mix(1.57,.882,smooth(6,39,speed))
    this.yawRate=damp(this.yawRate,yaw,4.88,dt)
    this.h=angle(this.h+this.yawRate*dt)
    const s=sin(this.h),c=cos(this.h)
    const forward=this.vx*s-this.vz*c,side=this.vx*c+this.vz*s
    const lift=i.lift??Number(i.handbrake)-Number(i.sprint)
    const departure=this.y-this.startHeight
    const rising=lift>0
    let climb=lift*(rising?15.92:12.56)
    if(this.coast>0&&lift===0)climb=max(0,7.5-departure)*1.13
    if(lift<0||departure>7.21)this.coast=0
    if(lift<0)climb=max(climb,-1.12-this.elevation*1.44)
    climb=min(climb,max(0,ceiling-this.y)*1.4)
    this.vy=damp(this.vy,climb,lift?4.7:6.46,dt)
    const moving=i.gas-i.brake
    const target=moving*(moving>=0?48:15.5)
    const authority=smooth(.23,4.17,departure)+smooth(4.1,11,this.y)
    const slipping=damp(side,0,3.2,dt)
    const rate=forward*moving<0?19.61:moving?11.42:15.82
    const next=approach(forward,target*min(1,authority),dt*rate)
    this.vx=s*next+c*slipping
    this.vz=-c*next+s*slipping
  }
  move(g:Game,i:Input,dt:number){
    if(this.boarding){this.transfer(g,this.boarding,dt);return}
    this.follow(g)
    const lift=i.lift??Number(i.handbrake)-Number(i.sprint)
    const intent=!!(i.gas||i.brake||abs(i.steer)>.05||abs(lift)>.05)
    if(this.auto&&intent&&!i.interact)this.manual()
    if(this.landed){
      if(this.rpm<.79||!(lift>0||i.gas>.05||i.brake>.05))return
      this.landed=false
      this.coast=1
      this.startHeight=this.y
      g.cue('go')
    }
    const x=this.x,z=this.z,h=this.h,vx=this.vx,vz=this.vz
    if(this.auto)this.guided(dt)
    else this.pilot(i,dt)
    this.x+=this.vx*dt;this.z+=this.vz*dt
    const floor=this.space.inspect(g,this)
    const rise=clamp(this.y+this.vy*dt,floor,ceiling)
    const touch=rise-floor<.022&&this.vy<=0
    this.y=rise
    if(this.y>=ceiling)this.vy=min(0,this.vy)
    if(touch){
      this.vy=0
      const landing=this.mode==='settle'||this.mode==='here'
      if(this.space.clear&&this.speed<2.78&&(lift<0||landing)){
        this.y=floor
        this.arrive(g)
      }else if(landing&&!this.space.clear&&!(this.mode==='here'&&this.space.passing)){
        // Hold for a passing driver. Return control for a parked obstacle.
        this.manual()
        this.vy=2
        g.say('Landing blocked',this.space.caution||'Move to a clear spot',2.3)
      }else if(this.speed>=2.78)this.space.caution='Slow down'
    }
    const power=smooth(.05,3.2,this.elevation)
    const yaw=angle(this.h-h)/max(noHeading,dt)
    const longitudinal=((this.vx-vx)*sin(this.h)-(this.vz-vz)*cos(this.h))/dt
    const forward=sin(this.h)*this.vx-cos(this.h)*this.vz
    const bank=clamp(yaw*(.067+this.speed*.009),-.485,.485)
    const pitch=clamp(-forward*.0047-longitudinal*.0067,-.327,.242)
    this.bank=damp(this.bank,bank*power,4.57,dt)
    this.pitch=damp(this.pitch,pitch*power,4.45,dt)
    if(this.space.impact>4.1&&g.time-this.lastBump>1.15){
      this.lastBump=g.time
      g.cue('impact')
      g.shake=clamp(this.space.impact*.018,.12,.66)
      g.say('Climb higher','Clear the skyline',1.81)
    }
    g.stats.flew+=hypot(this.x-x,this.z-z)
    this.follow(g)
  }
  private cabinHit(p:Point,r:number){
    const x=p.x-this.x,z=p.z-this.z
    const projection=clamp(x*sin(this.h)-z*cos(this.h),-1.24,1.38)
    const dx=x-sin(this.h)*projection,dz=z+cos(this.h)*projection
    const d=hypot(dx,dz),depth=r+1.035-d
    if(depth<=0)return null
    return {nx:d?dx/d:cos(this.h),nz:d?dz/d:sin(this.h),depth}
  }
  private separate(p:Point|RoadBody){
    if(distSq(p,this)>sq(8.6))return
    // The closest point on two separated axes is at the end of at least
    // one axis. Test both ends in both directions so a long car can pass
    // alongside the skids without its bumpers going through the cabin.
    const c='model' in p?p:null
    const radius=c?carDisc(c):.367
    let contact=this.cabinHit(p,radius)
    if(c){
      for(const d of [-1,1]){
        const hit=this.cabinHit(translate(c,c.h,d*discOffset(c)),radius)
        if(hit&&hit.depth>(contact?.depth??0))contact=hit
        const back=carHit(c,translate(this,this.h,d<0?-1.24:1.38),1.035)
        if(back&&back.depth>(contact?.depth??0))contact={nx:-back.nx,nz:-back.nz,depth:back.depth}
      }
    }
    if(!contact)return
    const {nx,nz,depth}=contact
    p.x+=nx*depth;p.z+=nz*depth
    if(c){
      const closing=min(0,c.vx*nx+c.vz*nz)
      c.vx-=nx*closing*1.06;c.vz-=nz*closing*1.06
      localSpeed(c)
    }
  }
  update(g:Game,dt:number){
    const spool=this.active?smooth(.13,.81,this.seat):0
    this.rpm=approach(this.rpm,spool,dt*(spool>.5?.665:.462))
    this.rotor=(this.rotor+this.rpm*dt*35.182)%TAU
    this.fan=(this.fan+this.rpm*dt*91.45)%TAU
    if(!this.active&&distSq(g.p,this)<sq(12)&&g.p.y>this.y-2.4){
      const c=g.roadVehicle
      if(c)this.separate(c)
      else if(!g.access&&!g.falls.has(g.hero)&&g.hero.y<this.y+2.34)this.separate(g.hero)
    }
    this.offer(g)
  }
}
