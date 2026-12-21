import {PI,abs,along,bearing,clamp,cos,dist,distSq,max,min,mix,sign,sin,translate} from '../core/math'
import type {Point,Pos} from '../core/math'
import {openWater} from '../world/roads'
import type {Ledge} from '../world/court'
import {traceBox} from '../world/spatial'
import type {Solid} from '../world/spatial'
import type {Game} from './game'
import type {Motion,Runner} from './runner'
import {carHit} from './vehicle'

export interface Vault {
  ledge:Ledge
  start:Pos
  end:Pos
  hand:Pos
  side:number
  heading:number
  mid:number
  rise:number
  duration:number
  exitSpeed:number
  phase:number
}

const isLedge=(s:Solid):s is Ledge=>'grip' in s
const pathFraction=(v:Vault,t:number)=>t+(v.mid-.5)*sin(PI*t)

function plan(g:Runner,s:Ledge,heading:number,reach:number):Vault|null{
  const h=g.hero,xAxis=s.w<s.d
  const height=s.top-h.y
  if(height<.56||height>1.23)return null
  const thickness=min(s.w,s.d)*.5
  const delta=xAxis?s.x-h.x:s.z-h.z
  const facing=sign(delta)*(xAxis?sin(heading):-cos(heading))
  const gap=abs(delta)-thickness
  if(facing<.7||gap<.225||gap>reach)return null
  const enter=abs(delta)/facing
  const beyond=(thickness+.93+min(8,h.speed)*.069)/facing
  const start={x:h.x,z:h.z,y:h.y}
  const at=translate(h,heading,enter)
  const spread=max(s.w,s.d)*.5
  // Approach the broad face. A hand past either end must not be able to
  // pull the body through a corner or across an adjacent unconnected rail.
  if(abs(xAxis?at.z-s.z:at.x-s.x)>spread-.16)return null
  const target=translate(h,heading,enter+beyond)
  const end={...target,y:g.city.ground(target)}
  if(openWater(end)||abs(end.y-h.y)>.25)return null
  const door=translate(h,heading,distAtGrip(s,h,xAxis,facing))
  const span=dist(start,end)
  const speed=min(h.speed,8)
  const duration=clamp(span/(3.19+speed*.318),.612,.884)
  const v:Vault={ledge:s,start,end,heading:bearing(start,end),mid:enter/span,
    hand:{x:0,z:0,y:s.top+.041},side:1,rise:height*.641,
    duration,phase:0,exitSpeed:speed}

  const clearance=g.city.grid.query((h.x+end.x)/2,(h.z+end.z)/2,
    abs(end.x-h.x)+1.55,abs(end.z-h.z)+1.55)
  for(const other of clearance){
    if(other===s||other.top<h.y+.19||(other.bottom??0)>h.y+2.54)continue
    if(traceBox(start,end,other,.355)<1)return null
  }
  // Choose the side with room for a supporting palm and the opposite knee.
  const preferred=g.gait.phase<.5?1:-1
  let placed=false
  for(const side of [preferred,-preferred]){
    const grip=translate(door,heading,0,side*.409)
    if(xAxis)grip.x=s.grip.x
    else grip.z=s.grip.z
    const offset=xAxis?grip.z-s.z:grip.x-s.x
    if(abs(offset)>spread-.075)continue
    const knee=translate(at,heading,0,-side*.387)
    if(clearance.some(o=>o!==s&&traceBox(knee,knee,o,.284)===0))continue
    v.hand.x=grip.x
    v.hand.z=grip.z
    v.side=side
    placed=true
    break
  }
  if(!placed)return null

  // Test swept approaches, including where a moving car will be at landing.
  for(const c of g.autos){
    const radius=span+c.model.length*.5+.43+duration*Math.hypot(c.vx,c.vz)
    if(distSq(c,h)>radius*radius)continue
    for(let i=0;i<=12;i++){
      const t=i/12,p=along(start,end,pathFraction(v,t))
      p.x-=c.vx*t*duration;p.z-=c.vz*t*duration
      if(carHit(c,p,.43))return null
    }
  }
  return v
}

function distAtGrip(s:Ledge,h:Point,xAxis:boolean,facing:number){
  return abs(xAxis?s.grip.x-h.x:s.grip.z-h.z)/facing
}

export class Traversal {
  active:Vault|null=null
  hint:Ledge|null=null
  last:Ledge|null=null
  count=0
  private nearby:Solid[]=[]
  reset(){this.active=this.hint=this.last=null}
  find(g:Runner,heading:number){
    const h=g.hero,reach=1.04+.113*min(8,h.speed)
    for(const s of g.city.grid.query(h.x,h.z,reach*2,reach*2,this.nearby)){
      if(!isLedge(s))continue
      const route=plan(g,s,heading,reach)
      if(route)return route
    }
    return null
  }
  guide(g:Game){
    const h=g.hero
    this.hint=!g.ride&&!g.access&&!g.wheel.active&&!g.jobs.locked&&!this.active&&h.grounded&&!h.swimming?
      this.find(g,h.h)?.ledge??null:null
  }
  move(g:Runner,i:Motion,heading:number,dt:number){
    const h=g.hero
    if(!this.active){
      if(!i.jump||!h.grounded||h.swimming)return false
      this.active=this.find(g,heading)
      if(!this.active)return false
      g.cue('hop')
      this.hint=null
    }
    const v=this.active
    const last=v.phase
    const t=v.phase=min(1,v.phase+dt/v.duration)
    const at=along(v.start,v.end,pathFraction(v,t))
    // A car may have changed course since takeoff. Release the grip and
    // finish in normal airborne collision handling if it enters our path.
    for(const c of g.autos)if(carHit(c,at,.336)){
      this.active=null
      h.vy=min(0,h.vy);h.speed=0
      return false
    }
    h.h=v.heading
    h.x=at.x;h.z=at.z
    h.speed=v.exitSpeed
    h.y=mix(v.start.y,v.end.y,t)+v.rise*sin(PI*t)
    h.vy=(v.end.y-v.start.y+v.rise*PI*cos(PI*t))/v.duration
    h.grounded=t===1
    if(last<.379&&t>=.379)g.cue('plant')
    if(t===1){
      h.y=v.end.y;h.vy=0
      this.last=v.ledge;this.count++
      this.active=null
    }
    return true
  }
}
