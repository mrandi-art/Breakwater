import {footpath} from '../world/paths'
import { abs, project, approach, bearing, cos, dampAngle, dist, distSq, max, min, mix, mod, PI, Random, sin, translate } from '../core/math'
import type { Point, Pose, Rect } from '../core/math'
import {PIER_Z} from '../world/pier'
import type { City } from '../world/city'
import type { Vehicle,RoadBody } from './vehicle'
import type { Falls } from './action/falls'
import { carHit } from './vehicle'
import { circleVsSolid } from '../world/spatial'
import type { Solid } from '../world/spatial'

export interface Walker extends Pose {
  id: number
  seed: number
  y: number
  speed: number
  stride: number
  block: Rect
  s: number
  side: number
  cruise: number
  dir: number
  panic: number
  idle: number
  escape?: Point[]
  yielding?: boolean
  blocked?: number
}
function followBlock(r: Rect, side: number, s: number, dir: number): Pose {
  const w = r.w-2*side, d = r.d-2*side
  let q = mod(s,2*(w+d))
  const x0 = r.x-w*.5, z0=r.z-d*.5
  const h0=dir<0?PI:0
  if (q<d) return {x:x0,z:z0+d-q,h:h0}
  q-=d
  if (q<w) return {x:x0+q,z:z0,h:h0+PI*.5}
  q-=w
  if (q<d) return {x:x0+w,z:z0+q,h:h0+PI}
  q-=d
  return {x:x0+w-q,z:z0+d,h:h0-PI*.5}
}

export class FootTraffic {
  people: Walker[]=[]
  rng=new Random(1051)
  private candidates: Solid[] = []
  private arrivals: Walker[]=[]
  private vacancies:Pick<Walker,'block'|'s'|'side'|'x'|'z'>[]=[]
  private nextId=0
  private readonly beach = { x:-20, z:28, w:21, d:1134 }
  constructor(readonly city: City) {
    for (const b of city.blocks) {
      const n = this.rng.int(4, b.i===0?14:9)
      for(let i=0;i<n;i++) this.spawn(b)
    }
    const beach = this.beach
    for(let i=0;i<65;i++) this.spawn(beach)
    const start = city.blocks.find(b=>b.i===0&&b.j===5)!
    for(const s of [18, 34, 36, 57, 76, 91]) this.spawn(start,s)
    const boardwalk={x:-65,z:PIER_Z,w:105,d:11.32}
    const plaza={x:-117,z:PIER_Z,w:31.5,d:28.91}
    const promenade={x:-130,z:PIER_Z,w:60,d:59.8}
    for(const s of [12,43,88,107,138,160,183,195])this.spawn(boardwalk,s)
    for(const s of [17,29,36,54,76,81,85])this.spawn(plaza,s)
    for(const s of [7,30,66,85,109,137,149,169])this.spawn(promenade,s)
  }
  spawn(r: Rect, s=this.rng.range(0, (r.w+r.d-14)*2),spacing?:number) {
    const g = this.rng
    const dir = g.chance(.5)?1:-1, side = spacing??g.range(2.7,4.5)
    const pose = followBlock(r,side,s,dir)
    const cruise = g.range(.85,1.68)
    this.nextId=max(this.nextId,this.people.length)
    const w: Walker={ id:this.nextId++,seed:g.int(0,1000000), ...pose, y:this.city.ground(pose),speed:cruise,stride:g.range(0,6),block:r,s,side,cruise,dir,panic:0,idle:g.chance(.18)?g.range(1,11):0 }
    this.people.push(w)
    return w
  }
  retire(a:Walker){
    const index=this.people.indexOf(a)
    if(index<0)return
    this.nextId=max(this.nextId,this.people.length)
    this.people.splice(index,1)
    const arrival=this.arrivals.indexOf(a)
    if(arrival>=0)this.arrivals.splice(arrival,1)
    else this.vacancies.push({block:a.block,s:a.s,side:a.side,x:a.x,z:a.z})
  }
  /** Give a displaced driver a route out through a gap in the parked cars.
   * Joining a regular perimeter at the end keeps the same actor on the street. */
  disembark(seed:number,start:Point,h:number,autos:Vehicle[],calm=false){
    const aim=translate(start,h,9)
    const side=3.39
    const targets:{block:Rect;s:number;score:number;goal:Point}[]=[]
    const nearby=autos.filter(c=>distSq(c,start)<28**2&&(c.role==='parked'||c.role==='player'))
    const free=(p:Point)=>!nearby.some(c=>carHit(c,p,.43))
    for(const block of [...this.city.blocks,this.beach]){
      const w=block.w-2*side,d=block.d-2*side
      if(abs(aim.x-block.x)>w*.5+98||abs(aim.z-block.z)>d*.5+98)continue
      for(const [from,length] of [[0,d],[d,w],[d+w,d],[2*d+w,w]]){
        const a=followBlock(block,side,from,1),b=followBlock(block,side,from+length,1)
        const offset=from+project(a,b,aim)*length
        for(const s of [offset,offset+4,offset-4]){
          const goal=followBlock(block,side,s,1)
          if(this.city.isFree(goal,.42))targets.push({block,s,goal,score:distSq(aim,goal)+.16*distSq(start,goal)})
        }
      }
    }
    targets.sort((a,b)=>a.score-b.score)
    let best=targets[0]
    let route:Point[]=[]
    for(const t of targets.slice(0,5)){
      route=footpath(this.city,start,t.goal,.54,6,.387,free)
      if(route.length){best=t;break}
    }
    if(!best)return
    // Recycle an off-screen arrival on long sessions, preserving the normal
    // pavement crowd and keeping people in view after the car pulls away.
    let a=this.arrivals.length>=12?this.arrivals.find(p=>distSq(p,start)>160**2):undefined
    if(!a){
      a=this.spawn(best.block,best.s)
      this.arrivals.push(a)
    }
    Object.assign(a,{x:start.x,z:start.z,block:best.block,s:best.s,side,y:this.city.ground(start),h,seed,panic:calm?0:3.95,idle:0,speed:1.46})
    a.escape=route.length?route.slice(1):[best.goal]
  }
  /** A stopped car can now cover the spot the pedestrian was walking on.
   * Preserve a driver's remaining waypoints or join the same block a little
   * farther along, only accepting paths which actually reach their goal. */
  rejoin(a:Walker,start:Point,autos:Vehicle[]){
    const cars=autos.filter(c=>distSq(c,a)<18**2)
    const clear=(p:Point)=>!cars.some(c=>carHit(c,p,.43))
    const route=(goal:Point)=>{
      if(!clear(goal)||!this.city.isFree(goal,.36))return
      const path=footpath(this.city,a,goal,.43,5,.36,clear)
      if(path.length>1&&distSq(path[path.length-1],goal)<.015)return path.slice(1)
    }
    a.panic=2.7;a.idle=0;a.blocked=0;a.yielding=true
    if(a.escape?.length){
      for(let i=0;i<a.escape.length;i++){
        const path=route(a.escape[i])
        if(path){a.escape=[...path,...a.escape.slice(i+1)];return}
      }
    }
    const local=distSq(start,followBlock(a.block,a.side,a.s,a.dir))<12**2
    for(const offset of [0,1.2,2.4,4,6,9]){
      const s=a.s+offset*a.dir
      const goal=local?followBlock(a.block,a.side,s,a.dir):translate(start,a.h,offset)
      const path=route(goal)
      if(path){a.escape=path;a.s=s;return}
    }
    a.escape=[{x:start.x,z:start.z}]
  }
  step(dt: number, p: Point, vehicle: RoadBody | null, honk: boolean,autos:Vehicle[]=[],fallen?:Falls,bikes:RoadBody[]=[]) {
    // Restore the street population with a new identity only after both
    // the incident and the original walking route are out of sight.
    for(let i=this.vacancies.length-1;i>=0;i--){
      const v=this.vacancies[i]
      if(distSq(v,p)<160**2||distSq(followBlock(v.block,v.side,v.s,1),p)<160**2)continue
      this.spawn(v.block,v.s,v.side)
      this.vacancies.splice(i,1)
    }
    const nearby:RoadBody[]=autos.filter(c=>distSq(c,p)<36*36)
    for(const b of bikes)if(distSq(b,p)<36*36)nearby.push(b)
    for(const a of this.people) {
      const d2=distSq(a,p)
      if(d2>140*140||fallen?.has(a)) continue
      a.panic=max(0,a.panic-dt)
      a.idle=max(0,a.idle-dt)
      if (!a.escape&&vehicle && d2<13*13 && (honk || abs(vehicle.speed)>4 && d2<75 || d2<10)) {
        a.panic=1.7
        const f = (a.x-p.x)*sin(a.h)-(a.z-p.z)*cos(a.h)
        if(f<-.3) a.dir *= -1
      }
      a.speed=approach(a.speed, a.panic>0?4.8:a.idle>0?0:a.cruise,dt*6)
      const joining=a.blocked!==undefined?a.escape?.[0]:undefined
      const gapBefore=joining?dist(a,joining):0
      if(a.escape?.length){
        const target=a.escape[0]
        a.h=dampAngle(a.h,bearing(a,target),14,dt)
        const gap=dist(a,target)
        const t=min(1,a.speed*dt/max(.001,gap))
        a.x=mix(a.x,target.x,t);a.z=mix(a.z,target.z,t)
        if(gap<(joining ? .08 : .16))a.escape.shift()
        if(!a.escape.length){a.escape=undefined;a.blocked=undefined}
      }else{
        if(!a.yielding)a.s+=a.dir*a.speed*dt
        const target=followBlock(a.block,a.side,a.s,a.dir)
        fallen?.detour(target,a.y)
        if(a.yielding&&distSq(a,target)>.01){
          const t=min(1,max(1.2,a.speed)*dt/dist(a,target))
          a.x=mix(a.x,target.x,t);a.z=mix(a.z,target.z,t)
          a.h=dampAngle(a.h,bearing(a,target),9,dt)
        }else{
          a.yielding=false
          a.h=dampAngle(a.h,target.h,9,dt)
          a.x=target.x; a.z=target.z
        }
      }
      if(fallen?.giveRoom(a))a.yielding=true
      if(d2<32*32)for(const other of nearby){
        const hit=carHit(other,a,.415)
        if(hit){a.x+=hit.nx*hit.depth;a.z+=hit.nz*hit.depth}
      }
      if(!vehicle&&d2<.7){
        const d=dist(a,p)
        if(d) { a.x=p.x+(a.x-p.x)/d*.84; a.z=p.z+(a.z-p.z)/d*.84 }
      }
      for (const s of this.city.grid.query(a.x,a.z,.7,.7,this.candidates)) {
        if(s.bottom!==undefined&&s.bottom>a.y+1.82)continue
        const hit=circleVsSolid(a,.33,s)
        if(hit) {a.x+=hit.nx*hit.depth;a.z+=hit.nz*hit.depth}
      }
      a.y=this.city.ground(a)
      a.stride+=a.speed*dt*4.8
      if(a.blocked!==undefined&&joining&&a.escape?.[0]===joining){
        a.blocked=gapBefore-dist(a,joining)<.004?a.blocked+dt:0
        if(a.blocked>.55)this.rejoin(a,a,autos)
      }
    }
  }
}
