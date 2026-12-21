import {traceOverhang} from './spatial'
import {PI,abs,cos,dist,hypot,inside,sin,translate,min,max,project} from '../core/math'
import type {Point,Pos} from '../core/math'
import type {City} from './city'
import type {Ledge} from './court'
import type {Marker} from '../sim/director'

// A bib mat between the timing arches lets arrivals from either side
// of Dean Road queue for the same starting blocks. Keep the original pin.
export const bibMat={x:144.38,z:393.7,w:5.76,d:3.28}
const pin={x:139,z:393}
// The Director uses a strict distance check before calling action().
// Enclose all four corners, then test the actual painted area below.
const radius=hypot(abs(bibMat.x-pin.x)+bibMat.w*.5,abs(bibMat.z-pin.z)+bibMat.d*.5)+.01
export const cutStart:Marker={...pin,key:'cut-start',label:'Cut Through',symbol:'C',color:'coral',radius}
export const canRegister=(p:Point)=>dist(p,pin)<2.85||inside(p,bibMat)
export const blocks={x:139,z:394,h:PI}
function gate(number:number,x:number,z:number,h:number,width:number,label:string){
  const p={x,z}
  return {number,...p,h,width,label,left:translate(p,h,0,-width*.5),right:translate(p,h,0,width*.5)}
}
export const startArch=gate(0,139,391.7,PI,7.36,'Start')
export const cutGates=[
  gate(1,139,408,PI,7.7,'Warm-up'),
  gate(2,139,428,PI,7.32,'Vault lane'),
  gate(3,139,441,PI,9.6,'Rejoin'),
  gate(4,139,460,PI*.75,8.5,'Left turn'),
  gate(5,164.5,461,PI*.25,8.5,'Barrels'),
  gate(6,164.5,442,-PI*.125,7.6,'Bank left'),
  gate(7,149,430,-PI*.15,6.22,'Home straight'),
  gate(8,149,397,0,7.6,'Finish')
]
export const detour=gate(2,119,424,PI,8.8,'Bypass')
export const easyLine=[cutGates[0],{x:121,z:415},detour,{x:120,z:435},{x:126,z:441},{x:131,z:438.8},cutGates[2]]
export const fastLine=[blocks,...cutGates.slice(0,3),{x:141.6,z:447},{x:136.4,z:453},cutGates[3],
  {x:144,z:461},...cutGates.slice(4)]
export type CutGate=typeof detour
export function insideGate(p:Point,gate:CutGate){
  const x=p.x-gate.x,z=p.z-gate.z
  return abs(x*sin(gate.h)-z*cos(gate.h))<1.21&&abs(x*cos(gate.h)+z*sin(gate.h))<gate.width/2-.15
}

function jump(x:number,z:number,w:number,d:number,top:number,style:Ledge['style']):Ledge{
  return {x,z,w,d,top,type:'rail',style,grip:{x,z}}
}
export const cutJumps=[
  jump(139,402,5.21,.407,.946,'wall'),
  jump(139,416,8.96,.128,1.133,'bars'),
  jump(139,424,8.96,.44,1.237,'wall'),
  jump(139,432,8.96,.109,1.277,'bars'),
  jump(150,461,.45,5.4,1.156,'wall'),
  jump(149,419,5.35,.132,1.168,'bars'),
  jump(149,410,5.35,.446,1.223,'wall')
]
export const dividers=[
  {x:134.31,z:424,w:.45,d:21,top:2.51},
  {x:143.69,z:424,w:.45,d:21,top:2.51},
  {x:137,z:447,w:5.58,d:1.23,top:2.26},
  {x:141,z:453,w:5.58,d:1.23,top:2.26},
]
export const drums=[{x:160.8,z:448},{x:168.2,z:448},{x:160.8,z:450},{x:168.2,z:450}]

export function installCut(city:City){
  for(const s of cutJumps)city.solid(s)
  for(const s of dividers)city.solid({...s,type:'wall'})
  for(const p of drums)city.solid({...p,type:'prop',top:1.52,w:1.22,d:1.22,round:true})
  for(const g of [startArch,...cutGates,detour])for(const p of [g.left,g.right]){
    const arch=g.number===8||g.number===0,r=arch?.51:.27
    city.solid({...p,type:'wall',top:arch?5.28:3.21,w:r,d:r,round:true})
  }
}

const headers=[startArch,cutGates[7]].map(g=>({...g,w:g.width+.53,d:.5,low:3.58,high:5.36}))
export function clipCourse(a:Pos,b:Pos,r:number){
  if(abs(a.x-144)>28||abs(a.z-394)>24||max(a.y,b.y)<3.58-r)return 1
  return min(traceOverhang(a,b,headers[0],r),traceOverhang(a,b,headers[1],r))
}
const segments=[fastLine,easyLine].flatMap(line=>line.slice(1).map((b,i)=>({a:line[i],b})))
export function onTrack(p:Point){
  if(p.x<115||p.x>169||p.z<391||p.z>465)return false
  if(inside(p,bibMat))return true
  for(const {a,b} of segments){
    const t=project(a,b,p)
    if((a.x+(b.x-a.x)*t-p.x)**2+(a.z+(b.z-a.z)*t-p.z)**2<2.18**2)return true
  }
  return false
}
