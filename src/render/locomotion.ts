import * as T from 'three'
import {abs,cos,distSq,max,min,mix,sin,smooth,TAU} from '../core/math'
import type {Game} from '../sim/game'
import {solve} from './rig'
import {vaultPose} from './vault-pose'
import {waterHeight} from '../world/tides'
import {swimPose,swimReach} from '../sim/swim'
import type {Rig} from './rig'

type Frame=Pick<Game,'hero'|'time'|'gait'|'traversal'|'rain'>

const desired=[new T.Vector3(),new T.Vector3()]
const hip=new T.Vector3(),target=new T.Vector3(),pole=new T.Vector3()
const inverse=new T.Quaternion(),ankle=new T.Quaternion(),shoe=new T.Euler(0,0,0,'YXZ')

/** Distance from ankle pivot to the lowest point of the elliptical sole.
 * The pivot is behind the mid-foot, so heel strike differs from toe-off. */
export function soleHeight(pitch:number) {
  return .096*cos(pitch)-.061*sin(pitch)+.134*abs(sin(pitch))
}

function swim({body,head,limbs}:Rig,g:Frame){
  const t=g.hero.stride
  const {motion,lean,twist,roll}=swimPose(t,g.gait.speed)
  const breath=smooth(.26,.97,sin(t))
  body.position.set(0,1.294-.716*cos(lean)+.045*breath+.027*sin(2*t),0)
  body.rotation.set(-lean,twist,roll)
  // Hip buoyancy is damped at the root. A swimmer heading into a steep
  // face rolls onto it sooner at the head, up to 70 cm ahead of the hips.
  // Ease the chest up over the last 6 cm of clearance without flattening
  // the breathing motion or changing the horizontal palm contacts.
  const pivot=head.getWorldPosition(desired[0])
  const lift=waterHeight(pivot,g.time,g.rain)+.037-pivot.y
  if(lift>-.03)body.position.y+=lift>.03?lift:(lift+.03)**2/.12
  inverse.copy(body.quaternion).invert()
  head.rotation.set(.17+motion*.67,motion*breath*.87,-.22*motion*cos(t))
  for(const q of limbs){
    const s=q.s
    // From forward entry to underwater pull, then recover elbow high.
    // Solve relative to each shoulder to avoid a full rotation during a
    // partial transition between the tread and the front crawl.
    const {a,sweep,recovery,reach,rise,side}=swimReach(t,s,motion)
    target.set(side,rise,-reach).applyQuaternion(inverse).add(q.arm.position)
    pole.set(s*(1-.52*recovery),.44+.78*recovery,.36).applyQuaternion(inverse)
    solve(q.arm,q.fore,target,.318,pole)
    q.leg.rotation.set(mix(.28+.43*sweep,-.237+.255*sin(3*a),motion),0,.112*s)
    q.shin.rotation.set(mix(-.82,-.198-.172*cos(3*a),motion),0,0)
    q.foot.rotation.x=-.42
  }
}

export function locomotionPose(rig:Rig,g:Frame){
  const {body,head,limbs}=rig,h=g.hero,walk=g.gait
  if(h.swimming){swim(rig,g);return}
  const live=walk.ready&&distSq(walk.feet[0],h)<2.1
  const air=!h.grounded
  const move=walk.move,run=walk.run,turn=walk.turn
  const breathing=sin(g.time*2.17)
  const stride=walk.phase*TAU
  // The knee leads the ankle earlier as stride length increases.
  const arms=cos(stride+.59+.53*smooth(1.52,3.58,walk.speed)+.13*run)*move
  const squat=walk.landing
  const tuck=air?smooth(.008,.175,walk.air)*smooth(-6.3,-2.2,h.vy):0
  const descend=air?smooth(.48,-4.7,h.vy):0
  const idle=1-move
  const sway=move*sin(stride+.42)
  const roll=.021*sway-.084*turn*move
  const lean=.025+.095*move+.129*run+.316*squat+.105*tuck
  body.rotation.set(-lean,.146*arms+.02*idle*sin(g.time*.78),roll)
  head.rotation.set(lean*.77+.021-.108*squat,.093*idle*sin(g.time*.83)-.121*arms-.239*turn,-roll*.74)
  const bob=sin(stride*2-.56)
  const height=.913+.0038*breathing*idle+move*(-.055+.041*bob+run*(.017+.034*bob))
  const shift=.016*sway+.007*idle*sin(g.time*1.37)
  const ground=live&&!air?walk.floor-h.y:0
  body.position.set(shift,height+ground-.158*squat-.068*tuck,0)
  for(const {s,arm,fore} of limbs){
    const swing=s*arms
    const reach=swing*(.63+.42*run)
    arm.rotation.set(-.151+reach-.177*run+.42*squat,turn*.087,
      s*(.132+.044*move+.134*squat+.026*idle*breathing))
    fore.rotation.set(.295+move*.327+.65*run+.148*swing,-s*(.052+.137*run),-s*.062)
    if(air){
      arm.rotation.x=mix(arm.rotation.x,-s*.82+.15,tuck)
      arm.rotation.z+=s*(.457*tuck+.692*descend)
      fore.rotation.x=mix(fore.rotation.x,.796,tuck)
    }
  }
  if(air){
    for(const {s,leg,shin,foot} of limbs){
      leg.rotation.set(.31+(s>0?1.017:.063)*tuck+descend*.076,0,s*.074)
      shin.rotation.set(-.37-(s>0?.858:1.145)*tuck,0,0)
      foot.rotation.x=-(leg.rotation.x+shin.rotation.x)+lean-.32*tuck
    }
    if(g.traversal.active)vaultPose(rig,h,g.traversal.active)
    return
  }

  // An ankle in stance limits hip height. This avoids extending a leg beyond
  // reach when one shoe remains on the street and the other steps onto a kerb.
  const c=cos(h.h),sn=sin(h.h)
  for(let i=0;i<2;i++){
    const f=walk.feet[i],{s,leg,shin,foot}=limbs[i]
    const at=desired[i]
    if(live){
      const dx=f.x-h.x,dz=f.z-h.z
      at.set(dx*c+dz*sn,f.y-h.y+soleHeight(f.pitch),-dx*sn+dz*c)
    }else at.set(.117*s,.096,-.06*s)
    hip.copy(leg.position).applyQuaternion(body.quaternion)
    const lateral=at.x-hip.x-body.position.x,along=at.z-hip.z
    const reach=-shin.position.y-foot.position.y-.0005
    const limit=at.y-hip.y+Math.sqrt(max(.16,reach*reach-lateral*lateral-along*along))
    body.position.y=min(body.position.y,limit)
  }
  inverse.copy(body.quaternion).invert()
  for(let i=0;i<2;i++){
    const f=walk.feet[i],{s,leg,shin,foot}=limbs[i]
    target.subVectors(desired[i],body.position).applyQuaternion(inverse)
    pole.set(s*.113,0,-1).applyQuaternion(inverse)
    solve(leg,shin,target,-foot.position.y,pole)
    ankle.copy(body.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
    shoe.set(live?f.pitch:0,live?h.h-f.h:-s*.104,0)
    foot.quaternion.setFromEuler(shoe).premultiply(ankle)
  }
}
