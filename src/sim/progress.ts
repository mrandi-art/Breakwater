import { angle, clamp, cos, distSq, max, round } from '../core/math'
import type {Point,Pose} from '../core/math'
import {airfields} from '../world/airfields'
import {boardPoint} from './surf'
import {bikePoint} from './motorcycles'
import {isDefault,readOutfit} from './outfit'
import type {Outfit} from './outfit'
import {validSet} from './skyline-set'
import {orlaPoint} from '../world/orla'
import {fruitStand} from '../world/pomelo'
import {garagePoint} from './garage'
import {arcadePoint} from './action/gallery'
import {wheel} from '../world/pier'
import {readPanels} from './damage'
import {readTuning} from './tuning'
import {applyCar,captureCar,readCollection} from './fleet'
import type {OwnedCar} from './fleet'
import {START, crossing, district, lanePose, openWater} from '../world/roads'
import type {Game} from './game'
import type {JobRecord} from './director'
import {models,resetCar} from './vehicle'
import type {CarKind,Vehicle} from './vehicle'

export const baseStats=()=>({seconds:0,metres:0,biked:0,flew:0,landings:0,walked:0,swam:0,surfed:0,spins:0,bestAir:0,fastest:0,changes:0})
export type Stats=ReturnType<typeof baseStats>
export interface Checkpoint {
  format:'breakwater'
  version:1
  at:number
  cash:number
  clock:number
  rain:boolean
  health:number
  car:OwnedCar
  collection?:OwnedCar[]
  outfit?:Outfit
  orlaKey?:boolean
  skylineBest?:number
  foamLaunch?:'tern'
  position:Pose
  jobs:Record<string,JobRecord>
  tracked:string|null
  retry:string|null
  waypoint:Point|null
  stats:Stats
  arrests:number
  escapes:number
  incidents:number
}
type Dict=Record<string,unknown>
const isObject=(o:unknown):o is Dict=>!!o&&typeof o==='object'&&!Array.isArray(o)
const num=(n:unknown,a=0,b=1e9,fallback=0)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,a,b):fallback
const id=(v:unknown)=>typeof v==='string'&&/^[a-z][a-z0-9-]{1,49}$/.test(v)?v:null
function point(v:unknown):Point|null {
  if(!isObject(v)||!Number.isFinite(v.x)||!Number.isFinite(v.z))return null
  return {x:num(v.x,-182,1170),z:num(v.z,-680,755)}
}
export function decode(text:string|null):Checkpoint|null {
  if(!text||text.length>200000)return null
  let o:unknown
  try{o=JSON.parse(text)}catch{return null}
  if(!isObject(o)||o.format!=='breakwater'||o.version!==1||!isObject(o.position)||!isObject(o.car)||!isObject(o.jobs)||!Number.isFinite(o.cash))return null
  const p=point(o.position)
  if(!p||!Number.isFinite(o.position.h))return null
  const jobs:Record<string,JobRecord>={}
  for(const [key,val] of Object.entries(o.jobs)){
    if(!id(key)||!isObject(val)||!Number.isFinite(val.runs)||Number(val.runs)<1)continue
    jobs[key]={runs:round(num(val.runs,1,1e6)),best:num(val.best,.01,1e6,1e6),earnings:round(num(val.earnings)),gold:val.gold===true}
  }
  const stats=baseStats()
  if(isObject(o.stats))for(const key of Object.keys(stats)as (keyof Stats)[])stats[key]=num(o.stats[key])
  const outfit=readOutfit(o.outfit)
  const kind=typeof o.car.kind==='string'&&Object.hasOwn(models,o.car.kind)?o.car.kind as CarKind:'cabrio'
  return {
    format:'breakwater',version:1,at:num(o.at,0,9e12),
    cash:round(num(o.cash)),clock:num(o.clock,0,24,16.05),rain:!!o.rain,health:num(o.health,1,100,100),
    car:{kind,color:round(num(o.car.color,0,0xffffff,0xcd3930)),condition:num(o.car.condition,0,100,100),panels:readPanels(o.car.panels),tune:readTuning(o.car.tune)},
    ...(isDefault(outfit)?{}:{outfit}),
    ...(o.orlaKey===true?{orlaKey:true}:{}),
    ...(o.foamLaunch==='tern'?{foamLaunch:'tern' as const}:{}),
    ...(validSet(o.skylineBest)?{skylineBest:o.skylineBest}:{}),
    collection:readCollection(o.collection,kind),
    position:{...p,h:angle(num(o.position.h,-1000,1000))},
    jobs,tracked:id(o.tracked),retry:id(o.retry),waypoint:point(o.waypoint),stats,
    arrests:round(num(o.arrests)),escapes:round(num(o.escapes)),incidents:round(num(o.incidents)),
  }
}
const pose=(p:Pose)=>({x:p.x,z:p.z,h:p.h})
export function snapshot(g:Game,previous?:Checkpoint|null):Checkpoint {
  const home=g.home
  const safe=!g.combat.defeated&&g.ride?.ignition===undefined&&!g.access&&!g.heat&&!g.jobs.busy&&!openWater(g.p)&&!g.submerged
  const destination=g.goal?.key==='aircraft'?airfields[0]:g.bikes.all.find(b=>g.goal?.key===bikePoint(b).key)?.spot??g.goal
  const position=safe?pose(g.ride??g.lastRide):previous?.position??{...START}
  return {
    format:'breakwater',version:1,at:Date.now(),cash:g.funds,clock:g.clock,rain:g.storm,health:g.combat.defeated?100:g.hero.health,
    car:captureCar(home),collection:g.fleet.save(),
    ...(isDefault(g.outfit)?{}:{outfit:{...g.outfit}}),
    ...(g.hotel.owned?{orlaKey:true}:{}),
    ...(g.jobs.foam.launch===1&&(g.jobs.foam.active||g.jobs.tracked===g.jobs.foam.id)?{foamLaunch:'tern' as const}:{}),
    ...(g.hotel.best?{skylineBest:g.hotel.best}:{}),
    position,jobs:structuredClone(g.jobs.records),tracked:g.jobs.tracked,retry:g.jobs.current?.id??null,
    waypoint:destination&&!g.goal?.job?{x:destination.x,z:destination.z}:null,
    stats:{...g.stats},arrests:g.law.arrests,escapes:g.law.evaded,incidents:g.crimes,
  }
}

/** Look outwards from the checkpoint, preferring the original direction of travel. */
export function safeSpawn(g:Game,from:Pose,vehicle:Vehicle|null=g.home):Pose {
  const {road,t}=g.city.roads.nearest(from)
  const heading=cos(road.h-from.h)<0
  const radius=vehicle?max(2.9,vehicle.model.length*.5+.075):.5
  const clear=(p:Pose)=>!openWater(p)&&g.city.isFree(p,radius)&&g.traffic.clearForSpawn(p,vehicle)
  // Keep the exit of the junction clear until turning drivers can see down the lane.
  const end=road.len-13
  for(const reverse of [heading,!heading]) {
    const at=clamp(road.len*(reverse?1-t:t),crossing.exit,end)
    for(let d=0;d<=end-crossing.exit;d++){
      for(const s of d?[at+d,at-d]:[at]){
        if(s<crossing.exit||s>end)continue
        const p=lanePose(road,reverse,s)
        if(clear(p))return p
      }
    }
  }
  // During a live recovery a pile-up can block both lanes of a whole block.
  for(const node of t<.5?[road.a,road.b]:[road.b,road.a]){
    const exits=node.roads.filter(r=>r!==road)
    const limit=max(...exits.map(r=>r.len))*.5
    for(let s=crossing.exit;s<=limit;s++){
      for(const next of exits){
        if(s>next.len*.5)continue
        const p=lanePose(next,next.b===node,s)
        if(clear(p))return p
      }
    }
  }
  return {...START}
}

export function restore(g:Game,save:Checkpoint) {
  g.gallery.close()
  g.outfit=readOutfit(save.outfit)
  g.hotel.restore(save.orlaKey,save.skylineBest)
  g.bikes.clear(g)
  g.flight.clear()
  g.surf.reset()
  g.trails.clear()
  g.gait.reset()
  g.traversal.reset()
  g.wake.clear()
  g.clock=save.clock
  g.timeScale=1
  g.rain=g.wet=save.rain?1:0
  g.storm=save.rain
  g.funds=save.cash
  g.hero.health=save.health
  g.stats={...save.stats}
  g.crimes=save.incidents
  g.law.arrests=save.arrests
  g.law.evaded=save.escapes
  g.jobs.records=structuredClone(save.jobs)
  const v=g.home
  applyCar(v,save.car)
  g.fleet.restore(v.kind,save.collection)
  resetCar(v,safeSpawn(g,save.position))
  g.street=g.city.roads.nearest(v).road.name
  g.district=district(v)
  const resume=g.jobs.activities.find(a=>a.id===(save.retry??save.tracked)&&a.ready(g))
  g.jobs.foam.launch=save.foamLaunch==='tern'?1:0
  g.jobs.track(resume??null)
  if(!resume&&save.waypoint) {
    const stand=g.bikes.all.find(b=>distSq(save.waypoint!,b.spot)<.01)
    const board=g.surf.boards.find(b=>distSq(save.waypoint!,b.home)<.01)
    const pad=airfields.find(p=>distSq(p,save.waypoint!)<.01)
    if(pad)g.jobs.customRoute({...pad})
    else if(board)g.jobs.customRoute(boardPoint(board))
    else if(stand)g.jobs.customRoute(bikePoint(stand))
    else if(distSq(save.waypoint,orlaPoint)<.01)g.jobs.customRoute({...orlaPoint})
    else if(distSq(save.waypoint,fruitStand)<.01)g.jobs.customRoute({...fruitStand})
    else if(distSq(save.waypoint,garagePoint)<.01)g.jobs.customRoute({...garagePoint})
    else if(distSq(save.waypoint,arcadePoint)<.01)g.jobs.customRoute({...arcadePoint})
    else if(distSq(save.waypoint,wheel.platform)<.01)g.jobs.customRoute({...wheel.platform,key:'wheel',name:'Windward Star',y:4.21})
    else{
      const loc=g.city.roads.nearest(save.waypoint)
      g.jobs.customRoute({x:loc.x,z:loc.z,name:loc.road.name})
    }
  }
  if(save.retry&&resume)g.say('Job ready',resume.title+'  ·  Return to the start',3.5)
}
