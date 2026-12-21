import * as T from 'three'
import {abs,clamp,mix,PI,sin,smooth} from '../core/math'
import {airframe} from '../world/airfields'
import type {Flight} from '../sim/flight'
import type {Game} from '../sim/game'
import type {PlayerMesh} from './people'
import {solve} from './rig'

export function aircraftFrame(root:T.Group,f:Flight){
  root.position.set(f.x,f.y+1.327,f.z)
  root.rotation.set(f.pitch,-f.h,-f.bank,'YXZ')
  root.translateY(-1.327)
}
export function gripPosition(f:Flight,d:number,s:number,v:T.Vector3){
  const control=d===s
  const x=d*airframe.seat.x+s*(control?.124:.209)
  return v.set(x+(control?f.bank*.092:0),control?1.214:1.141+clamp(f.vy/17,-1,1)*.057,
    control?-1.212+f.pitch*.182:-1.057)
}

const inverse=new T.Quaternion(),ankle=new T.Quaternion()
const at=new T.Vector3(),guide=new T.Vector3()
const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.197)

/** The tour ship is dual-control. Keep the pilot on the side they entered. */
export function pilotPose(rig:PlayerMesh,g:Game){
  const {root,body,head,limbs}=rig,{hero:h,flight:f}=g
  const d=f.pilotSide,spec=airframe.seat,t=f.boarding,u=f.seat
  const walk=t&&t.elapsed<t.walk
  const stride=walk?sin(t.elapsed*14.55)*sin(PI*t.elapsed/t.walk):0
  const w=smooth(.206,.768,u),lift=sin(PI*w)
  if(walk){
    root.position.set(h.x,h.y,h.z)
    root.rotation.set(0,-h.h,0,'YXZ')
  }else aircraftFrame(root,f)
  body.position.set(walk?0:mix(1.723*tSide(f),spec.x*d,w),
    mix(.916+.011*abs(stride),spec.y+.084,w)+lift*.193,
    walk?0:mix(-.844,spec.z,w))
  body.rotation.set(.053*w-.225*lift,walk?0:tSide(f)*1.22*(1-w),-.109*lift*d)
  head.rotation.set(-.061*lift+.036*w,-.135*f.yawRate+.41*d*lift,.47*f.bank)
  const inv=inverse.copy(body.quaternion).invert()
  for(const q of limbs){
    const s=q.s
    const out=tSide(f)
    const step=smooth(s===out?.381:.165,s===out?.832:.573,u)
    const hop=sin(PI*step)
    at.set(walk?s*.115:mix(out*1.719+s*.059,d*spec.x+s*.141,step),
      mix(.102+.051*Math.max(0,stride*s),.818,step)+.196*hop,
      walk?s*stride*.217:mix(-.844+s*out*.109,-1.505,step))
    at.sub(body.position).applyQuaternion(inv)
    guide.set(s*.27,1,-.4).applyQuaternion(inv)
    solve(q.leg,q.shin,at,.391,guide)
    ankle.copy(body.quaternion).multiply(q.leg.quaternion).multiply(q.shin.quaternion).invert()
    q.foot.quaternion.copy(ankle).slerp(ankle.multiply(tilt),step)
    const grab=smooth(.491,.91,u)
    gripPosition(f,d,s,at)
    at.y+=.063
    at.sub(body.position).applyQuaternion(inv)
    q.arm.rotation.set(-.051-s*stride*.403,0,s*(.134+lift*.43))
    q.fore.rotation.set(.188+lift*.24,0,0)
    guide.set(s*.688,-.831,.45).applyQuaternion(inv)
    solve(q.arm,q.fore,at,.318,guide,grab)
    q.hand.handlebar(q,body,0,grab)
  }
}
function tSide(f:Flight){return f.boarding?.side??f.pilotSide}
