import {abs,sin,translate} from '../core/math'
import type {Point} from '../core/math'
import type {City} from './city'
import type {Solid} from './spatial'

export interface Ledge extends Solid {
  grip:Point
  style:'wall'|'bars'|'bench'
}

export const court={x:-18.93,z:118,w:11.24,d:29.4}
function ledge(x:number,z:number,w:number,d:number,top:number,style:Ledge['style']):Ledge{
  return {x,z,w,d,top,type:'rail',grip:{x,z},style}
}
// East to west across the grass is a straight three-vault line from spawn.
// Two shorter lines run north and south without obstructing the promenade.
export const hurdles=[
  ledge(-13.96,119.5,.38,7.25,1.034,'wall'),
  ledge(-19,119,.108,5.6,1.185,'bars'),
  ledge(-23.95,118.65,.354,7.15,1.119,'wall'),
  ledge(-16.56,107.58,4.92,.108,1.111,'bars'),
  ledge(-21.43,112.55,5.104,.42,1.052,'wall'),
  ledge(-16.26,125.77,4.574,.36,.966,'wall'),
  ledge(-21.5,129.69,4.79,.108,1.204,'bars')
]

export function installCourt(city:City){
  for(const s of hurdles)city.solid(s)
  for(const p of city.furniture.props){
    if(p.kind!=='bench')continue
    const axis=abs(sin(p.h))>.5
    const center=translate(p,p.h,-.056)
    const bench:Ledge={...center,w:axis?.66:1.935,d:axis?1.935:.66,
      type:'prop',top:1.151,style:'bench',grip:translate(p,p.h,-.349)}
    city.solid(bench)
  }
}
