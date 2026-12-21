import {abs,angle,approach,clamp,cos,damp,dist,distSq,hypot,max,min,mix,mixAngle,PI,sign,sin,smooth,translate} from '../core/math'
import type {Point,Pose} from '../core/math'
import {motorcycles,stands} from '../world/motorcycles'
import type {BikeKind,Stand} from '../world/motorcycles'
import {openWater} from '../world/roads'
import {waterHeight} from '../world/tides'
import {carHit,collide,contacts,localSpeed,resolveWorld,setSpeed} from './vehicle'
import type {RoadBody,DriveInput} from './vehicle'
import type {City} from '../world/city'
import type {Game,Input} from './game'

export interface Bike extends RoadBody {
  readonly kind:BikeKind
  readonly spot:Stand
  readonly model:typeof motorcycles[BikeKind]
  steer:number
  lean:number
  pitch:number
  front:number
  rear:number
  gear:number
  rpm:number
  throttle:number
  brake:boolean
  slip:number
  down:number
  slide:number
  returnAt:number
}

export function bikePoint(b:Bike){
  return {x:b.x,z:b.z,name:b.model.name,key:'bike-'+b.kind}
}

export function parked(spot:Stand,city:City):Bike{
  const model=motorcycles[spot.kind]
  return {...spot,spot,model,role:'parked',y:city.ground(spot),vx:0,vz:0,speed:0,sideSpeed:0,
    yawRate:0,spin:0,impact:0,strikeFront:0,strikeSide:0,steer:-.36,lean:-.129,pitch:0,
    front:0,rear:0,gear:1,rpm:0,throttle:0,brake:false,slip:0,down:0,slide:0,returnAt:0}
}

const gears=[.24,.392,.553,.698,.861,1.06]
const mph=2.23694
export function rideBike(b:Bike,i:DriveInput,city:City,wet:number,dt:number){
  const m=b.model,sport=b.kind==='sport'
  const s=abs(b.speed),surface=city.surface(b)
  const loose=surface==='sand'||surface==='grass'
  const traction=(surface==='sand'?.5:surface==='grass'?.69:1)*(1-.216*wet)
  const brake=i.handbrake
  const throttle=i.gas-i.brake
  const braking=b.speed*throttle<-.29
  b.brake=braking||brake||i.brake>0&&b.speed>=0
  b.throttle=damp(b.throttle,braking||brake?0:abs(throttle),11,dt)
  const target=i.steer
  const turnRate=target*b.steer<=0?(sport?9:6.7):mix(sport?5:3.69,sport?2.5:1.96,smooth(5,29,s))
  b.steer=approach(b.steer,target,turnRate*dt)
  // Roll takes time to build. At walking speed the fork turns the bike.
  // At speed the available grip limits the radius of a sustained turn.
  const riding=smooth(.43,6.5,s)
  const need=b.steer*m.lean*riding*mix(.74,1,traction)
  const rate=brake?7.8:sport?10.8:7.35
  b.lean=damp(b.lean,need,rate,dt)
  const steering=mix(b.steer,b.lean/m.lean,smooth(4.2,11,s))
  const pivot=s*Math.tan(m.steer)/m.wheelbase
  const limit=min(sport?2.34:1.74,(sport?26:20)/max(7,s))
  const drift=brake&&s>4.1
  const yaw=sign(b.speed)*steering*min(pivot,limit)*(drift?1.47:1)*mix(.78,1,traction)
  b.yawRate=damp(b.yawRate,yaw,drift?5.77:sport?13:10,dt)
  b.h=angle(b.h+(b.yawRate+b.spin)*dt)
  b.spin=damp(b.spin,0,5.62,dt)
  localSpeed(b)
  const last=b.speed
  if(braking||brake){
    const stop=brake?17.21:sport?21.23:16.4
    b.speed=approach(b.speed,0,stop*mix(.51,1,traction)*dt*(brake?1:abs(throttle)))
  }else{
    const reverse=throttle<0
    const speedLimit=reverse?2.92:m.maxSpeed
    const power=reverse?4.53:m.power
    b.speed+=throttle*power*clamp(1-(s/speedLimit)**2)*mix(.45,1,traction)*dt
  }
  const drag=.42+.022*s+.00131*s*s+(loose?.96+s*.144:0)
  b.speed=approach(b.speed,0,dt*drag)
  b.sideSpeed=damp(b.sideSpeed,0,(drift?3.28:14.61)*m.grip*traction,dt)
  b.slip=clamp((abs(b.sideSpeed)-1.29)*.17+(drift?.58:0))
  b.pitch=damp(b.pitch,clamp((b.speed-last)/dt*.0038,-.068,.051),9,dt)
  setSpeed(b,b.speed,b.sideSpeed)
  b.x+=b.vx*dt;b.z+=b.vz*dt
  b.front+=b.speed*dt/m.nose
  b.rear+=b.speed*dt/m.radius*(brake?.076:1)
  resolveWorld(b,city)
  b.y=damp(b.y,city.ground(b),23,dt)
  const ratio=abs(b.speed)/m.maxSpeed
  if(b.gear<6&&ratio>gears[b.gear-1]*.91)b.gear++
  else if(b.gear>1&&ratio<gears[b.gear-2]*.69)b.gear--
  const revs=clamp(.142+.764*ratio/gears[b.gear-1]+b.throttle*.081)
  b.rpm=damp(b.rpm,m.redline*revs,12,dt)
}

/** A transfer approaches one side, then swings the far leg over the seat.
 * Both directions use the same fixed foot position and animation clock. */
interface Transfer {
  from:Pose
  step:Pose
  side:number
  elapsed:number
  approach:number
  exit:boolean
}
const swingTime=.71

export class Motorcycles {
  readonly all:Bike[]
  active:Bike|null=null
  nearby:Bike|null=null
  transfer:Transfer|null=null
  private bump=0
  constructor(city:City){this.all=stands.map(p=>parked(p,city))}
  get mounting(){return !!this.transfer}
  get seat(){
    const t=this.transfer
    if(!t)return this.active?1:0
    const u=clamp((t.elapsed-t.approach)/swingTime)
    return t.exit?1-u:u
  }
  get mph(){return this.active?Math.round(hypot(this.active.vx,this.active.vz)*mph):0}
  private pointClear(g:Game,point:Point,skip?:Bike){
    const y=g.city.ground(point)
    if(openWater(point)||!g.city.isFree(point,.372))return false
    if(g.autos.some(c=>distSq(c,point)<25&&abs(c.y-y)<1.38&&carHit(c,point,.38)))return false
    return !this.all.some(c=>c!==skip&&distSq(c,point)<6&&carHit(c,point,.38))
  }
  target(g:Game){
    const h=g.hero
    if(g.driving||g.access||g.wheel.active||g.garage.active||g.traversal.active||
      !h.grounded||h.swimming||g.falls.has(h)||g.jobs.busy||g.gallery.active)return null
    let closest:Bike|null=null
    let d2=2.9**2
    for(const b of this.all){
      const d=distSq(b,h)
      if(d<d2&&abs(b.y-h.y)<.62&&!b.slide&&g.city.trace(h,b,h.y+.85,.123,true)===1){
        closest=b;d2=d
      }
    }
    return closest
  }
  private sideStep(g:Game,b:Bike,exit:boolean){
    const dx=g.hero.x-b.x,dz=g.hero.z-b.z
    const preferred=exit?-1:sign(dx*cos(b.h)+dz*sin(b.h))||-1
    for(const side of [preferred,-preferred])for(const fore of [-.155,-.514,.188]){
      const step={...translate(b,b.h,fore,side*.917),h:b.h}
      if(!this.pointClear(g,step,b)||g.city.trace(b,step,b.y+.7,.19)<1)continue
      if(abs(g.city.ground(step)-b.y)>.287)continue
      if(!exit){
        if(g.city.trace(g.hero,step,g.hero.y+.73,.263)<1)continue
        // The side chosen at the kerb can be clear even though the
        // straight approach crosses an adjacent parked vehicle.
        const h=g.hero,steps=Math.ceil(dist(h,step)/.26)
        let blocked=false
        for(let i=1;i<steps;i++){
          const p={x:mix(h.x,step.x,i/steps),z:mix(h.z,step.z,i/steps)}
          if(carHit(b,p,.223)||g.autos.some(c=>distSq(c,p)<25&&carHit(c,p,.269))){
            blocked=true;break
          }
        }
        if(blocked)continue
      }
      return {side,step}
    }
    return null
  }
  interact(g:Game){
    if(this.transfer)return true
    const exit=!!this.active,h=g.hero,b=this.active??this.target(g)
    if(!b)return false
    if(!exit){
      const car=g.traffic.closest(h,3.67)
      if(car&&distSq(h,car)<distSq(h,b))return false
    }
    if(exit&&hypot(b.vx,b.vz)>2.62){
      g.say('Slow down','Stop before stepping off',1.57)
      return true
    }
    const at=this.sideStep(g,b,exit)
    if(!at){
      g.say('No room',exit?'Find a clear place to stop':'Try the other side',1.73)
      return true
    }
    const span=exit?0:clamp(dist(h,at.step)/3.67,.09,.69)
    this.transfer={from:{x:h.x,z:h.z,h:h.h},...at,elapsed:0,exit,approach:span}
    this.active=b
    this.nearby=g.nearby=null
    g.horn=false
    b.role='player'
    b.returnAt=0
    b.yawRate=b.spin=b.down=b.impact=0
    setSpeed(b,0)
    h.grounded=h.swimming=false
    h.vy=h.speed=0
    g.gait.reset()
    g.traversal.reset()
    g.navigationUpdate=0
    return true
  }

  private board(g:Game,b:Bike,t:Transfer,dt:number){
    t.elapsed+=dt
    const h=g.hero,seat=this.seat
    const f=smooth(.03,.89,seat)
    b.lean=damp(b.lean,(1-f)*-.129,13,dt)
    b.steer=damp(b.steer,(1-f)*-.36,12,dt)
    b.rpm=damp(b.rpm,f*b.model.redline*.142,9,dt)
    if(t.elapsed<t.approach){
      const u=smooth(0,t.approach,t.elapsed)
      h.x=mix(t.from.x,t.step.x,u)
      h.z=mix(t.from.z,t.step.z,u)
      h.h=mixAngle(t.from.h,b.h,u)
      h.y=g.city.ground(h)
    }else{
      h.x=mix(t.step.x,b.x,f)
      h.z=mix(t.step.z,b.z,f)
      h.h=b.h
      h.y=mix(g.city.ground(t.step),b.y,f)
    }
    if(t.elapsed<t.approach+swingTime)return
    this.transfer=null
    g.interaction=.22
    if(t.exit){
      const at=this.pointClear(g,t.step,b)?t.step:this.sideStep(g,b,true)?.step
      if(!at){this.follow(g,b);g.say('No room','Move to a clearer spot');return}
      Object.assign(h,at,{y:g.city.ground(at),grounded:true,h:b.h+.34*t.side})
      b.role='parked'
      b.brake=false
      b.rpm=0
      this.active=null
      g.cue('exit')
      g.gait.reset()
    }else{
      this.follow(g,b)
      g.cue('enter')
      g.say(b.model.name,b.kind==='sport'?'Sport bike':'Cruiser',1.83)
    }
  }
  private follow(g:Game,b:Bike){
    Object.assign(g.hero,{x:b.x,z:b.z,h:b.h,y:b.y,speed:abs(b.speed),vy:0,swimming:false,grounded:false})
  }
  private tip(b:Bike,g:Game){
    const speed=hypot(b.vx,b.vz)
    b.role='loose'
    b.slide=.27+min(.68,speed*.046)
    b.down=sign(b.lean)||-1
    b.brake=false
    b.rpm=0
    setSpeed(b,clamp(b.speed,-6,10),clamp(b.sideSpeed,-5,5))
    b.returnAt=g.time+13
  }
  private fall(g:Game,b:Bike,heading:number){
    this.active=this.transfer=null
    const step=this.sideStep(g,b,true)?.step
    const h=g.hero
    if(step){h.x=step.x;h.z=step.z}
    h.y=g.city.ground(h);h.grounded=true;h.speed=0
    this.tip(b,g)
    g.interaction=1
    g.gait.reset()
    g.falls.knock(g,h,heading,min(7.91,2.4+.22*b.impact),.98)
  }
  private hitCars(g:Game,b:Bike,active:boolean){
    for(const c of g.autos){
      if(distSq(c,b)>25||!active&&c.role==='parked')continue
      const hit=contacts(b,c)
      if(!hit)continue
      const strength=collide(b,c,hit)
      if(active&&strength>1.67)g.traffic.afterContact(c,strength,hit.depth)
      if(!active&&strength>1.38&&!b.slide)this.tip(b,g)
    }
  }
  move(g:Game,i:Input,dt:number){
    const b=this.active!
    if(this.transfer){this.board(g,b,this.transfer,dt);return}
    const heading=b.speed>0?b.h:b.h+PI
    b.impact=0
    const prevX=b.x,prevZ=b.z
    rideBike(b,i,g.city,g.wet,dt)
    this.hitCars(g,b,true)
    for(const p of this.all)if(p!==b&&distSq(b,p)<10){
      const hit=contacts(b,p)
      if(hit&&collide(b,p,hit)>1.4&&!p.slide)this.tip(p,g)
    }
    this.follow(g,b)
    g.stats.biked+=hypot(b.x-prevX,b.z-prevZ)
    if(i.horn&&!g.horn)g.cue('horn')
    g.horn=i.horn
    if(openWater(b)){
      this.active=null
      Object.assign(g.hero,{swimming:true,y:waterHeight(b,g.time,g.rain)-.82,speed:0})
      Object.assign(b,parked(b.spot,g.city))
      g.horn=false
      g.gait.reset()
      g.cue('splash')
      g.say('Bike returned','Find it again on Mirage Drive',2.13)
      return
    }
    if(b.impact>2.6&&g.time>=this.bump){
      g.shake=clamp(b.impact/22,.1,.94)
      g.cue('impact')
      this.bump=g.time+.32
    }
    if(b.impact>11.9||i.tumble){
      this.fall(g,b,heading)
      g.horn=false
    }
  }
  update(g:Game,dt:number){
    for(const b of this.all){
      if(this.active===b)continue
      if(b.returnAt>0&&g.time>b.returnAt&&distSq(b,g.p)>120**2&&distSq(b.spot,g.p)>78**2){
        Object.assign(b,parked(b.spot,g.city))
        continue
      }
      b.impact=0
      if(b.slide>0){
        b.x+=b.vx*dt;b.z+=b.vz*dt
        b.h=angle(b.h+b.spin*dt)
        b.lean=damp(b.lean,1.19*b.down,13,dt)
        b.slide=max(0,b.slide-dt)
        b.spin=damp(b.spin,0,7,dt)
        setSpeed(b,approach(b.speed,0,15*dt),approach(b.sideSpeed,0,15*dt))
        resolveWorld(b,g.city)
        b.y=g.city.ground(b)
        if(!b.slide){
          b.role='parked'
          setSpeed(b,0)
          b.spin=b.yawRate=0
        }
      }
      if(openWater(b)){Object.assign(b,parked(b.spot,g.city));continue}
      if(distSq(b,g.p)<55**2)this.hitCars(g,b,false)
      if(!g.driving&&!g.access&&!g.hero.swimming&&!g.falls.has(g.hero)&&distSq(g.hero,b)<5){
        const h=g.hero
        const hit=carHit(b,h,.328)
        if(hit&&h.y<b.y+(b.down?.495:.983)){
          h.x+=hit.nx*hit.depth;h.z+=hit.nz*hit.depth
        }
      }
    }
    this.nearby=this.target(g)
    if(this.nearby&&g.nearby&&distSq(g.hero,g.nearby)<distSq(g.hero,this.nearby))this.nearby=null
  }
  clear(g:Game,returnBike?:(bike:Bike)=>boolean){
    if(this.active)g.horn=false
    for(const b of this.all)if(!returnBike||b===this.active||returnBike(b))Object.assign(b,parked(b.spot,g.city))
    this.active=this.transfer=this.nearby=null
    this.bump=0
  }
}
