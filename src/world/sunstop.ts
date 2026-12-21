import type {Point, Rect} from '../core/math'
import { inside } from '../core/math'
import type {City} from './city'

/** The shop is part of the street scene. Front glass faces west. All coordinates
 * here are world metres so render, collisions, GPS and the job share a floor plan. */
export const floorPlan={x:33,z:7,w:18,d:23}
export const shop={
  sign:{x:10.63,z:16.98},curb:{x:6.24,z:11.5},
  door:{x:24,z:7},rear:{x:42,z:14},
  till:{x:27.93,z:11.59},clerk:{x:30.3,z:12.253},
  bag:{x:28.15,z:9.54},service:{x:36,z:14},
  office:{x:39,z:4},player:{x:39.03,z:-2.45},
  cooler:{x:34.92,z:6.5},coffee:{x:32,z:16.75},
  pump:{x:16.08,z:6.7},
} as const

export interface Piece extends Rect {height:number}
export const walls:Piece[]=[
  {x:33,z:-4.5,w:18.24,d:.26,height:3.87},
  {x:33,z:18.5,w:18.24,d:.26,height:3.87},
  {x:42,z:4.22,w:.24,d:17.64,height:3.87},
  {x:42,z:16.72,w:.24,d:3.61,height:3.87},
  {x:36,z:4.18,w:.21,d:17.36,height:3.87},
  {x:36,z:16.79,w:.21,d:3.48,height:3.87},
  {x:37.02,z:4,w:2.03,d:.19,height:3.87},
  {x:40.97,z:4,w:2.07,d:.19,height:3.87},
  {x:24,z:-3.6,w:.2,d:1.8,height:3.87},
  {x:24,z:17.6,w:.2,d:1.8,height:3.87},
]
export const windows:Piece[]=[
  {x:24,z:1.485,w:.11,d:8.37,height:3.26},
  {x:24,z:12.515,w:.11,d:8.37,height:3.26},
]
export const aisles:Piece[]=[-1.56,1.42,4.47].map((z,i)=>({x:30.12,z,w:5.42,d:.91,height:i===2?1.44:1.63}))
export const coldCase={x:35.46,z:3.03,w:.92,d:13.86,height:2.43}
export const hotCase={x:30.5,z:17.8,w:7.3,d:1.01,height:1.15}
export const counter:Piece[]=[
  {x:29.09,z:11.38,w:.99,d:4.73,height:1.017},
  {x:30.62,z:13.42,w:2.13,d:.65,height:1.017},
  {x:32.07,z:11.5,w:.6,d:4.84,height:2.01},
]
export const racks:Piece[]=[
  {x:41.31,z:8.27,w:.98,d:5.49,height:2.3},
  {x:38.97,z:17.83,w:5.47,d:.92,height:2.21},
  {x:36.73,z:8.58,w:.91,d:5.68,height:1.44},
]
export const desks:Piece[]=[
  {x:39.04,z:-3.78,w:4.68,d:.96,height:.83},
  {x:41.49,z:-.25,w:.67,d:3.31,height:1.61},
  {x:36.65,z:.14,w:.86,d:3.2,height:1.12},
]
export const pumps:Piece[]=[2.3,11.07].map(z=>({x:shop.pump.x,z,w:1.06,d:3.1,height:1.99}))
export const frontPosts=[4.07,6.1,7.9,9.93,14.91,-.99].map(z=>({x:22.7,z}))
export function inShop(p:Point,margin=0){return inside(p,floorPlan,margin)}
export function storeZone(p:Point) {
  if(!inShop(p))return null
  if(p.x<36)return 'Sunstop Market'
  if(p.z>4)return 'Stockroom'
  return 'Office'
}

export function installMarket(city:City){
  for(const part of [...walls,...windows])city.solid({...part,top:part.height+.16,type:'wall'})
  for(const part of [...aisles,...counter,coldCase,hotCase,...racks,...desks,...pumps])city.solid({...part,top:part.height+.16,type:'prop'})
  for(const p of frontPosts)city.solid({...p,w:.206,d:.206,top:1.2,round:true,type:'bollard'})
  city.solid({...shop.sign,w:.55,d:.55,top:6.28,round:true,type:'bollard'})
  city.solid({...shop.clerk,w:.56,d:.56,top:1.89,round:true,type:'prop'})
  for(const z of [13.17,14.85])city.solid({x:42.87,z,w:.21,d:.21,top:1.24,type:'bollard',round:true})
}
