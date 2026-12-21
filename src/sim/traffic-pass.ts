import { abs, cos, distSq, max, min, sin, smooth, translate } from '../core/math'
import type { Point, Pose } from '../core/math'
import { HALF, LANE, lanePose } from '../world/roads'
import type { Road } from '../world/roads'
import { bodySamples, carDisc, carHit, discOffset } from './vehicle'
import type { Vehicle } from './vehicle'

export type Detour = {
  obstacle:Pose
  start:number
  reach:number
  clear:number
  end:number
  offset:number
}

function shoulder(d:Detour,s:number) {
  if(s<d.start||s>=d.end)return 0
  return d.offset*(smooth(d.start,d.reach,s)-smooth(d.clear,d.end,s))
}

export function passingPose(d:Detour,r:Road,reverse:boolean,s:number):Pose {
  const p=lanePose(r,reverse,s,LANE+shoulder(d,s))
  p.h+=Math.atan((shoulder(d,s+.19)-shoulder(d,s-.19))/.38)
  return p
}

/** Fit a pair of smooth lane changes inside the straight, sampling the full
 * swept capsule against parking, opposing traffic and the person on foot. */
export function tryPass(c:Vehicle,r:Road,reverse:boolean,s:number,block:Vehicle|Pose,ahead:number,across:number,autos:Vehicle[],person?:Point):Detour|null{
  const at=s+ahead
  if(s<9||ahead<8.7||at>r.len-21)return null
  const radius=carDisc(c),delta=block.h-c.h
  // The parked helicopter has a rounded cabin between the skids. Its
  // blades are high enough for ordinary road traffic to pass underneath.
  const radiusB='model' in block?carDisc(block):1.23
  const half='model' in block?discOffset(block):1.49
  const width=radius+radiusB+half*abs(sin(delta))+.42
  const front=half*abs(cos(delta))+c.model.length*.5+.94
  const start=max(s,at-19),end=min(at+19,r.len-10)
  const reach=max(start+5,at-front)
  const clear=at+front
  const near=autos.filter(b=>c!==b&&distSq(block,b)<26*26)
  const choices=[across-width,across+width].sort((a,b)=>abs(a)-abs(b))
  for(const offset of choices){
    if(offset < -2*LANE+2.32||offset > HALF-LANE-radius-.28)continue
    if(abs(offset)>.524*min(reach-start,end-clear))continue
    const trial={obstacle:block,start,reach,clear,end,offset}
    let free=true
    for(let q=start;q<=end&&free;q+=.77){
      const sample=passingPose(trial,r,reverse,q)
      for(const section of bodySamples(c)){
        const point=translate(sample,sample.h,discOffset(c)*section)
        if(person&&distSq(point,person)<(radius+.83)**2){free=false;break}
        for(const other of near){
          if(carHit(other,point,radius+.18)){free=false;break}
        }
        if(!free)break
      }
    }
    if(free)return trial
  }
  return null
}
