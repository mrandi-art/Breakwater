import {abs,approach,bearing,clamp,cos,dampAngle,dist,distSq,max,min,PI,sin,translate} from '../../core/math'
import type {Point,Pos} from '../../core/math'
import {footpath} from '../../world/paths'
import {openWater} from '../../world/roads'
import {circleVsSolid} from '../../world/spatial'
import type {Game} from '../game'
import type {Officer,Unit} from '../pursuit'
import type {Report} from './dispatch'
import {carHit} from '../vehicle'
import {pulseStart,trace} from './trace'

export type Intent='follow'|'move'|'watch'|'return'|'search'

/** The prospective pose is also used when deciding whether to leave a
 * blocked position. A bystander between two actors interrupts the exchange. */
export function openView(g:Game,a:Officer,at:Pos=a){
  const h=g.hero
  const hand=pulseStart({...a,...at,h:bearing(at,h)})
  return trace(g,{x:at.x,y:at.y+1.39,z:at.z},hand,a).kind==='air'&&
    trace(g,hand,{x:h.x,y:h.y+1.18,z:h.z},a).actor===h
}

function walkable(g:Game,p:Point){
  return !openWater(p)&&g.city.isFree(p,.42)&&!g.autos.some(v=>carHit(v,p,.42))
}
function door(g:Game,u:Unit,a:Officer){
  const c=u.car
  const sides=[-1,1].map(side=>translate(c,c.h,.33,side*1.54))
  sides.sort((l,r)=>distSq(l,a)-distSq(r,a))
  return sides.find(p=>walkable(g,p))??sides[0]
}
function search(g:Game,u:Unit,a:Officer,last:Point){
  if(!g.law.searching||distSq(a,last)>64&&!a.sweep)return last
  if(!a.sweep||distSq(a,a.sweep)<1||distSq(a.sweep,last)>110){
    a.turn=(a.turn??0)+1
    for(let i=0;i<5;i++){
      const goal=translate(last,u.car.id*2.39+a.turn*1.83+i*1.257,5+(u.car.id%4))
      if(walkable(g,goal)){a.sweep=goal;break}
    }
  }
  return a.sweep??last
}
function sideStep(g:Game,u:Unit,a:Officer,range:number){
  const h=g.hero,side=u.car.id%2?1:-1
  const radius=clamp(range,4.15,8.54)
  const start=bearing(h,a)
  for(const shift of [.4,-.4,.85,-.85,1.36,-1.36]){
    const p=translate(h,start+side*shift,radius)
    if(walkable(g,p)&&openView(g,a,{...p,y:g.city.ground(p)}))return p
  }
  return h
}

function plan(g:Game,u:Unit,a:Officer,last:Report){
  const range=dist(a,g.p)
  let goal:Point
  if((g.roadVehicle&&u.seen&&(range>9||abs(g.roadVehicle.speed)>3.2))||
    (!u.seen&&last.driving&&(last.speed>3.2||a.intent==='return'))){
    a.intent='return'
    goal=door(g,u,a)
  }else if(!u.seen){
    a.intent='search'
    goal=search(g,u,a,last)
  }else{
    a.sweep=undefined
    a.intent='follow'
    goal=g.p
    if(!g.driving&&g.heat>=2&&range>2.55&&range<13){
      if(openView(g,a)){
        if(range<7.8+u.car.id%3)a.intent='watch'
      }else{
        goal=sideStep(g,u,a,range)
        if(goal!==g.hero)a.intent='move'
      }
    }
  }
  a.destination={x:goal.x,z:goal.z}
  a.path.length=0
  a.replan=.29+u.car.id%5*.043
  if(a.intent==='watch'||distSq(a,goal)>48**2)return
  // The city grid contains buildings and street furniture. Supply transient
  // car clearance separately so a door or a kerb doesn't trap a runner.
  const nearby=g.autos.filter(c=>distSq(c,a)<(dist(a,goal)+10)**2&&abs(c.speed)<5)
  const free=(p:Point)=>!nearby.some(c=>carHit(c,p,.37))
  a.path=footpath(g.city,a,goal,.49,6,.368,free).slice(1)
  if(a.path.length>1)a.replan+=.24
}

function separate(a:Officer,from:Point,r:number){
  const len=dist(from,a)
  if(len>=r)return
  const h=len>.0001?bearing(from,a):a.h+PI
  a.x=from.x+sin(h)*r
  a.z=from.z-cos(h)*r
}

export function followOnFoot(g:Game,u:Unit,last:Report,dt:number){
  const a=u.officer!
  a.replan-=dt
  const aim=g.combat.warning?.officer===a
  if(a.replan<=0||!a.destination||!u.seen&&a.intent==='watch'||u.seen&&a.intent==='search')plan(g,u,a,last)
  const stop=aim||a.intent==='watch'
  const goal=a.intent==='follow'&&u.seen?g.p:a.destination!
  while(a.path.length&&distSq(a,a.path[0])<.31**2)a.path.shift()
  const next=stop?g.p:a.path[0]??goal
  const gap=dist(a,goal)
  const finish=a.intent==='follow'?(g.driving?1.6:1.01):.16
  const speed=stop?0:min(4.13+g.heat*.32,max(0,gap-finish)*4.6)
  if(distSq(a,next)>.015)a.h=dampAngle(a.h,bearing(a,next),stop?16:13,dt)
  a.speed=approach(a.speed,speed,dt*(stop?23:14))
  const x=a.x,z=a.z
  a.x+=sin(a.h)*a.speed*dt
  a.z-=cos(a.h)*a.speed*dt
  if(!g.driving)separate(a,g.p,.86)
  for(const other of g.law.units)if(other.officer&&other.officer!==a)separate(a,other.officer,.74)
  for(const v of g.autos){
    const hit=carHit(v,a,.371)
    if(hit){a.x+=hit.nx*hit.depth;a.z+=hit.nz*hit.depth}
  }
  for(const s of g.city.grid.query(a.x,a.z,.77,.77)){
    if((s.bottom??0)>a.y+1.75||s.top<=a.y)continue
    const hit=circleVsSolid(a,.36,s)
    if(hit){a.x+=hit.nx*hit.depth;a.z+=hit.nz*hit.depth}
  }
  if(openWater(a)){a.x=x;a.z=z;a.speed=0}
  a.y=g.city.ground(a)
  a.stride+=Math.hypot(a.x-x,a.z-z)*3.62
  if(a.intent==='return'&&distSq(a,u.car)<2.52**2&&gap<.55){
    u.officer=null;u.out=0
  }
}
