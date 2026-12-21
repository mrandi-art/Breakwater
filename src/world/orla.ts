import {abs,inside,min} from '../core/math'
import type {Point,Pos,Rect} from '../core/math'
import type {Building,City} from './city'
import {traceOverhang} from './spatial'
import type {Solid} from './spatial'

// Building 341 faces west on Luma. In facade coordinates the street is
// positive Z and the viewer's right is positive X. Keep the original lot.
export const orlaId=341
export const door={x:818.8,z:-51.6}
export const atOrla=(u:number,v:number)=>({x:door.x-v,z:door.z+u})
export const orlaRect=(u:number,v:number,width:number,depth:number):Rect=>({...atOrla(u,v),w:depth,d:width})
export const orlaPoint={...atOrla(0,3.2),key:'hotel-orla',name:'Hotel Orla'}
export const lobby=orlaRect(0,-8,26,16)
export const lobbyY=.186,ceiling=5.52,entryWidth=3.64
export const awning={...orlaRect(0,5.08,11,10.36),low:4.06,high:4.82}
export const lift=atOrla(8.56,-15.57)
export const lobbyClock=atOrla(-8.56,-15.31)
export const desk=atOrla(0,-11.44)
export const host=atOrla(1.47,-12.78)
export const portals=[-1,1].map(side=>orlaRect(side*(13+entryWidth/2)*.5,-.11,13-entryWidth/2,.24))
export const trolley=orlaRect(10.89,-9.45,1.86,.88)
export const posts=[-.72,.72].map(u=>atOrla(u,1.15))
export const columns=[-5.15,5.15].flatMap(u=>[.52,6.24].map(v=>atOrla(u,v)))
export const settees=[-1,1].flatMap(side=>[
  {u:side*10.85,v:-5.97,width:1.18,depth:4.02},
  {u:side*8.2,v:-3.15,width:3.51,depth:1.16},
])
export const tables=[-8.31,8.31].map(u=>atOrla(u,-5.99))
export const planters=[-1,1].flatMap(s=>[[s*5.7,-1.45],[s*11.85,-12.42],[s*5.51,-13.12],[s*3.86,1.11]].map(([u,v])=>atOrla(u,v)))
export const inLobby=(p:Point,pad=0)=>inside(p,lobby,pad)

function round(p:Point,d:number,top:number,type:Solid['type']='prop'):Solid{
  return {...p,w:d,d,top,type,round:true}
}

export const lobbyProps:Solid[]=[
  {...orlaRect(0,-11.98,6.88,1.15),top:1.38,type:'prop'},
  ...[-1,1].map(s=>({...orlaRect(s*3.11,-14.25,.66,3.68),top:1.41,type:'prop' as const})),
  round(host,.62,2.02),
  {...trolley,top:2.23,type:'prop'},
  {...orlaRect(-8.56,-15.66,4.4,.85),top:4.85,type:'wall'},
  {...orlaRect(8.56,-15.79,4.35,.42),top:4.7,type:'wall'},
  ...settees.map(s=>({...orlaRect(s.u,s.v,s.width,s.depth),top:1.19,type:'prop' as const})),
  ...tables.map(p=>round(p,1.62,.71)),
  ...planters.map(p=>round(p,1.07,1.79)),
  ...posts.map(p=>round(p,.28,1.24,'bollard')),
  ...columns.map(p=>round(p,.62,awning.low,'wall'))
]

const overDoor={...orlaRect(0,-.05,entryWidth,.48),low:3.6,high:ceiling}
const slab={...lobby,low:-4,high:lobbyY}
// Two storeys of west-facing windows on floor 18, immediately below the crown.
// The real west-facing view looks across lower buildings to the water.
export const towerHeight=66.34
const storey=(towerHeight-ceiling)/19
export const suiteY=ceiling+16*storey,suiteCeiling=ceiling+18*storey
export const suiteWidth=24.89
export const suite=orlaRect(0,-8,suiteWidth,16)
export const suiteDoor=atOrla(8.56,-13.92)
export const bed=orlaRect(-7.33,-11.82,4.12,4.94)
export const listening=orlaRect(8.72,-4.61,3.96,1.02)
export const table=orlaRect(1.57,-6.21,2.81,1.59)
export const couch=orlaRect(1.57,-8.71,4.63,1.201)
export const curtainX=suiteWidth/2
export const bedside=[-10.4,-4.26].map(u=>orlaRect(u,-13.51,1.04,1.18))
export const suitePlants=[atOrla(-11.32,-1.3),atOrla(11.22,-1.31),atOrla(5.49,-14.69)]
export const inSuite=(p:Pos,pad=0)=>p.y>suiteY-2&&p.y<suiteCeiling+1&&inside(p,suite,pad)
export const suiteProps:Solid[]=[
  {...bed,top:.894,type:'prop'},
  {...orlaRect(-2.639,-12.91,.112,4.44),top:suiteCeiling-suiteY,type:'wall'},
  {...orlaRect(-7.33,-14.55,6.2,.42),top:2.85,type:'wall'},
  ...bedside.map(p=>({...p,type:'prop' as const,top:.85})),
  {...listening,top:1.35,type:'prop'},
  {...couch,top:1.025,type:'prop'},
  {...table,top:.55,type:'prop'},
  {...orlaRect(8.56,-15.79,4.35,.42),top:4.7,type:'wall'},
  ...suitePlants.map(p=>({...p,w:1.07,d:1.07,round:true,type:'prop' as const,top:1.52}))
]
export function installSuite(city:City,b:Building){
  // Two slabs and a U-shaped section around the room replace the single
  // upper solid. The lobby and airspace retain their own clearances.
  const lot={x:b.x,z:b.z,w:b.w,d:b.d,type:'wall' as const}
  city.solid({...lot,bottom:ceiling,top:suiteY})
  city.solid({...lot,bottom:suiteCeiling,top:b.h+.4})
  const side=(b.d-suiteWidth)*.5
  const walls=[orlaRect(0,-.074,suiteWidth,.152),orlaRect(0,-(b.w+16)*.5,suiteWidth,b.w-16)]
  for(const s of [-1,1])walls.push(orlaRect(s*(curtainX+side*.5),-b.w*.5,side,b.w))
  for(const p of walls)city.solid({...p,top:suiteCeiling,bottom:suiteY,type:'wall'})
  for(const p of suiteProps)city.solid({...p,bottom:suiteY,top:suiteY+p.top})
}

// The public terrace sits inside the original parapet, above the suite.
export const roofY=towerHeight+.4
export const roof=orlaRect(0,-18.2,46,34)
export const onRoof=(p:Pos,pad=0)=>p.y>roofY-1.8&&inside(p,roof,pad)
export const stage=orlaRect(0,-5.46,4.22,1.31)
// The player's left is the south side when facing west. The two pads
// and the hand solver share the same measured point on the console.
export const stationMark=atOrla(0,-6.52)
export const padU=.278,padV=-5.949,padY=1.245
export const roofLift=orlaRect(8.56,-18.79,7.62,6.42)
export const roofSpeakers=[-4,4].map(u=>atOrla(u,-5.27))
export const roofPalms=[[-20.77,-3.48],[20.77,-3.48],[-17.66,-12.81],[17.66,-12.81],
  [-21.12,-32.36],[21.12,-32.36],[-10.24,-30.72],[10.24,-30.72],[-3.83,-18.36],[3.38,-18.36],
  [5.58,-14.69],[11.55,-14.69]].map(([u,v])=>atOrla(u,v))
export const roofSeats=[-1,1].flatMap(s=>[
  orlaRect(s*14.47,-11.76,4.17,1.18),orlaRect(s*15.82,-31.12,5.38,1.18)
])
export const roofTables=[-1,1].flatMap(s=>[
  atOrla(s*14.47,-9.09),atOrla(s*15.82,-28.58),atOrla(s*18.29,-20.06)
])
export const guests=[
  // u, v, heading, crowd variant. Keep a clear path from the lift.
  [-4.94,-10.72,-1.03,1],[-6.8,-8.94,-1.86,7],[-3.22,-13.8,-1.42,10],
  [5.39,-8.94,-2.39,4],[7.82,-8.44,-2.85,0],[3.21,-13.42,-1.94,9],
  [-12.93,-9.29,-.14,3],[-14.54,-7.64,2.03,6],[15.82,-9.39,.47,8],
  [-18.92,-18.74,-2.83,11],[-16.76,-20.16,.05,2],[17.2,-27.83,-.36,5]
].map(([u,v,h,seed])=>({...atOrla(u,v),h,seed}))
export const roofProps:Solid[]=[
  ...[-1,1].flatMap(s=>[orlaRect(0,-18.2+s*17,46.23,.23),orlaRect(s*23,-18.2,.23,34)]
    .map(p=>({...p,top:3.2,type:'wall' as const}))),
  {...roofLift,top:5.37,type:'wall'},
  {...stage,top:1.25,type:'prop'},
  ...[-1,1].map(s=>({...orlaRect(s*2.75,-5.27,1.22,.29),top:1.34,type:'prop' as const})),
  ...roofSpeakers.map(p=>({...p,w:1.31,d:1.36,top:3.08,type:'wall' as const})),
  ...[-6.46,6.46].map(u=>round(atOrla(u,-3.89),1.02,4.27,'wall')),
  ...roofSeats.map(p=>({...p,top:1.08,type:'prop' as const})),
  ...roofTables.map((p,i)=>round(p,i%3===2?1.49:1.74,i%3===2?1.12:.68)),
  ...roofPalms.map(p=>round(p,1.07,2.02)),
  ...guests.map(p=>round(p,.63,1.82))
]
const roofSlab={...roof,low:towerHeight-1,high:roofY}

const lid={...lobby,low:ceiling,high:suiteY}
const suiteLid={...suite,low:suiteCeiling,high:towerHeight}
export function installOrla(city:City,b:Building){
  // A void in the base, with three load-bearing wings and the original
  // overhead volume. Sight, flight and combat use the same solid heights.
  const half=(b.d-lobby.d)*.5
  for(const side of [-1,1])city.solid({...orlaRect(side*(13+half*.5),-b.w*.5,half,b.w),top:ceiling,type:'wall'})
  city.solid({...orlaRect(0,-(b.w+16)*.5,26,b.w-16),top:ceiling,type:'wall'})
  installSuite(city,b)
  for(const p of roofProps)city.solid({...p,bottom:roofY,top:roofY+p.top})
  for(const p of portals)city.solid({...p,top:ceiling,type:'wall'})
  for(const roof of [awning,overDoor])city.solid({...roof,bottom:roof.low,top:roof.high,type:'wall'})
  for(const prop of lobbyProps)city.solid(prop)
}

export function clipOrla(a:Pos,b:Pos,r:number){
  if(abs(a.x-door.x)>45||abs(a.z-door.z)>30)return 1
  if(a.y>=roofY)return traceOverhang(a,b,roofSlab,r)
  if(a.y>suiteY-1)return min(traceOverhang(a,b,lid,r),traceOverhang(a,b,suiteLid,r))
  return min(traceOverhang(a,b,slab,r),traceOverhang(a,b,lid,r),traceOverhang(a,b,overDoor,r),traceOverhang(a,b,awning,r))
}
