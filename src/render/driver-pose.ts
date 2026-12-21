import * as T from 'three'
import {abs,cos,PI,sin,smooth} from '../core/math'
import type {CarKind,Vehicle} from '../sim/vehicle'
import type {accessLayout} from '../sim/access'
import type {Limb} from './rig'
import {solve} from './rig'
import {columnPosition} from './vehicle-shape'

type Layout=ReturnType<typeof accessLayout>
const point=new T.Vector3(),pole=new T.Vector3()
const ankle=new T.Quaternion(),inverse=new T.Quaternion(),pitch=new T.Quaternion()
const right=new T.Vector3(1,0,0)

// Use the same suspension pivot and axis order as the full-detail car frame.
// Keep the rig independent of any particular mesh or damage variant.
export function cabinFrame(root:T.Group,c:Vehicle){
  root.position.set(c.x,c.y+.41+c.bounce,c.z)
  root.rotation.set(-c.pitch,-c.h,-c.roll,'YXZ')
  root.translateY(-.41)
}

export function steeringAngle(c:Vehicle){return -c.steer*.934}
export function steeringTilt(kind:CarKind){return kind==='cabrio'?.49:.381}

/** Steering rim plane shared by the arm solver and the finger pose. */
export function rimPose(c:Vehicle,side:number){
  const open=c.kind==='cabrio'
  // Start at nine and three to keep the high hand clear of the speedo.
  // The open car's more steeply raked wheel needs a 3° lift so the lower
  // thumb can still reach the rim at full lock without stretching the arm.
  const grip=open?PI/60:0
  return {angle:(side<0?PI-grip:grip)+steeringAngle(c),tilt:steeringTilt(c.kind),radius:open?.168:.166}
}

export function reachWheel(t:number,outer:boolean){
  return outer?smooth(.892,.995,t):smooth(.756,.930,t)
}

/** Control points relative to the driver's seat. Blend into the same pose at
 * the end of a vehicle transfer, releasing the outside hand from the latch last. */
export function driverLimb(q:Limb,body:T.Group,c:Vehicle,l:Layout,legs=1,hands=1){
  const {s,arm,fore,leg,shin,foot}=q
  inverse.copy(body.quaternion).invert()
  if(legs>0){
    const braking=s>0?(c.brake?1:smooth(1.2,.05,abs(c.speed))):0
    point.set(s*.132-.051*braking,l.sill+.166-l.seatY,-.664+.032*braking)
    pole.set(s*.19,1,-.49).applyQuaternion(inverse)
    solve(leg,shin,point.applyQuaternion(inverse),.391,pole,legs)
    ankle.copy(body.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
    ankle.multiply(pitch.setFromAxisAngle(right,s<0?.126:.091+.114*braking))
    foot.quaternion.slerp(ankle,legs)
  }
  if(hands>0){
    const {angle,radius,tilt}=rimPose(c,s)
    const column=columnPosition(c.kind,l)
    const up=radius*sin(angle)
    point.set(column.x+l.seatX,column.y-l.seatY,column.z-l.seatZ)
    point.x+=radius*cos(angle)
    point.y+=up*cos(tilt)
    point.z+=up*sin(tilt)
    pole.set(s*.64,-.831,.338).applyQuaternion(inverse)
    solve(arm,fore,point.applyQuaternion(inverse),.318,pole,hands)
  }
}
