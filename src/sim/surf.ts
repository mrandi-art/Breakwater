import {abs,angle,clamp,cos,damp,distSq,hypot,max,min,mix,PI,sign,sin,smooth,TAU,translate} from '../core/math'
import type {Point,Pose} from '../core/math'
import {boardDocks,boardSurface,coastAssist,deflect,edgeWarning,wallContact} from '../world/surf'
import type {Dock} from '../world/surf'
import type {Game,Input,Waypoint} from './game'

export interface Board extends Pose {
  readonly home:Dock
  y:number;pitch:number;roll:number;left:number
}
export const boardRange=3.15
export const boardKey=(b:Board)=>'skimmer-'+b.home.post
export function boardPoint(b:Board):Waypoint{
  const p=b.home
  return {x:p.x,z:p.z,y:b.y+1.52,key:boardKey(b),name:'Skimmer · '+b.home.name}
}
export const wakeDuration=1.84
export interface Wash extends Pose {y:number;at:number;speed:number;turn:number}
const createBoard=(home:Dock):Board=>({...home,home,...boardSurface(home,0,0),left:0})

/** Electric surfboards have their own velocity and bank. The player stays
 * the tracked actor in the water. Cars and road routes remain independent. */
export class Surf {
  boards=boardDocks.map(createBoard)
  active:Board|null=null
  nearby:Board|null=null
  recalling=false
  vx=0;vz=0
  speed=0
  turn=0
  charge=1
  assisting=false
  boosting=false
  exhausted=false
  boarding=0
  landing=0
  cleanLanding=false
  lift=0
  spin=0
  distance=0
  longest=0
  result=''
  display=0
  wash:Wash[]=[]
  private next=0
  private takeoff=0
  private flight=0
  private trick=0
  private takeoffHeight=0
  private guideTime=0
  private recover=0
  private interrupted=false
  private bounced=0
  private start={x:0,z:0,y:0}
  closest(p:Point){
    return this.boards.reduce((a,b)=>distSq(a.home,p)<=distSq(b.home,p)?a:b)
  }
  get mph(){return Math.round(this.speed*2.23694)}
  get airborne(){return this.flight>0}
  get mounted(){return this.active!==null&&this.boarding>=1}
  get danger(){return this.active&&this.speed>4?edgeWarning(this.active):''}

  private eligible(g:Game){
    return !g.driving&&!g.access&&!g.jobs.busy&&!g.wheel.active&&!g.garage.active&&
      !g.traversal.active&&!g.falls.has(g.hero)&&!g.combat.defeated&&g.hero.swimming
  }
  find(g:Game){
    this.recalling=false
    if(!this.eligible(g))return null
    let d2=boardRange**2,best:Board|null=null
    for(const b of this.boards){
      const d=distSq(g.hero,b)
      if(d<d2){d2=d;best=b}
    }
    if(best)return best
    for(const b of this.boards)if(b.left&&distSq(g.hero,b.home)<d2){this.recalling=true;return b}
    return null
  }
  reset(only?:Board){
    this.active=this.nearby=null
    this.assisting=this.recalling=this.interrupted=false
    this.vx=this.vz=this.speed=this.turn=this.lift=this.spin=this.landing=this.boarding=0
    this.display=this.distance=this.longest=this.flight=this.trick=this.bounced=this.recover=this.guideTime=0
    this.result=''
    this.charge=1
    this.boosting=this.exhausted=false
    this.wash.length=this.next=0
    for(const b of this.boards)if(!only||b===only)Object.assign(b,createBoard(b.home))
  }
  /** Align an already mounted rider for a race start or checkpoint return.
   * Keep the same board, dock and lifetime riding totals. */
  lineUp(g:Game,p:Point,h:number){
    const b=this.active!
    Object.assign(b,{x:p.x,z:p.z,h},boardSurface({...p,h},g.time,g.rain))
    Object.assign(g.hero,{x:b.x,z:b.z,y:b.y,h,vy:0,speed:0,swimming:false,grounded:false})
    this.speed=this.vx=this.vz=this.turn=this.spin=this.lift=0
    this.flight=this.landing=this.bounced=this.display=this.guideTime=this.recover=0
    this.trick=0;this.result=''
    this.charge=1
    this.exhausted=this.boosting=this.assisting=this.interrupted=this.cleanLanding=false
    this.wash.length=0
    g.shake=g.navigationUpdate=0
  }
  returnToFlag(g:Game){
    const b=this.active!
    this.reset(b)
    this.active=b
    this.boarding=1
    Object.assign(b,boardSurface(b,g.time,g.rain))
    Object.assign(g.hero,{x:b.x,z:b.z,y:b.y,h:b.h,vy:0,speed:0,swimming:false,grounded:false})
    if(g.goal?.key===boardKey(b))g.waypoint(null)
    g.shake=0;g.navigationUpdate=0
    g.say('Back at the flag',b.home.name)
  }
  interact(g:Game){
    const h=g.hero
    if(this.active){
      if(this.airborne||!this.mounted)return true
      const b=this.active
      // Prefer stepping off the side away from the pier or shore.
      for(const offset of [1.18,-1.18]){
        const at=translate(b,b.h,0,offset)
        if(!wallContact(at)){h.x=at.x;h.z=at.z;break}
      }
      Object.assign(h,{y:b.y-.98,vy:0,speed:0,swimming:true,grounded:false})
      b.left=g.time||Number.EPSILON
      this.next=g.time
      this.active=null
      this.speed=this.vx=this.vz=this.turn=0
      this.boosting=false
      this.display=this.landing=0
      g.interaction=.38
      g.cue('splash')
      g.gait.reset()
      g.say('Back in the water',Math.round(this.distance)+' m ridden',2)
      return true
    }
    const board=this.find(g)
    if(!board)return false
    if(this.recalling){
      Object.assign(board,createBoard(board.home),boardSurface(board.home,g.time,g.rain))
      this.recalling=false
    }
    if(g.goal?.key===boardKey(board))g.waypoint(null)
    board.left=0
    this.active=board
    this.interrupted=false
    this.start={x:h.x,z:h.z,y:h.y}
    this.nearby=g.nearby=null
    h.grounded=h.swimming=false
    h.vy=h.speed=0
    this.charge=1
    this.boosting=this.exhausted=false
    this.boarding=this.landing=this.distance=this.longest=this.recover=this.bounced=this.guideTime=0
    this.display=this.spin=this.lift=this.flight=this.turn=this.speed=this.vx=this.vz=0
    this.result=''
    g.gait.reset();g.traversal.reset()
    g.interaction=.61
    g.cue('enter')
    g.say('Skimmer',board.home.name+'   ·   Electric surfboard',1.86)
    return true
  }

  /** Parked boards stay available after dismount. Return them to their
   * own flags once out of sight, so a long ride cannot empty the coast. */
  update(g:Game,dt:number){
    while(this.wash.length&&g.time-this.wash[0].at>wakeDuration)this.wash.shift()
    for(const b of this.boards){
      if(this.active===b)continue
      if(b.left&&g.time-b.left>12&&distSq(b,g.p)>96**2&&distSq(b.home,g.p)>72**2){
        Object.assign(b,createBoard(b.home))
      }
      if(distSq(b,g.p)>198**2)continue
      if(!b.left)b.h=b.home.h+.083*sin(g.time*.56+b.home.id)
      const surface=boardSurface(b,g.time,g.rain)
      b.y=surface.y
      b.pitch=damp(b.pitch,surface.pitch+.012,5,dt)
      b.roll=damp(b.roll,surface.roll+.031*sin(g.time*1.92+b.home.id),6,dt)
    }
    this.nearby=this.find(g)
  }

  move(g:Game,i:Input,dt:number){
    const b=this.active!,h=g.hero
    if(!this.mounted){
      this.boarding=min(1,this.boarding+dt/.635)
      const t=smooth(0,1,this.boarding)
      h.x=mix(this.start.x,b.x,t)
      h.z=mix(this.start.z,b.z,t)
      Object.assign(b,boardSurface(b,g.time,g.rain))
      h.y=mix(this.start.y,b.y,t)
      h.h=angle(h.h+angle(b.h-h.h)*min(1,7*dt/(1.05-t)))
      return
    }
    this.bounced=max(0,this.bounced-dt)
    this.display=max(0,this.display-dt)
    this.landing=max(0,this.landing-dt*2.91)
    this.recover=max(0,this.recover-dt)
    const throttle=clamp(i.gas),brake=clamp(i.brake)
    const automatic=abs(i.steer)<.09&&throttle>.15&&!this.airborne&&!i.jump
    const guide=automatic?coastAssist(b,this.speed):0
    // If two walls meet, maintain one turn until we clear the corner.
    // Alternating between their normals leaves a rider pinned in place.
    const arc=this.assisting&&guide*this.turn<0?-guide:guide
    this.guideTime=guide?.212:automatic?max(0,this.guideTime-dt):0
    this.assisting=this.guideTime>0
    this.turn=damp(this.turn,this.assisting?arc||this.turn:i.steer,9.7,dt)
    this.boosting=i.sprint&&throttle>.08&&!this.exhausted&&!this.airborne
    if(this.boosting){
      this.charge=max(0,this.charge-dt*.261)
      this.recover=.52
      if(!this.charge)this.exhausted=true
    }else if(!this.recover){
      this.charge=min(1,this.charge+dt*(.137+.126*abs(this.turn)))
      if(this.charge>.4)this.exhausted=false
    }
    // The board can pivot at low speed. Raised rails bite more slowly
    // in a fast carve and keep their momentum during a jump.
    const yaw=this.turn*(1.71+.556*smooth(0,5,this.speed)-.892*smooth(6,23,this.speed))
    b.h=angle(b.h+yaw*dt*(this.airborne?.22:1))
    const x=sin(b.h),z=-cos(b.h)
    if(!this.airborne){
      let f=x*this.vx+z*this.vz
      const side=(-z*this.vx+x*this.vz)*Math.exp(-dt*mix(8.14,3.83,smooth(6,20,this.speed)))
      const drive=throttle*(this.boosting?24.4:10.7)
      f+=dt*(drive-.047*f*abs(f)-.143*f-(f>0?20:3.64)*brake)
      if(f<0)f=max(-3.23,f)
      if(!throttle&&!brake)f=sign(f)*max(0,abs(f)-1.42*dt)
      this.vx=f*x-side*z
      this.vz=f*z+side*x
      if(i.jump&&f>3.9&&!this.landing){
        this.interrupted=false
        this.takeoff=g.time
        this.takeoffHeight=b.y
        this.flight=.613+.32*smooth(4,19,f)
        this.trick=f>9&&abs(i.steer)>.44?sign(i.steer):0
        g.cue('hop')
      }
    }
    const beforeX=b.x,beforeZ=b.z
    b.x+=dt*this.vx;b.z+=dt*this.vz
    for(let n=0;n<4;n++){
      const hit=wallContact(b)
      if(!hit)break
      b.x+=hit.nx*(hit.depth+.00001);b.z+=hit.nz*(hit.depth+.00001)
      const impact=deflect(this,hit)
      if(impact>2.4&&!this.bounced){
        this.bounced=.51
        this.interrupted=true
        g.cue('splash')
        g.shake=max(g.shake,clamp(impact*.014))
      }
    }
    this.speed=hypot(this.vx,this.vz)
    const surface=boardSurface(b,g.time,g.rain)
    const force=smooth(.3,14,this.speed)
    let pitch=surface.pitch+.029+force*.062+.057*throttle-.065*brake
    let roll=surface.roll-.448*this.turn*force
    const y=surface.y+force*.042
    if(this.airborne){
      const u=clamp((g.time-this.takeoff)/this.flight)
      this.lift=4*u*(1-u)
      this.spin=this.trick*TAU*smooth(0,1,u)
      b.y=mix(this.takeoffHeight,y,u)+this.lift*1.62*this.flight**2
      pitch+=.493*(1-2*u)
      roll*=1-.75*this.lift
      if(u>=1){
        this.landing=1
        this.cleanLanding=!this.interrupted
        this.longest=max(this.longest,this.flight)
        const landed=this.trick&&!this.interrupted
        this.result=this.interrupted?'Clipped edge':landed?'360  ·  Boost +30%':(this.flight.toFixed(2)+' s air')
        this.display=1.36
        if(!this.interrupted)g.stats.bestAir=max(g.stats.bestAir,this.flight)
        if(landed){
          g.stats.spins++
          this.charge=min(1,this.charge+.3)
          this.exhausted=false;g.cue('gate')
        }
        g.wake.boardLanding(g,b,this.speed)
        this.flight=this.spin=this.lift=0
        g.cue('splash')
      }
    }else b.y=y-.069*sin(this.landing*PI)
    b.pitch=damp(b.pitch,pitch,11,dt)
    b.roll=damp(b.roll,roll,7.9,dt)
    Object.assign(h,{x:b.x,z:b.z,y:b.y,h:b.h,speed:this.speed})
    const ds=hypot(b.x-beforeX,b.z-beforeZ)
    this.distance+=ds
    g.stats.surfed+=ds
    if(g.time>=this.next){
      if(this.speed>1.27&&!this.airborne){
        this.wash.push({...translate(b,b.h,-.814),y:surface.y-.12,at:g.time,h:b.h,speed:this.speed,turn:this.turn})
      }
      this.next=g.time+.041
    }
  }
}
