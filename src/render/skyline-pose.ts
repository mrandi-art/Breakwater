import * as T from 'three'
import {abs,angle,cos,dist,PI,sin,smooth,TAU} from '../core/math'
import type {Game} from '../sim/game'
import {atOrla,padU,padV,padY,stationMark} from '../world/orla'
import type {PlayerMesh} from './people'
import {solve} from './rig'

const target=new T.Vector3(),pole=new T.Vector3(),inverse=new T.Quaternion()
const drum=atOrla(padU,padV),bell=atOrla(-padU,padV)

// Preserve the existing planted gait and bind each palm to the actual
// deck in player space. The player can arrive from either end of the stage.
export function playDeck(rig:PlayerMesh,g:Game){
  const r=g.hotel.round,h=g.hero
  if(!r)return
  const {head,body,limbs}=rig
  const facing=1-smooth(.07,.72,abs(angle(h.h+PI/2)))
  const w=facing*(1-smooth(.04,.54,dist(h,stationMark)))*smooth(.06,.55,r.time)*smooth(.01,.25,r.span-r.time)
  if(!w)return
  const beat=TAU*r.time/r.period,bob=cos(beat)
  head.rotation.x+=w*(-.366+.124*bob)
  head.rotation.y+=w*(.12*sin(beat*.5))
  const c=cos(h.h),sn=sin(h.h)
  inverse.copy(body.quaternion).invert()
  for(const q of limbs){
    const left=q.s<0,p=left?drum:bell
    const age=r.time-r.playedAt
    const strike=r.played===(left?'D':'B')?smooth(0,.064,age)*(1-smooth(.09,.28,age)):0
    const dx=p.x-h.x,dz=p.z-h.z
    const lift=(.111+.023*cos(beat+q.s*.73))*(1-strike)
    target.set(dx*c+dz*sn,padY+.042+lift,dz*c-dx*sn+.058*lift)
      .sub(body.position).applyQuaternion(inverse)
    pole.set(q.s*.66,-.72,.48).applyQuaternion(inverse)
    solve(q.arm,q.fore,target,.318,pole,w)
    q.hand.tap(q,body,w)
  }
}
