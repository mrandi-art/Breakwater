import {clamp,cos,distSq,mix,mixAngle,sin,translate} from '../../core/math'
import type {Point,Pose} from '../../core/math'
import {openWater} from '../../world/roads'
import {circleVsSolid} from '../../world/spatial'
import type {Game} from '../game'
import {carHit} from '../vehicle'
import type {Ragdoll} from './ragdoll'

function clear(g:Game,p:Point,r:number,height:number){
  if(openWater(p))return false
  const y=g.city.ground(p,height)
  for(const s of g.city.grid.query(p.x,p.z,r*2,r*2)){
    // A tread is narrower than shoulder clearance. The next riser needs
    // toe clearance only. Keep the full radius against handrails and walls.
    const clearance=s.riser&&s.top<=y+.18 ? .155 : r
    if(s.top>y&&(s.bottom??-Infinity)<y+1.82&&circleVsSolid(p,clearance,s))return false
  }
  return !g.autos.some(c=>carHit(c,p,r))&&
    !g.bikes.all.some(b=>distSq(p,b)<6&&carHit(b,p,r))
}

function footing(g:Game,body:Ragdoll,origin:Point):Point{
  const a=body.actor
  const free=(p:Point)=>clear(g,p,.45,a.y)&&
    (g.driving||a===g.hero||distSq(p,g.hero)>.85**2)&&
    !g.falls.reserved(p,body)&&
    !g.crowd.people.some(b=>b!==a&&distSq(b,p)<.74**2)&&
    !g.law.units.some(u=>u.officer&&u.officer!==a&&distSq(u.officer,p)<.74**2)
  if(free(origin)&&g.city.trace(a,origin,a.y+.5,.04)===1)return origin
  // When the hips have settled against a riser, slide to the middle of
  // the same tread before searching the levels above and below.
  for(const s of g.city.grid.at(origin)){
    if(!s.riser||Math.abs(origin.x-s.x)>s.w*.5||Math.abs(origin.z-s.z)>s.d*.5)continue
    const margin=Math.max(0,s.d*.5-.53)
    for(const z of [clamp(origin.z,s.z-margin,s.z+margin),s.z]){
      const p={x:s.x,z}
      if(free(p)&&g.city.trace(a,p,a.y+.5,.04)===1)return p
    }
  }
  // Search toward the approach side first. Do not stand up across a wall
  // or in the next room just because that cell happens to be unoccupied.
  const start=Math.atan2(body.start.x-a.x,a.z-body.start.z)
  for(const d of [.22,.4,.64,.9,1.26,1.75,2.35,3.1]){
    for(let i=0;i<16;i++){
      const p=translate(origin,start+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/8,d)
      if(free(p)&&g.city.trace(a,p,a.y+.5,.04)===1)return p
    }
  }
  return clear(g,body.start,.416,a.y)?body.start:{x:a.x,z:a.z}
}

/** Plan once at the beginning of the rise, then re-check moving obstructions.
 * Interpolation happens on the simulation clock, independent of render rate. */
export class Footing {
  private from:Pose
  private fromY:number
  goal:Point
  private h:number
  private progress=0
  constructor(g:Game,body:Ragdoll){
    const {x,z,h}=body.actor
    this.from={x,z,h}
    this.fromY=body.actor.y
    this.h=body.mode==='stumble'?h:body.facing
    let aim:Point=this.from
    if(body.mode==='stumble'){
      aim=translate(this.from,body.heading,.49)
      // Take a second balancing step sideways if a slow bumper keeps coming.
      for(const c of g.autos){
        if(!carHit(c,{x:aim.x-c.vx*.34,z:aim.z-c.vz*.34},.45))continue
        const side=(x-c.x)*cos(c.h)+(z-c.z)*sin(c.h)
        aim=translate(aim,c.h,0,(side<0?-1:1)*(c.model.width*.5+.55)-side)
        break
      }
    }
    this.goal=footing(g,body,aim)
  }
  update(g:Game,body:Ragdoll){
    const a=body.actor
    const progress=body.mode==='stumble'?1-(1-Math.min(1,body.age/.4))**2:body.rise
    if(!clear(g,this.goal,.415,a.y)){
      this.from={x:a.x,z:a.z,h:a.h}
      this.fromY=a.y
      this.goal=footing(g,body,this.from)
      this.progress=progress
    }
    const t=progress===1?1:(progress-this.progress)/(1-this.progress)
    a.x=mix(this.from.x,this.goal.x,t)
    a.z=mix(this.from.z,this.goal.z,t)
    a.h=mixAngle(this.from.h,this.h,t)
    // Complete a small change in elevation over the rise animation,
    // including the lip at the bottom of a staircase or a kerb.
    const top=g.city.ground(this.goal,a.y)
    a.y=t>=1?top:Math.abs(top-this.fromY)<=.18?mix(this.fromY,top,t):g.city.ground(a)
  }
}
