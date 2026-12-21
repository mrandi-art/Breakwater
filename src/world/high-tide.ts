import {PI,angle,bearing,cos,dist,max,min,project,sin,translate} from '../core/math'
import type {Point} from '../core/math'
import type {Marker} from '../sim/director'

export const tideStart:Marker={key:'tide-start',label:'High Tide',symbol:'H',color:'coral',radius:2.32,x:-11.84,z:114.68}
export const shoreline={x:-11.43,z:119.1,h:-PI/2}
export const gridPlayer={...shoreline,z:120.16}
export const gridRival={...shoreline,z:118.04}
export const shoreSign={x:-12.78,z:113.66}

export type GateKind='court'|'beach'|'buoy'|'finish'
export interface TideGate extends Point{
  kind:GateKind
  label:string
  width:number
  index:number
  h:number
  s:number
  left:Point
  right:Point
}

const layout:[GateKind,number,number,number,string][]=[
  ['court',-26.73,119.1,5,'Court exit'],
  ['beach',-61,119.1,8.44,'Waterline'],
  ['buoy',-96,119.1,7.86,'North turn'],
  ['buoy',-98,100,7.75,'Outer buoy'],
  ['buoy',-96,81,7.86,'Beach turn'],
  ['beach',-69,81,8.44,'Back on sand'],
  ['finish',-43,81,7.64,'Finish']
]
function makeCourse(){
  const points=layout.map(([,x,z])=>({x,z}))
  let s=0
  return layout.map(([kind,x,z,width,label],index):TideGate=>{
    const p=points[index],a=points[index-1]??shoreline,b=points[index+1]
    const arrival=bearing(a,p)
    const h=b?arrival+angle(bearing(p,b)-arrival)*.5:arrival
    s+=dist(a,p)
    return {kind,x,z,width,label,index,h,s,left:translate(p,h,0,-width/2),right:translate(p,h,0,width/2)}
  })
}
export const tideGates=makeCourse()
export const courseLength=tideGates.at(-1)!.s
export const tidePath=[shoreline,...tideGates]
export function throughGate(at:Point,gate:TideGate){
  const dx=at.x-gate.x,dz=at.z-gate.z
  const offset=dx*cos(gate.h)+dz*sin(gate.h)
  const forward=dx*sin(gate.h)-dz*cos(gate.h)
  return Math.abs(offset)<=gate.width*.5+.08&&forward>=-.34&&forward<=1.31
}

/** Interpolate only within the last validated leg. Cutting across the beach
 * never counts as progress through the swim section. */
export function raceMetres(p:Point,next:number){
  const a=tidePath[next],b=tideGates[next]
  if(!b)return courseLength
  const start=tideGates[next-1]?.s??0
  const t=project(a,b,p)
  return min(b.s,max(start,start+t*(b.s-start)))
}
