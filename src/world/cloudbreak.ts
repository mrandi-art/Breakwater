import {abs,bearing,clamp,cos,dist,hypot,mix,mixAngle,sin} from '../core/math'
import type {Pos} from '../core/math'
import {airfields} from './airfields'
import type {Marker} from '../sim/director'

const pad=airfields[0]
export const cloudStart:Marker={x:pad.x,y:4.85,z:pad.z,key:'cloudbreak-start',
  label:'Cloudbreak · Pearl Beach',symbol:'C',color:'gold',radius:5.3}
export const cloudGrid:Pos={x:pad.x,y:25,z:pad.z}
// Y is the target skid altitude. The visual bullseye is at cabin height.
// Cross the western roof gardens, dip into the Cut and climb over Downtown.
const points:Pos[]=[
  {x:3,y:30,z:88},{x:76,y:43,z:5},{x:122,y:52,z:-102},
  {x:244,y:60,z:-160},{x:373,y:69,z:-105},{x:466,y:50,z:14},
  {x:478,y:26,z:169},{x:501,y:56,z:305},{x:624,y:93,z:353},
  {x:722,y:101,z:248},{x:778,y:111,z:122},{x:873,y:90,z:34},
  {x:994,y:63,z:80},{x:1011,y:37,z:188}
]
export const cabinHeight=1.456
export const sweetSpot=6.4
export const ringRadius=14.9
let metres=0
export const cloudGates=points.map((p,i)=>{
  const prev=points[i-1]??cloudGrid,next=points[i+1]
  const incoming=bearing(prev,p),outgoing=next?bearing(p,next):incoming
  const h=mixAngle(incoming,outgoing,.45)
  const leg=dist(prev,p)
  metres+=leg
  return {...p,h,leg,metres,index:i,last:!next,normalX:sin(h),normalZ:-cos(h)}
})
export const cloudLength=metres
export type CloudGate=typeof cloudGates[number]

export function depth(p:Pos,b:CloudGate){
  return (p.x-b.x)*b.normalX+(p.z-b.z)*b.normalZ
}

/** A real plane, crossed from either side. Sweeping the segment avoids a
 * miss when a long frame carries the pilot past an edge of the hoop. */
export function missDistance(a:Pos,b:Pos,gate:CloudGate){
  const near=depth(a,gate),far=depth(b,gate)
  if(near*far>0||abs(near-far)<1e-7)return Infinity
  const t=clamp(near/(near-far)),dx=mix(a.x,b.x,t)-gate.x,dz=mix(a.z,b.z,t)-gate.z
  return hypot(dx,dz,mix(a.y,b.y,t)-gate.y)
}
