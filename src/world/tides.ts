import {abs,ceil,clamp,hypot,max,mix,sin,smooth} from '../core/math'
import type {Point} from '../core/math'
import {SEA} from './city'
import {WEST_SHORE,EAST_SHORE,CHANNEL_W,CHANNEL_E,NORTH_SHORE,SOUTH_SHORE} from './roads'

/** The visible close grid and the simulation sample the same triangular surface.
 * Onshore the coarse version preserves the outlines of both islands. */
function grid(distant:boolean){
  const xs=distant?[-1190,-255,-149,-101,-83,-79,-75,WEST_SHORE+9,
    CHANNEL_W-3,(CHANNEL_E+CHANNEL_W)/2,CHANNEL_E+3,EAST_SHORE-3,1680,2200]:[-1190,-390,-255,-196,-172,-149,-121,-101,-94,-90,-86,-83,-81,-79,-78,-77,-76,-75,-74,-73,-72,WEST_SHORE+9,
    CHANNEL_W-3,CHANNEL_W+18,(CHANNEL_E+CHANNEL_W)/2,CHANNEL_E-18,CHANNEL_E+3,EAST_SHORE-3,1150,1680,2200]
  const zs=[-1730,-769,NORTH_SHORE+3]
  for(let z=NORTH_SHORE+18;z<SOUTH_SHORE-10;z+=distant?39:13)zs.push(z)
  zs.push(SOUTH_SHORE-3,775,1740)
  return {xs,zs}
}
export const standardGrid=grid(false),coarseGrid=grid(true)

/** Subdivide in world space, retaining every island corner. Float32 steps
 * make the collision surface agree with the uploaded vertex positions. */
function divide(rows:number[],start:number,end:number,width:number){
  const points=[rows[0]]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    const steps=b>start&&a<end?ceil((b-a)/width):1
    for(let k=1;k<steps;k++)points.push(Math.fround(mix(a,b,k/steps)))
    points.push(b)
  }
  return points
}
// These two sorted axes describe the whole sea without allocating its cells.
// At the edge of a camera tile at least 70 m of detailed water remain. All
// wave displacement has already faded by the time any row can drop out.
const seaGrid={
  xs:divide([...standardGrid.xs.slice(0,2),-285,...standardGrid.xs.slice(2,-2),1260,...standardGrid.xs.slice(-2)],-285,1260,2.51),
  zs:divide([-1730,-821,...standardGrid.zs.slice(1,-1),846,1740],-821,846,2.65)
}
const baseColumns=new Set(standardGrid.xs),baseRows=new Set(coarseGrid.zs)
export interface SeaView extends Point {grid:typeof standardGrid}
export const bandSpan=48,seaNear=41,seaReach=65
export function bandGrid(x:number,z:number){
  return {
    xs:seaGrid.xs.filter(i=>abs(i-x)<94||baseColumns.has(i)),
    zs:seaGrid.zs.filter(i=>abs(i-z)<94||baseRows.has(i))
  }
}

/** Matches the vertex displacement in render/ocean.ts. */
export function waterVertex(x:number,z:number,time:number,rain:number,view?:SeaView){
  const fade=view?1-smooth(seaNear,seaReach,hypot(x-view.x,z-view.z)):1
  const sand=smooth(NORTH_SHORE-22,NORTH_SHORE-4,z)*(1-smooth(SOUTH_SHORE+4,SOUTH_SHORE+22,z))
  const shoal=sand*smooth(-98,-79,x)*(1-smooth(-75,-69,x))
  const a=sin(x*.534-z*.075-time*1.218)
  const b=sin(z*.773-x*.278-time*1.749)
  const c=sin(x*.182+z*.101-time*.92)
  const swell=smooth(-247,-215,x)*(1-smooth(-117,-82,x))
  // Long onshore sets steepen slightly as the bottom rises. The second
  // harmonic narrows the crest and leaves a long, shallow trough.
  const phase=x*.29+z*.048-time*1.68+.43*sin(z*.121+x*.034-time*.37)
  const wave=(sin(phase)-.18*Math.cos(2*phase))*(.103+.173*rain)
  const height=SEA+((.043*a+.036*b+.091*c)*(.65+rain*1.86)+swell*wave)*fade+shoal*(.082+.043*a*fade)
  const tide=sand*smooth(-82,-79,x)*(1-smooth(-71,-65,x))
  const beach=.13-1.18*smooth(44,79,-x)
  return mix(height,max(height,beach+.028),tide)
}

function lowerIndex(positions:number[],v:number){
  let lo=0,hi=positions.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>>1
    if(positions[mid]>v)hi=mid
    else lo=mid
  }
  return lo
}

/** Physics uses the full surface regardless of viewing distance. Far
 * props can pass the camera's active grid to sit on its flatter water. */
export function waterHeight(p:Point,time:number,rain:number,view?:SeaView){
  const {xs,zs}=view?.grid??seaGrid
  const i=lowerIndex(xs,p.x),j=lowerIndex(zs,p.z)
  const x=xs[i],z=zs[j],x1=xs[i+1],z1=zs[j+1]
  const u=clamp((p.x-x)/(x1-x)),v=clamp((p.z-z)/(z1-z))
  const a=waterVertex(x,z,time,rain,view),b=waterVertex(x1,z1,time,rain,view)
  return u>v?
    a*(1-u)+b*v+waterVertex(x1,z,time,rain,view)*(u-v):
    a*(1-v)+b*u+waterVertex(x,z1,time,rain,view)*(v-u)
}
