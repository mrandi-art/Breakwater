import {abs,clamp,dist,distSq,hypot,min,translate} from '../../core/math'
import type {Point,Pose} from '../../core/math'
import {openWater} from '../../world/roads'
import type {Game} from '../game'
import type {Unit} from '../pursuit'
import {setSpeed} from '../vehicle'
import {carInterval} from './trace'

export interface Report extends Pose {
  speed:number
  driving:boolean
  length:number
}

/** A report never references the live hero or car. Only a fresh incident or
 * a visible player refreshes it. Use actual motion when a car is reversing. */
export function remember(g:Game):Report{
  const p=g.p,c=g.roadVehicle,speed=c?hypot(c.vx,c.vz):p.speed
  const h=c&&speed>.8?Math.atan2(c.vx,-c.vz):p.h
  return {x:p.x,z:p.z,h,speed,driving:!!c,length:c?.model.length??0}
}

export function visible(g:Game,u:Unit){
  const p=g.p,a=u.officer??u.car
  const eye=a.y+(u.officer?1.59:1.37)
  const height=p.y+(g.ride?g.ride.model.height*.94:1.55)
  if(g.city.trace(a,p,(height+eye)*.5,.07,true)<.999)return false
  // Traffic can interrupt a sighting. Don't count the observer's occupied
  // car or the target itself as an intervening object.
  const dx=p.x-a.x,dz=p.z-a.z,low=min(eye,height)
  for(const v of g.autos){
    if(v===g.ride||v===u.car&&!u.officer||v.y+v.model.height<low)continue
    if(carInterval(v,a.x,eye,a.z,dx,height-eye,dz)<.999)return false
  }
  return true
}

function clear(g:Game,from:Point,to:Point){
  return !openWater(to)&&g.city.trace(from,to,1.04,1.02)>.997
}

/** The lead car stays close. Support cars aim for staggered positions
 * when there is room, and queue farther back at a standstill. */
export function drivePatrol(g:Game,u:Unit,index:number,last:Report,unseen:number,dt:number){
  const c=u.car
  const observed=u.seen?remember(g):last
  const range=dist(c,observed)
  const {driving,speed,h}=observed
  const spread=index?min(3.25,1.55+.52*index)*(index%2?1:-1):0
  const moving=speed>5
  let goal:Point=observed
  if(!u.seen){
    // Extrapolate briefly from the last observation, then inspect that
    // neighbourhood. Neither the destination nor speed reads a hidden player.
    const advance=min(7,speed*.44)*clamp(1-unseen/1.5)
    const probe=translate(last,h,advance,range<19?spread:0)
    if(clear(g,last,probe))goal=probe
  }else if(moving&&range<70){
    const lead=driving?clamp((speed-4)*(.32+min(2,index)*.19),0,13):min(4.5,speed*.48)
    const probe=translate(observed,h,lead,spread)
    if(clear(g,observed,probe)&&g.city.isFree(probe,1.09))goal=probe
  }else if(index&&range<32){
    const probe=translate(observed,h,0,spread)
    if(clear(g,observed,probe)&&g.city.isFree(probe,1.1))goal=probe
  }
  const direct=distSq(c,goal)<58**2&&clear(g,c,goal)
  const close=driving?(c.model.length+observed.length)*.5+.55:g.heat>=2?8.4:4.2
  const spacing=close+min(index,3)*(driving?3.5:1.8)
  // A tank holds its road position. It has no officer to dismount, so
  // waiting for the player must not trigger the car pilot's jam recovery.
  if(c.service==='tank'&&!driving&&u.seen&&range<spacing+1.1&&abs(c.speed)<.88){
    setSpeed(c,0)
    c.throttle=0
    c.brake=true
    c.pitch=c.roll=0
    return false
  }
  const pace=u.seen?speed:speed*clamp(1-unseen/1.8)
  const top=u.disabled?0:clamp(pace+5.8+range*.17+g.heat*1.43,14.2,min(c.model.maxSpeed,20.7+g.heat*5.07))
  u.pilot.drive(g.city,g.autos,goal,top,dt,{
    breakPost:g.breakPost,direct,arrive:!u.seen?2.45:!driving||pace<7?spacing:0,
    pressure:driving&&u.seen,targetCar:u.seen?g.ride:null
  })
  // Once close to the last reported on-foot position, stop driving and
  // continue around props on foot. Never deploy from a moving patrol.
  return c.service!=='tank'&&!driving&&range<(g.heat>=2?19:14.5)&&abs(c.speed)<3.8&&u.disabled<=0
}
