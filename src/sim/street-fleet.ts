import { abs, cos, distSq, Random, sin, sq, translate } from '../core/math'
import { twinBridges } from '../world/course'
import type { City } from '../world/city'
import { district, HALF, PARK, START } from '../world/roads'
import { accessLayout } from './access'
import { models } from './vehicle'
import type { CarKind, Vehicle } from './vehicle'

// Percentages for parked spaces and compatible moving slots. Unassigned
// slots retain the original paint and model.
const styles=['limo','hatch','muscle','trail'] as const
type Style=typeof styles[number]
// Reserve longer moving bodies for slots that previously carried larger cars.
const compatible:Partial<Record<CarKind,readonly Style[]>>={
  sedan:['hatch'], coupe:['hatch'], cabrio:['muscle'],
  suv:['limo','trail'], truck:['limo','muscle','trail'],
}
type Shares=[limo:number,hatch:number,muscle:number,trail:number]
const shares:Partial<Record<ReturnType<typeof district>,Shares>>={
  'Playa Sol':    [4, 7, 3,13],
  'North Point':  [1, 5, 2, 9],
  'The Palms':    [2,14, 4, 1],
  'Skipper Quay': [2,10, 4, 1],
  'Mariner’s End':[0, 4,10, 7],
  'Highland':     [4, 9, 3, 1],
  'Downtown':     [6,12, 3, 0],
  'Foundry':      [0, 5,15, 0],
  'Port Flores':  [0, 4, 9, 3],
}

function fits(city:City,c:Vehicle,kind:CarKind,autos:Vehicle[]){
  const {length,width}=models[kind]
  const half=length*.5,r=width*.5
  const {road,t}=city.roads.nearest(c)
  // Leave room at both ends for a turn, and reject short kerb spaces.
  if(road.bridge||Math.min(t,1-t)*road.len<HALF+half+3)return false
  // A car can fit between two neighbours yet leave its front door
  // against a lamp post. Check the step and the approach from the kerb.
  if(c.role==='parked'){
    const {standZ}=accessLayout(kind)
    for(const lateral of [r+.62,HALF-PARK+.75]){
      if(!city.isFree(translate(c,c.h,-standZ,lateral),.4))return false
    }
  }
  const x=cos(c.h),z=sin(c.h)
  for(const b of autos){
    if(b===c)continue
    const d2=distSq(c,b)
    if(b.kind===kind&&b.role===c.role&&d2<sq(kind==='limo'?50:24))return false
    if(d2>sq(half+b.model.length*.5+1.4))continue
    if(abs((b.x-c.x)*x+(b.z-c.z)*z)<r+b.model.width*.5+.5)return false
  }
  for(let i=-3;i<=3;i++){
    if(!city.isFree(translate(c,c.h,(half-r)*i/3),r+.1))return false
  }
  return true
}

/** Substitute models after the original pose, driver, route and paint draws.
 * A private stream for each ID leaves the shared traffic RNG untouched. */
export function streetFleet(city:City,autos:Vehicle[]){
  const remaining:Vehicle[]=[]
  for(const c of autos){
    const moving=compatible[c.kind]
    if(!moving||c.service||c.owner||(c.role!=='parked'&&c.role!=='traffic'))continue
    // Keep the opening stream and the full range of alternate race grids.
    if(distSq(c,START)<45**2||distSq(c,twinBridges.trace[0])<38**2)continue
    const weights=shares[district(c)]
    if(!weights)continue
    const rng=new Random(0x51ce0000+c.id)
    let roll=rng.next()*100
    let selected:Style|undefined
    for(let i=0;i<styles.length;i++){
      const kind=styles[i]
      if(c.role==='traffic'&&!moving.includes(kind))continue
      roll-=weights[i]
      if(roll<0){selected=kind;break}
    }
    // A rejected long-body space must keep its stock car. A second
    // draw for a shorter sedan could otherwise override that decision.
    if(!selected)remaining.push(c)
    else if(fits(city,c,selected,autos)){
      c.kind=selected
      c.model=models[selected]
      c.color=rng.pick(c.model.colors)
    }
  }
  populateDistricts(city,autos,remaining)
}

// A second draw only for remaining stock bodies. Use a different stream
// from the original mix so adding a class leaves the older offers in place.
interface Replacement {
  kind:CarKind
  districts:readonly ReturnType<typeof district>[]
  parked:number
  moving:number
}
const replacements:Partial<Record<CarKind,Replacement>>={
  sedan:{kind:'compact',districts:['The Palms','Downtown','Port Flores','Playa Sol'],parked:.4,moving:.29},
  truck:{kind:'lander',districts:['Highland','North Point','Skipper Quay'],parked:.53,moving:.29},
  cabrio:{kind:'hardtop',districts:['Foundry','Port Flores','Mariner’s End','Skipper Quay'],parked:.65,moving:.55},
  suv:{kind:'crossover',districts:['Highland','Downtown','Playa Sol'],parked:.46,moving:.23},
}
function populateDistricts(city:City,autos:Vehicle[],remaining:Vehicle[]){
  for(const c of remaining){
    const spec=replacements[c.kind]
    if(!spec)continue
    const rng=new Random(0x4f190000+c.id)
    const share=c.role==='parked'?spec.parked:spec.moving
    if(rng.next()>=share*(spec.districts.includes(district(c))?1:.19))continue
    if(!fits(city,c,spec.kind,autos))continue
    c.kind=spec.kind
    c.model=models[c.kind]
    c.color=rng.pick(c.model.colors)
  }
}
