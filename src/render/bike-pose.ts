import * as T from 'three'
import {abs,cos,mix,PI,sin,smooth} from '../core/math'
import {handle} from '../world/motorcycles'
import type {Game} from '../sim/game'
import type {Bike} from '../sim/motorcycles'
import type {PlayerMesh} from './people'
import {solve} from './rig'

const inverse=new T.Quaternion(),ankle=new T.Quaternion(),footPose=new T.Euler()
const point=new T.Vector3(),pole=new T.Vector3()

export function forkTurn(b:Bike){
  return b.steer*mix(1,.073,smooth(.8,14,abs(b.speed)))
}

export function bikeFrame(group:T.Group,b:Bike){
  group.position.set(b.x,b.y+.085*(1-cos(b.lean)),b.z)
  group.rotation.set(b.pitch,-b.h,-b.lean,'YXZ')
}

export function bikeCrouch(b:Bike){
  const v=smooth(5,32,abs(b.speed))
  return (b.kind==='sport'?.568+.282*v:.114+.162*v)+.086*Number(b.brake)
}

/** Work directly in chassis coordinates. The peg and grip locations are
 * also used to construct the metalwork, so a change in riding position
 * does not require a matching set of baked arm and leg rotations. */
export function bikePose(rig:PlayerMesh,g:Game,b:Bike){
  const {body,root,head,limbs}=rig,{hero:h,bikes}=g
  const m=b.model,t=bikes.transfer,sport=b.kind==='sport'
  const u=bikes.seat,move=smooth(.07,.81,u),lift=sin(PI*u)
  const approaching=t&&t.elapsed<t.approach
  const turn=forkTurn(b)
  const forward=bikeCrouch(b)+(sport?0:.192*abs(turn))
  const lean=mix(.029,forward,move)+.382*lift
  const bob=.003*sin(g.time*2.1)
  const offset=t&&!approaching?t.side:0
  const stride=approaching?sin(t.elapsed*14.8)*sin(PI*t.elapsed/t.approach):0
  const anchor=t?sin(b.h)*(b.x-t.step.x)-cos(b.h)*(b.z-t.step.z):0
  if(approaching){
    root.position.set(h.x,h.y,h.z)
    root.rotation.set(0,-h.h,0)
  }else bikeFrame(root,b)
  const ground=1-smooth(.32,2.24,abs(b.speed))
  const support=sport?ground*move:0
  const bank=offset*.917*sin(b.lean)*(1-move)
  body.position.set(mix(offset*.917,0,move),mix(.912+bob,m.seat.y+.11,move)+lift*.073,
    mix(approaching?0:anchor,m.seat.z,move))
  // Compensate for the side stand during the first half of the transfer.
  body.position.y+=bank-.021*support
  body.position.x-=.039*support
  body.rotation.set(-lean,-.137*b.steer*move-.26*offset*lift,-.08*b.lean+lift*offset*.149+(1-move)*b.lean)
  head.rotation.set(lean*.874+.031,-b.steer*.268*move-offset*lift*.323,b.lean*.63)
  inverse.copy(body.quaternion).invert()
  for(const q of limbs){
    const s=q.s
    const swing=offset&&offset!==s
    const wave=swing?sin(PI*smooth(.088,.938,u)):0
    const brace=s<0?ground:0
    const peg=m.peg,foot=smooth(swing?.1:.39,swing?.92:1,u)
    const restX=mix(peg.x,sport?.307:.365,brace)
    const restY=mix(peg.y+.128,.098,brace)
    const restZ=mix(peg.z+.079,m.seat.z+.012,brace)
    const reach=s*.121+offset*.917
    point.set(mix(reach,s*restX,foot),mix(.102+.056*Math.max(0,stride*s)+bank,restY,foot),
      mix((approaching?0:anchor)+s*stride*.245,restZ,foot))
    point.y+=wave*(m.seat.y+.083)
    point.z+=wave*.463
    point.x+=wave*s*.162
    point.sub(body.position).applyQuaternion(inverse)
    pole.set(s*(.184+.362*move),.44*move,-1).applyQuaternion(inverse)
    solve(q.leg,q.shin,point,.391,pole)
    ankle.copy(body.quaternion).multiply(q.leg.quaternion).multiply(q.shin.quaternion).invert()
    q.foot.quaternion.copy(ankle).multiply(inverse.setFromEuler(footPose.set(
      foot*(sport?-.214:.104)*(1-brace)-wave*.31,-s*(.076+wave*.42),.138*wave*s)))
    inverse.copy(body.quaternion).invert()

    const grip=handle(b.kind,s,turn)
    const grasp=smooth(swing?.254:.04,swing?.79:.55,u)
    point.set(grip.x,grip.y+.063,grip.z).sub(body.position).applyQuaternion(inverse)
    const inside=sport?0:smooth(.2,1,s*turn)
    pole.set(s*(.653+.523*inside),-.937+.84*inside,.552+inside*1.13).applyQuaternion(inverse)
    q.arm.rotation.set(-.051-s*stride*.402,0,s*.121)
    q.fore.rotation.set(.178,0,0)
    solve(q.arm,q.fore,point,.318,pole,grasp)
    q.hand.handlebar(q,body,m.steer*turn,grasp)
  }
}
