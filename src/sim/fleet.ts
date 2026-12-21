import {clamp,distSq,round,sq} from '../core/math'
import {marlin} from '../world/marlin'
import {intact,readPanels} from './damage'
import type {Panels} from './damage'
import type {Game} from './game'
import {readTuning,stock,tuneModel} from './tuning'
import type {Tuning} from './tuning'
import {models,resetCar} from './vehicle'
import type {CarKind,Vehicle} from './vehicle'

export const showroom=[
  {kind:'cabrio',price:620,paint:0xcd3930,blurb:'An open top and a smooth ride down the coast.'},
  {kind:'sedan',price:425,paint:0xabb4bb,blurb:'A comfortable four-door with predictable handling.'},
  {kind:'truck',price:710,paint:0x2e4d60,blurb:'Heavy V8 pickup with a long wheelbase.'},
  {kind:'suv',price:865,paint:0xe5e5e1,blurb:'High clearance and a full-size cabin.'},
  {kind:'coupe',price:1320,paint:0xe1b124,blurb:'Light, fast and built for the causeway.'},
  {kind:'limo',price:1850,paint:0x263556,blurb:'A quiet stretch with a wide turning circle.'},
  {kind:'hatch',price:315,paint:0x23c7a1,blurb:'A nimble three-door for tight city streets.'},
  {kind:'muscle',price:1180,paint:0xd75d1b,blurb:'A rear-drive fastback with a powerful launch.'},
  {kind:'trail',price:930,paint:0xffb522,blurb:'A short 4×4 with extra grip in soft sand.'},
  {kind:'crossover',price:1580,paint:0x097e92,blurb:'A quick all-wheel drive SUV for rainy expressways.'},
  {kind:'hardtop',price:1275,paint:0xc12f41,blurb:'A broad-shouldered V8 with a heavy right foot.'},
  {kind:'lander',price:1490,paint:0x729252,blurb:'Tall, upright and sure-footed across grass and sand.'},
  {kind:'compact',price:245,paint:0x548cd6,blurb:'A light four-door with easy steering for city errands.'},
] as const
export interface OwnedCar {
  kind:CarKind
  color:number
  condition:number
  panels?:Panels
  tune?:Tuning
}
export function captureCar(c:Vehicle):OwnedCar{
  // Destruction is transient. A saved or stored car has already been recovered.
  const pending=c.ignition!==undefined||c.wreckedAt!==undefined
  return {kind:c.kind,color:c.color,condition:pending?100:c.health,
    panels:pending?intact():[...c.panels],tune:{...c.tune}}
}
export function applyCar(c:Vehicle,data:OwnedCar){
  c.ignition=c.wreckedAt=undefined
  c.kind=data.kind
  c.color=data.color
  c.health=data.condition
  c.panels=readPanels(data.panels)
  c.tune=readTuning(data.tune)
  c.model=tuneModel(models[c.kind],c.tune)
  return c
}

type Offer=typeof showroom[number]
const value=(n:unknown,fallback:number,high:number)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,0,high):fallback
/** Stored cars never occupy traffic slots and do not participate in collisions.
 * Only accept one entry per civilian model, with no duplicate of the live car. */
export function readCollection(data:unknown,current:CarKind):OwnedCar[]{
  const stored:OwnedCar[]=[]
  if(Array.isArray(data))for(const entry of data){
    if(!entry||typeof entry!=='object')continue
    const spec=showroom.find(s=>s.kind===entry.kind)
    if(!spec||entry.kind===current||stored.some(c=>c.kind===entry.kind))continue
    stored.push({kind:spec.kind,color:round(value(entry.color,spec.paint,0xffffff)),
      condition:value(entry.condition,100,100),panels:readPanels(entry.panels),tune:readTuning(entry.tune)})
  }
  return stored
}
const forecourt=[87.35,110.62,94.58,103.51].map(z=>({x:201.43,z,h:marlin.bay.h}))
export class Fleet {
  readonly stored=new Map<CarKind,OwnedCar>()
  restore(current:CarKind,saved:unknown){
    this.stored.clear()
    for(const car of readCollection(saved,current))this.stored.set(car.kind,car)
  }
  save(){return structuredClone([...this.stored.values()])}
  owned(g:Game,kind:CarKind){return g.home.kind===kind||this.stored.has(kind)}
  locked(g:Game,kind:CarKind){
    return kind==='coupe'&&!this.owned(g,kind)&&!g.jobs.records['twin-bridges']?.runs
  }
  private spec(g:Game,offer:Offer):OwnedCar{
    if(g.home.kind===offer.kind)return captureCar(g.home)
    return this.stored.get(offer.kind)??{kind:offer.kind,color:offer.paint,condition:100,panels:intact(),tune:stock()}
  }
  preview(g:Game,kind:CarKind){
    const offer=showroom.find(o=>o.kind===kind)
    if(!offer||!g.ride)return null
    return applyCar({...g.ride,owner:true},this.spec(g,offer))
  }
  /** Keep the live home object stable across swaps. The pursuit and access
   * systems hold references to it. Reserve a space before accepting a guest. */
  deliver(g:Game,kind:CarKind){
    const offer=showroom.find(o=>o.kind===kind)
    const old=g.ride
    if(!offer||!old||!g.garage.active||this.locked(g,kind))return false
    if(old===g.home&&kind===old.kind)return false
    const cost=this.owned(g,kind)?0:offer.price
    if(g.funds<cost)return false
    if(old!==g.home){
      const spot=forecourt.find(p=>g.city.isFree(p,Math.max(2.85,old.model.length*.5+.1))&&
        !g.autos.some(v=>v!==old&&v!==g.home&&distSq(p,v)<sq(Math.max(5.55,(v.model.length+old.model.length)*.5+.2))))
      if(!spot)return false
      resetCar(old,spot)
      old.role='parked'
      old.y=g.city.ground(spot)
    }
    const c=g.home
    const next=this.spec(g,offer)
    if(c.kind!==kind)this.stored.set(c.kind,captureCar(c))
    this.stored.delete(kind)
    applyCar(c,next)
    resetCar(c,marlin.bay)
    c.y=g.city.ground(c)+.088
    c.role='player'
    c.owner=true
    c.hot=false
    c.driver=null
    c.wheel=c.slip=c.throttle=c.dentTimer=c.lastHit=0
    g.lastRide=g.ride=c
    g.funds-=cost
    g.stats.changes++
    return true
  }
}
