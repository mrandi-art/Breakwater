import * as T from 'three'
import {abs,cos,mix,PI,sin,smooth} from '../core/math'
import type {Game} from '../sim/game'
import type {Board} from '../sim/surf'
import type {PlayerMesh} from './people'
import {solve} from './rig'

const inv=new T.Quaternion(),ankle=new T.Quaternion(),shoe=new T.Quaternion()
const point=new T.Vector3(),pole=new T.Vector3(),turn=new T.Euler()

export function boardFrame(root:T.Group,b:Board,spin=0){
  root.position.set(b.x,b.y,b.z)
  root.rotation.set(b.pitch,-b.h-spin,b.roll,'YXZ')
}

/** The right leg leads. Both ankles share the pitch and bank of the deck,
 * while the pelvis follows the turn and dips to take up a landing. */
export function surfPose(rig:PlayerMesh,g:Game,b:Board){
  const {body,root,limbs,head}=rig,s=g.surf
  const move=smooth(.05,.89,s.boarding),up=smooth(.38,1,s.boarding)
  const speed=smooth(.4,16,s.speed),lean=s.turn*speed,spin=s.spin
  const tuck=.159*s.lift+.14*sin(s.landing*PI)
  const push=sin(move*PI)
  const sway=sin(g.time*1.49+.47)*.023
  const dip=.796-.078*speed-.069*abs(lean)-tuck+.008*cos(2.46*g.time)
  boardFrame(root,b,spin)
  if(!s.mounted){
    const h=g.hero
    root.position.set(h.x,h.y,h.z)
    root.rotation.set(b.pitch*move,-h.h,b.roll*move,'YXZ')
  }
  body.position.set(.012+.054*lean+.59*sway,mix(.743,dip,up)-.25*push,.019-.051*speed)
  const yaw=.881+.128*lean-.158*s.lift
  const bend=.111+.115*speed+.161*s.lift
  body.rotation.set(-bend-.65*push,yaw*move,.024-.13*lean+sway,'YXZ')
  head.rotation.set(.083+bend*.72+.53*push,-.806*move-.345*lean,.211*lean-b.roll*.49)
  inv.copy(body.quaternion).invert()
  for(const q of limbs){
    const k=q.s,lead=k>0
    const foot=smooth(lead?.04:.22,lead?.81:.95,s.boarding)
    const lift=.22*sin(PI*foot)
    const toe=lead?.774:1.394
    point.set(mix(.118*k,lead?.113:.041,foot),.106+lift,mix(.18,lead?-.282:.364,foot))
    point.sub(body.position).applyQuaternion(inv)
    pole.set(-sin(toe),.203,-cos(toe)-k*.314).applyQuaternion(inv)
    solve(q.leg,q.shin,point,.391,pole)
    ankle.copy(body.quaternion).multiply(q.leg.quaternion).multiply(q.shin.quaternion).invert()
    q.foot.quaternion.copy(ankle).multiply(shoe.setFromEuler(turn.set(-.422*(1-foot),toe*foot,0,'YXZ')))
    // A small counter-swing keeps the leading wrist above the inside rail.
    const liftArm=.142*lean*k+.12*s.lift+.8*sway*k
    const spread=.67+.341*speed+.311*abs(lean)+.043*cos(g.time*1.7+k)
    const swing=.112*sin(g.time*2.37+k)*(.27+.73*speed)
    q.arm.rotation.set((lead?.347:-.057)+swing-.19*lean,0,k*(spread+liftArm-.41*push),'ZXY')
    q.fore.rotation.set(.31+.135*speed+.15*k*lean-.744*swing,0,k*(-.14+.077*cos(g.time*1.39)))
    q.hand.relax(.16+.13*speed)
  }
}
