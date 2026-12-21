import * as T from 'three'
import {cos,mix,PI,sin,smooth,translate} from '../core/math'
import type {Game} from '../sim/game'
import type {VehicleAccess} from '../sim/access'
import {bodyHeight} from './car-model'
import {solve} from './rig'
import {driverLimb,reachWheel} from './driver-pose'
import type {Rig} from './rig'

const world=new T.Vector3(),relative=new T.Vector3(),pole=new T.Vector3()
const up=new T.Vector3(0,1,0),first=new T.Quaternion(),second=new T.Quaternion()

export function entryPose(rig:Rig,g:Game,a:VehicleAccess) {
  const {body,head,limbs}=rig,c=a.car,l=a.layout
  const seat=a.seat,t=a.pose,side=a.side
  const stoop=smooth(.02,.188,t)*(1-smooth(.22,.375,t))
  const low=smooth(.211,.415,t)*(1-smooth(.527,.764,t))
  const bend=c.kind==='cabrio'?.264:c.kind==='coupe'?.841:c.kind==='suv'||c.kind==='truck'?.493:.687
  const flex=.126*stoop+.18*low
  body.position.set(-side*stoop*.089,mix(.932,l.seatY,seat)-flex, -.031*stoop)
  body.rotation.set(mix(-.033,-.074,seat)-.397*stoop-bend*low,side*stoop*.689,side*stoop*.187-side*.107*low)
  head.rotation.set(.057-.172*stoop+.101*low,-side*.423*a.turn+side*stoop*.592,.076*side*a.turn)
  body.updateWorldMatrix(true,false)
  const toBody=body.matrixWorld.clone().invert()
  const orient=body.getWorldQuaternion(new T.Quaternion()).invert()
  for(const limb of limbs){
    const {s,arm,fore,leg,shin,foot}=limb
    const outer=s===side
    const step=outer?smooth(.445,.717,t):smooth(.255,.562,t)
    const lift=Math.sin(PI*step)
    const start=translate(a.standing,c.h,outer?-.061:.07,s*.116)
    const end=translate(c,c.h,.664-l.seatZ,l.seatX*a.slot+s*.132)
    world.set(mix(start.x,end.x,step),mix(g.city.ground(start)+.102,c.y+l.sill+.166,step)+lift*.244,mix(start.z,end.z,step))
    relative.copy(world).applyMatrix4(toBody)
    pole.set(s*.176,.01,-1)
    solve(leg,shin,relative,.391,pole)
    foot.quaternion.copy(shin.quaternion).invert().multiply(first.copy(leg.quaternion).invert()).multiply(orient)
    foot.quaternion.multiply(second.setFromAxisAngle(up,-c.h-side*.461*lift))
    foot.rotateX(-lift*.228)
    arm.rotation.set(mix(-.149,1.17,seat)+a.turn*.108,0,s*mix(.132,.17,seat)+s*.371*a.turn)
    fore.rotation.set(mix(.32,.893,seat),-s*.29*seat,-s*.055*(1-seat))
    const weight=outer?smooth(.574,.709,t)*(1-smooth(.925,1,t)):smooth(.022,.121,t)*(1-smooth(.327,.509,t))
    if(weight>.001){
      const angle=a.rotation,ax=l.hingeX*side
      const localX=side*(l.w-(outer?.195:-.038))-ax
      const localZ=(l.back-l.front)*(outer?.632:.88)
      const x=ax+localX*cos(angle)+localZ*sin(angle)
      const z=l.front-localX*sin(angle)+localZ*cos(angle)
      const handle=translate(c,c.h,-z,x)
      world.set(handle.x,c.y+bodyHeight(c.kind)-(outer?.183:.132),handle.z)
      relative.copy(world).applyMatrix4(toBody)
      pole.set(s*.34,-.91,.52)
      solve(arm,fore,relative,.318,pole,weight)
    }
    if(t>.734)driverLimb(limb,body,c,l,smooth(.734,.926,t),
      reachWheel(t,outer))
  }
}
