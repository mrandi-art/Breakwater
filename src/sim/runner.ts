import {approach,cos,damp,dampAngle,hypot,max,min,sin} from '../core/math'
import type {Solid} from '../world/spatial'
import {circleVsSolid} from '../world/spatial'
import {openWater} from '../world/roads'
import {waterHeight} from '../world/tides'
import type {Game,Input} from './game'
import {carHit} from './vehicle'

export type Runner=Pick<Game,'city'|'hero'|'gait'|'traversal'|'autos'|'time'|'rain'|'cue'>
export type Motion=Pick<Input,'sprint'|'jump'|'gas'|'brake'|'steer'|'camera'>

/** Shared fixed-step movement for a human player and an autonomous opponent.
 * The caller owns the contact scratch space and handles jobs and interactions. */
export function moveRunner(actor:Runner,i:Motion,dt:number,nearby:Solid[],boost=false) {
  const h=actor.hero
  const forward=i.gas-i.brake, strafe=i.steer
  const amp=min(1,hypot(forward,strafe))
  const speed=h.swimming?(i.sprint?3.7:2):i.sprint?boost?9.1:7.65:3.6
  const target=i.camera+Math.atan2(strafe,forward)
  if(actor.traversal.move(actor,i,amp>.03?target:h.h,dt))return
  if(amp>.03) h.h=dampAngle(h.h,target,14,dt)
  h.speed=approach(h.speed,amp*speed,dt*(h.grounded || h.swimming?22:8))
  const dir=amp>.03 ? target : h.h
  h.x+=sin(dir)*h.speed*dt
  h.z-=cos(dir)*h.speed*dt
  actor.city.bound(h)
  if (i.jump && h.grounded && !h.swimming) {
    h.grounded=false; h.vy=5.95; actor.cue('hop')
  }
  const before=h.swimming
  h.swimming=openWater(h)
  if (h.swimming&&!before) actor.cue('splash')
  let floor=actor.city.ground(h)
  for(const s of actor.city.grid.query(h.x,h.z,.8,.8,nearby)) {
    if(s.bottom!==undefined&&s.bottom>h.y+1.77)continue
    const hit=circleVsSolid(h,.336,s)
    if(!hit)continue
    if(h.y+.28>=s.top){
      if(circleVsSolid(h,.146,s))floor=max(floor,s.top)
      continue
    }
    h.x+=hit.nx*hit.depth;h.z+=hit.nz*hit.depth
  }
  for(const c of actor.autos) {
    const hit=carHit(c,h,.34)
    if (!hit) continue
    if(h.y+.28>=c.y+c.model.height) floor=max(floor,c.y+c.model.height)
    else {h.x+=hit.nx*hit.depth;h.z+=hit.nz*hit.depth}
  }
  if (h.swimming) {
    h.y=damp(h.y,waterHeight(h,actor.time,actor.rain)-1.15,14,dt)
    h.vy=0;h.grounded=false
  } else {
    if(h.grounded && h.y<floor+.24 || before) h.y=floor
    h.vy-=15.6*dt
    h.y+=h.vy*dt
    if(h.y<=floor) {h.y=floor;h.vy=0;h.grounded=true}
    else h.grounded=false
  }
}
