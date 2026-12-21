import {abs,inside,PI} from '../core/math'
import type {Point} from '../core/math'
import type {City} from './city'

// West-facing brick motor works on Tamarind Road. The centre bay can take
// every wheelbase. A car points out of the shop when the work is finished.
export const marlin={
  name:'Marlin Motor Works',key:'marlin',
  marker:{x:204,z:99},
  bay:{x:217.5,z:99,h:-PI*.5},
  approach:{x:213.15,z:99,w:26.3,d:11.7},
  building:{x:221.5,z:99,w:32,d:30.7,h:7.26},
  roof:5.76,
}
export const serviceRooms=[
  {x:221.5,z:87.45,w:32,d:7.6},
  {x:221.5,z:110.55,w:32,d:7.6},
  {x:231.3,z:99,w:12.4,d:15.55},
]
export const workbenches=[
  {x:224.45,z:99,w:1.4,d:12.73,top:1.48},
  {x:217.7,z:91.91,w:11,d:1.34,top:1.63},
  {x:217.7,z:106.09,w:11,d:1.34,top:1.63},
]
export const liftPosts=[
  {x:217.68,z:94.29},{x:217.68,z:103.71},
]
export const entryPosts=[
  {x:205.27,z:92.75},{x:205.27,z:105.25}
]
export const roadsideSign={x:200.23,z:90.92}
export const inBay=(p:Point)=>inside(p,marlin.approach)
export const inDriveway=(p:Point)=>abs(p.x-197)<2.4&&abs(p.z-marlin.bay.z)<5.6

export function installMarlin(city:City){
  for(const r of serviceRooms)city.solid({...r,type:'wall',top:marlin.building.h})
  for(const b of workbenches)city.solid({...b,type:'prop'})
  for(const p of liftPosts)city.solid({...p,w:.46,d:.48,type:'prop',top:4.35})
  for(const p of entryPosts)city.solid({...p,w:.265,d:.265,type:'bollard',top:1.26,round:true})
  city.solid({...roadsideSign,w:.49,d:.49,type:'bollard',top:6.96,round:true})
}
