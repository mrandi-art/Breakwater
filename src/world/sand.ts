import {clamp,mix,smooth} from '../core/math'
import {WEST_SHORE} from './roads'

export const SEA=-1.05,beachLevel=.13
export const beachXs=[WEST_SHORE-2,WEST_SHORE,-78,-77,-76,-75,-74,-73,-72,-69,-66,-61,-55,-49,-44,-35]
// Continue the sand down below low water. The player starts swimming at
// WEST_SHORE, so this changes only the submerged two metres of beach.
export const sandHeight=(x:number)=>x<=WEST_SHORE?SEA-.86*clamp((WEST_SHORE-x)*.5):mix(beachLevel,SEA,smooth(-44,WEST_SHORE,x))

/** The player walks a smooth slope. Thin cloth, chair feet and pole bases
 * rest on the actual triangles of the visible beach. */
export function sandMeshHeight(x:number){
  for(let i=1;i<beachXs.length;i++){
    const a=beachXs[i-1],b=beachXs[i]
    if(x<=b)return mix(sandHeight(a),sandHeight(b),clamp((x-a)/(b-a)))
  }
  return beachLevel
}
export const slope=(x:number)=>Math.atan((sandMeshHeight(x+1.4)-sandMeshHeight(x-1.4))/2.8)
