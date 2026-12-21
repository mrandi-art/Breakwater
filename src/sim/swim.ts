import {cos,max,mix,PI,sin,smooth,translate} from '../core/math'
import type {Pose} from '../core/math'

export const shoulder={x:.19,y:.481,z:.002}

export function swimPose(t:number,speed:number){
  const motion=smooth(.24,1.96,speed)
  const lean=mix(.19,1.19,motion)
  return {motion,lean,twist:-.061*sin(t),roll:-motion*.418*sin(t)}
}

/** Palm path relative to the shoulder in the swimmer's local forward frame. */
export function swimReach(t:number,s:number,motion:number){
  const a=t+(s<0?PI:0)
  const sweep=sin(a),recovery=max(0,-sweep)
  const reach=mix(.056+.24*sin(t*2),.535*cos(a)+.06*sweep,motion)
  const rise=mix(-.213+.064*cos(2*t),-.073-.423*sweep,motion)
  const side=mix(.453+.054*sin(t*2),.121+.15*recovery-.143*max(0,sweep),motion)
  return {a,sweep,recovery,reach,rise,side:s*side}
}

// Horizontally project the moving shoulder before applying the palm path.
// Keep yaw, roll and lean in the same order as the torso's XYZ Euler.
export function handEntry(h:Pose,t:number,s:number,speed:number){
  const {motion,lean,twist,roll}=swimPose(t,speed)
  const {reach,side}=swimReach(t,s,motion)
  const x=s*shoulder.x*cos(roll)-shoulder.y*sin(roll)
  const y=s*shoulder.x*sin(roll)+shoulder.y*cos(roll)
  const forward=y*sin(lean)+(x*sin(twist)-shoulder.z*cos(twist))*cos(lean)
  return translate(h,h.h,forward+reach,x*cos(twist)+shoulder.z*sin(twist)+side)
}
