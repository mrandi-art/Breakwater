import {abs,bearing,cos,dist,sin} from '../core/math'
import type {Point} from '../core/math'
import type {Marker} from '../sim/director'
import {boardDocks} from './surf'

export const foamStarts:Marker[]=[boardDocks[4],boardDocks[1]].map((p,i)=>({
  x:p.x,z:p.z,key:i?'foam-tern':'foam-pearl',label:'Foam Run · '+p.name,
  symbol:'≈',radius:18,color:'mint',y:1.85
}))
export const foamRoute=(key?:string)=>key==='foam-pearl'||key==='foam-tern'
export const nearLaunch=(p:Point)=>dist(p,foamStarts[0])<=dist(p,foamStarts[1])?0:1
export const foamGrid=foamStarts.map(({z})=>({x:-95,z}))
// Leave a board-width margin both sides of the narrow channel past Lido Pier.
// Both directions use the same buoys and award air on the same three lines.
const legs=[foamGrid[0],
  {x:-125,z:98},{x:-157,z:70},{x:-164,z:24},
  {x:-129,z:-15},{x:-112,z:-61},{x:-144,z:-103},
  {x:-177,z:-139},{x:-180,z:-184},{x:-178,z:-229},
  {x:-150,z:-273},{x:-127,z:-304},foamGrid[1]]

function buildCourse(returning:boolean){
  const points=returning?[...legs].reverse():legs
  let metres=0
  const gates=points.slice(1).map((p,i)=>{
    const prev=points[i],next=points[i+2],n=returning?legs.length-2-i:i+1
    const h=bearing(prev,next??p),leg=dist(prev,p)
    metres+=leg
    return {...p,h,dx:sin(h),dz:-cos(h),index:i,leg,metres,
      width:p.x<-170?9.1:10.3,air:n===3||n===6||n===10,finish:!next}
  })
  return {name:returning?'Tern Bay → Pearl Beach':'Pearl Beach → Tern Bay',
    grid:points[0],points,gates,length:metres}
}

export const foamCourses=[buildCourse(false),buildCourse(true)]
export type FoamGate=typeof foamCourses[number]['gates'][number]
export const depth=(p:Point,a:FoamGate)=>(p.x-a.x)*a.dx+(p.z-a.z)*a.dz
export const lateral=(p:Point,a:FoamGate)=>(p.z-a.z)*a.dx-(p.x-a.x)*a.dz

/** The rider must actually cross between the two floating marks, in order.
 * Swept crossing also works on the exact frame a fast board passes the line. */
export function throughGate(before:Point,after:Point,gate:FoamGate){
  const start=depth(before,gate),end=depth(after,gate)
  if(start>0||end<0||end<=start)return false
  const f=-start/(end-start)
  return abs(lateral(before,gate)*(1-f)+lateral(after,gate)*f)<=gate.width
}
