import {traceOverhang} from './spatial'
import {abs,PI,max,min} from '../core/math'
import type {Point,Pos} from '../core/math'
import type {City} from './city'

// The two entrances line up with the existing north/south park path. Neither
// the grass outside the tiled apron nor the four perimeter walks are fenced.
export const yard={x:242,z:244,w:18.6,d:28,tile:.176}
export const fruitStand={key:'pomelo',name:'Pomelo Yard',x:239.47,z:249}
export const cup={price:6,health:45}
export const gates=[231.8,256.2]
export const stalls=[
  {x:237,z:249,side:1,seed:5,name:'NIA’S FRUIT CUPS',colour:0xde4e27},
  {x:247,z:249,side:-1,seed:8,name:'ISLAND GRILL',colour:0x127c68},
  {x:237,z:239,side:1,seed:3,name:'MINT & LIME',colour:0x187c82},
  {x:247,z:239,side:-1,seed:1,name:'THE CRATE',colour:0xe59b1f},
].map(p=>({...p,yaw:p.side*PI*.5}))

export function inYard(p:Point){
  return abs(p.x-yard.x)<yard.w*.5&&abs(p.z-yard.z)<yard.d*.5
}
export function installYard(city:City){
  for(const p of stalls)city.solid({x:p.x,z:p.z,w:3.58,d:6.14,top:2.52,type:'wall'})
  for(const z of gates)for(const side of [-1,1]){
    city.solid({x:yard.x+side*3.64,z,w:.59,d:.59,top:4.96,type:'wall'})
  }
}

// Check the pitched shades and entrance lintels separately from the counters.
// A street-level camera or pedestrian can still go under the gateway.
const roofs=[
  ...stalls.map(p=>({x:p.x,z:p.z,w:4.52,d:6.59,low:2.37,high:4.05})),
  ...gates.map(z=>({x:yard.x,z,w:8,d:.58,low:3.68,high:5.5})),
]
export function clipYard(a:Pos,b:Pos,r:number){
  if(abs(a.x-yard.x)>38||abs(a.z-yard.z)>43||max(a.y,b.y)<2.37-r)return 1
  let hit=1
  for(const roof of roofs)hit=min(hit,traceOverhang(a,b,roof,r))
  return hit
}
