import {cos,floor,max,min,PI,sin} from '../core/math'
import type {Rect} from '../core/math'
import type {Building,DistrictStyle} from './city'

export const families={
  deco:['picture-house','ocean-liner'],
  villa:['gable','courtyard'],
  tower:['needle','terraces'],
  brick:['exchange','foundry'],
  dock:['northlight','port-office'],
  resort:['veranda','flutes']
} as const satisfies Record<DistrictStyle,readonly [string,string]>
export type Family=typeof families[DistrictStyle][number]

/** The first seed chooses which end of a street gets which house. Alternate
 * along that frontage without advancing the city or storefront RNG. */
export function family(b:Building):Family{
  const first=b.block.buildings.find(other=>other.face===b.face)??b
  const start=(first.seed>>>3)^b.block.i^b.block.j
  return families[b.style][(start+b.id-first.id)&1]
}

export interface Mass extends Rect {
  first:number;end:number
  bottom:number;top:number
  radius:number
}
const floorY=(j:number)=>j?4.4+3.26*(j-1):0

/** Split at storey boundaries. Every ground floor is the original solid.
 * Windows, shadows, crown and near detail all use these same setbacks. */
export function masses(b:Building):Mass[]{
  const result:Mass[]=[]
  const {x,z,w,d,storeys:n,seed,face}=b
  const hand=seed%2?1:-1
  function add(end:number,width=w,depth=d,dx=0,dz=0,radius=0){
    const first=result.at(-1)?.end??0
    if(first>=end)return
    result.push({first,end,bottom:floorY(first),top:floorY(end),x:x+face*dx,z:z+hand*dz,w:width,d:depth,radius})
  }
  switch(family(b)){
    case 'ocean-liner':
      add(1)
      add(n,w,d,0,0,min(2.45+seed%8*.14,d*.17))
      break
    case 'needle':{
      const span=.58+.027*(seed%5)
      add(2)
      add(n-max(1,floor(n*.12)),w*.72,d*span,w*.06,d*.055)
      add(n,w*.56,d*(span-.13),w*.06,d*.055)
      break
    }
    case 'terraces':
      add(max(2,floor(n*.38)))
      add(floor(n*.64),w*.88,d*.91,-w*.042,d*.027)
      add(floor(n*.83),w*.76,d*.79,-w*.085,d*.069)
      add(n,w*.64,d*.66,-w*.127,d*.107)
      break
    case 'veranda':
      add(1)
      add(n-1,w-3.2,d-2.3)
      add(n,w-6.6,d-7.2)
      break
    case 'flutes':
      add(n-1)
      add(n,w-2.65,d*.81)
      break
    default:add(n)
  }
  return result
}

/** Local positive Z faces the street on k=0. Leave a gap at each end for
 * curved connecting panels, also on the short returns and back facade. */
export function faceBasis(b:Building,k:number,m:Mass){
  const yaw=b.face*PI*.5+k*PI*.5,front=k%2===0
  const dist=(front?m.w:m.d)*.5
  return {x:m.x+sin(yaw)*dist,z:m.z+cos(yaw)*dist,yaw,w:(front?m.d:m.w)-2*m.radius}
}
