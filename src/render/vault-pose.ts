import * as T from 'three'
import {abs,cos,max,min,mix,sign,sin,smooth} from '../core/math'
import type {Hero} from '../sim/game'
import type {Vault} from '../sim/vault'
import {solve} from './rig'
import type {Rig} from './rig'

const goal=new T.Vector3(),pole=new T.Vector3(),inverse=new T.Quaternion(),ankle=new T.Quaternion()
const target=new T.Quaternion(),rotation=new T.Euler()
const aim=(x:number,y:number,z:number)=>target.setFromEuler(rotation.set(x,y,z))

/** Layer a one-handed lateral tuck over the normal airborne pose. The
 * supporting hand holds one point on the cap while the pelvis passes it. */
export function vaultPose({body,head,limbs}:Rig,h:Hero,v:Vault){
  const t=v.phase,s=v.side,top=v.ledge.top-h.y
  const over=smooth(.052,.328,t)*(1-smooth(.602,.91,t))
  const axis=v.ledge.w<v.ledge.d
  const normal=sign(axis?v.end.x-v.start.x:v.end.z-v.start.z)
  const plane=(axis?v.ledge.x-h.x:v.ledge.z-h.z)*normal
  const thick=min(v.ledge.w,v.ledge.d)*.5
  const push=sin(t*Math.PI)
  const dx=v.hand.x-h.x,dz=v.hand.z-h.z,c=cos(h.h),sn=sin(h.h)
  const across=dx*c+dz*sn,along=dz*c-dx*sn
  body.position.x=mix(body.position.x,-.126*s,over)
  body.position.y=mix(body.position.y,top+.216+.027*push,over)
  body.position.z=over*.102
  body.quaternion.slerp(aim(-.692+.21*t,s*.126,-s*.835),over)
  head.quaternion.slerp(aim(.367,-s*.178,s*.629),over)
  inverse.copy(body.quaternion).invert()

  for(const {s:side,arm,fore,leg,shin,foot} of limbs){
    const support=side===s
    if(support){
      const hold=smooth(.071,.259,t)*(1-smooth(.58,.832,t))*(1-smooth(.59,.83,abs(along)))
      goal.set(across,v.hand.y-h.y,along).sub(body.position).applyQuaternion(inverse)
      pole.set(s*.826,.053,.49).applyQuaternion(inverse)
      solve(arm,fore,goal,.318,pole,hold)
    }else{
      arm.quaternion.slerp(aim(.754+.457*t,-s*.172,-s*1.227),over)
      fore.quaternion.slerp(aim(.441,0,s*.021),over)
    }
    // Stagger the ankles, keeping the leading sole above the cap until
    // both heels are clear. The free arm counterbalances the lateral kick.
    const tuck=smooth(support?.057:.015,support?.375:.291,t)*(1-smooth(support?.61:.673,support?.91:.962,t))
    const lift=smooth(support?.069:.01,support?.324:.264,t)*(1-smooth(support?.74:.683,support?.971:.901,t))
    const lead=support?.362:-.311
    const x=mix(side*.116,-s*(support?.478:.684),tuck)
    const y=mix(.103,top+(support?.262:.219),lift)
    let z=mix(side*.06*(t<.5?-1:1),lead-.61*(t-.5),tuck)
    // Keep the entire shoe on the near side up to clearance, especially
    // when the player starts pressed against the wall. Then clear the far
    // edge before extending either knee on descent.
    const sideShift=x*normal*(axis?c:sn),facing=abs(axis?sn:c)
    const guard=thick+.234
    if(t<.5)z=mix(max(z,(sideShift-plane+guard)/facing),z,smooth(.954,1,lift))
    else z=mix(min(z,(sideShift-plane-guard)/facing),z,smooth(.954,1,lift))
    goal.set(x,y,z).sub(body.position).applyQuaternion(inverse)
    const avoid=smooth(.817,.336,plane-thick)*(1-smooth(.23,.379,t))
    const tangent=normal*(axis?c:sn)
    pole.set(mix(side*.113-s*.37*tuck,side*facing-.16*tangent,avoid),.886*tuck,
      mix(-1+.286*tuck,side*tangent+.16*facing,avoid)).applyQuaternion(inverse)
    solve(leg,shin,goal,.391,pole)
    ankle.copy(body.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
    ankle.multiply(aim(tuck*(support?-.163:.172),s*.38*tuck,-s*.261*tuck))
    foot.quaternion.copy(ankle)
  }
}
