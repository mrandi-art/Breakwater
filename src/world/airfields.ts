import {abs,dist,distSq,mix,PI,smooth} from '../core/math'
import type {Point,Pose} from '../core/math'
import {sandHeight} from './sand'

export interface LandingPad extends Pose {
  key:string
  name:string
  code:string
  y:number
  number:number
}

function pad(number:number,name:string,code:string,x:number,z:number,h:number,y=.188):LandingPad{
  return {key:'helipad-'+number,name,code,x,y,z,h,number}
}

// Leave the racing lanes, picnic groups and all fire lanes open.
// The beach apron is level on top with a shallow ramp around its perimeter.
export const airfields=[
  pad(1,'Pearl Beach','PRL',-49,148,.72,.157),
  pad(2,'Garden Square','GDN',136,-153,PI*.638),
  pad(3,'Southbank','SBK',644,90,-PI*.612),
  pad(4,'East Point','EPT',981,201,-PI*.331),
]
export const padRadius=7.66
export const apron=padRadius+1.44
export const airframe={name:'Aster H4',rotor:5.16,tail:6.97,mast:3.236,seat:{x:.434,y:.916,z:-.825}}
export const helipad=(key?:string)=>key?.startsWith('helipad-')?airfields.find(p=>p.key===key):undefined

export function closestPad(at:Point){
  let nearest=airfields[0]
  for(const pad of airfields)if(distSq(at,pad)<distSq(at,nearest))nearest=pad
  return nearest
}

export function padSurface(pad:LandingPad,at:Point,ground:number){
  return mix(pad.y,ground,smooth(padRadius,apron,dist(at,pad)))
}
export function airfieldFloor(at:Point){
  for(const pad of airfields){
    if(abs(at.x-pad.x)>apron||abs(at.z-pad.z)>apron||distSq(at,pad)>apron*apron)continue
    const ground=pad.number===1?sandHeight(at.x):.155
    return padSurface(pad,at,ground)
  }
}
