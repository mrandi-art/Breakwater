import { abs, angle, approach, clamp, cos, damp, distSq, hypot, max, min, mix, sign, sin, smooth, sq, translate } from '../core/math'
import type { Point, Pose } from '../core/math'
import {intact,recordStrike} from './damage'
import {rainPenalty,stock,stopping} from './tuning'
import type {Tuning} from './tuning'
import type {Panels} from './damage'
import type { City } from '../world/city'
import { circleVsSolid } from '../world/spatial'
import type { Solid, Hit } from '../world/spatial'

export type CarKind = 'cabrio' | 'coupe' | 'sedan' | 'suv' | 'truck' | 'patrol' | 'limo' | 'hatch' | 'muscle' | 'trail' | 'crossover' | 'hardtop' | 'lander' | 'compact'
export interface Model {
  name: string
  length: number
  width: number
  height: number
  wheelbase: number
  radius: number
  mass: number
  maxSpeed: number
  power: number
  grip: number
  steering?: {input:number;lock:number;response:number}
  colors: readonly number[]
}
export const models: Record<CarKind, Model> = {
  cabrio: {name:'Solstice S8',length:4.88,width:1.94,height:1.34,wheelbase:2.91,radius:.34,mass:1.65,maxSpeed:54,power:10.4,grip:1,colors:[0xc92f31,0xef784c,0x1a999f,0xfcf1dc,0xe3bf88,0x354567]},
  coupe: {name:'Vela GT',length:4.38,width:1.91,height:1.21,wheelbase:2.57,radius:.338,mass:1.38,maxSpeed:67,power:13.2,grip:1.18,colors:[0xe1b124,0xf0eeec,0xc12b30,0x213449,0x276ed9,0x20272f]},
  sedan: {name:'Regent LX',length:4.69,width:1.84,height:1.47,wheelbase:2.75,radius:.337,mass:1.6,maxSpeed:48,power:8.8,grip:1,colors:[0x222933,0xeee9dd,0xabb4bb,0x877974,0x553338,0x324564,0x182527,0x2c5d69]},
  suv: {name:'Mesa Trail',length:4.74,width:2,height:1.88,wheelbase:2.8,radius:.395,mass:2.3,maxSpeed:43,power:8.2,grip:.98,colors:[0xe5e5e1,0x222124,0x36383c,0x414c50,0x4b5942,0x1f2838,0xebe8dd]},
  truck: {name:'Foreman V8',length:5.31,width:2.06,height:1.83,wheelbase:3.24,radius:.406,mass:2.22,maxSpeed:45,power:9,grip:.9,colors:[0xc2c6c9,0x8f3223,0xeee9e2,0x242527,0x35435b,0x173f3c]},
  patrol: {name:'City Interceptor',length:4.84,width:1.93,height:1.51,wheelbase:2.86,radius:.356,mass:1.84,maxSpeed:58,power:11,grip:1.1,colors:[0x15202e]},
  limo: {name:'Aureline L8',length:7.48,width:1.98,height:1.56,wheelbase:5.23,radius:.36,mass:2.78,maxSpeed:46,power:7.35,grip:1.03,steering:{input:.76,lock:.604,response:6.7},colors:[0x263556,0x201e26,0xf2ecdf,0x421e33,0x172f35]},
  hatch: {name:'Mimo 3',length:3.56,width:1.72,height:1.49,wheelbase:2.36,radius:.303,mass:1.054,maxSpeed:41,power:8.37,grip:1.048,steering:{input:1.23,lock:1.24,response:10.8},colors:[0x23c7a1,0xf95a55,0xffbd27,0x40a9ec,0x6c63be,0x20313b,0xdbddce]},
  muscle: {name:'Riptide 440',length:5.06,width:1.99,height:1.38,wheelbase:2.956,radius:.364,mass:1.826,maxSpeed:55.5,power:14.86,grip:.964,steering:{input:.947,lock:.914,response:7.28},colors:[0xd75d1b,0x924019,0x247987,0xd9d4ae,0xd52e38,0x292539,0x8aa539]},
  trail: {name:'Keyline 4×4',length:3.88,width:1.85,height:1.873,wheelbase:2.34,radius:.392,mass:1.587,maxSpeed:42.5,power:9.08,grip:1.019,steering:{input:1.092,lock:1.115,response:8.26},colors:[0xffb522,0x2788ad,0x487963,0xbc3927,0x264451,0xf5e8c7,0x8bcacc]},
  crossover: {name:'Lumera VX',length:4.868,width:1.988,height:1.704,wheelbase:2.926,radius:.381,mass:2.086,maxSpeed:61.7,power:13.51,grip:1.131,steering:{input:1.07,lock:.954,response:10.68},colors:[0x097e92,0xe3e2d8,0x923e49,0x353147,0x315463,0xbfc7d2,0xc89b57]},
  hardtop: {name:'Bravura 6S',length:5.04,width:2.012,height:1.456,wheelbase:2.972,radius:.36,mass:1.928,maxSpeed:59.2,power:15.46,grip:.982,steering:{input:.92,lock:.932,response:7.64},colors:[0xc12f41,0xdfbe26,0x593d78,0x251d2c,0xf3ebe1,0x2a695e,0xec7145]},
  lander: {name:'Torren K4',length:4.752,width:1.964,height:1.996,wheelbase:2.854,radius:.411,mass:2.553,maxSpeed:45.9,power:10.44,grip:1.056,steering:{input:.84,lock:.868,response:6.18},colors:[0x729252,0xd8c196,0x41444d,0xfaf9ee,0x763929,0x438890,0xef9a23]},
  compact: {name:'Senda 1.8',length:4.416,width:1.783,height:1.472,wheelbase:2.648,radius:.318,mass:1.247,maxSpeed:46.5,power:8.04,grip:1.067,steering:{input:1.157,lock:1.133,response:10.06},colors:[0x548cd6,0xd4dae2,0xfaf9f1,0x262c3e,0x882839,0x298e7d,0xccb582]},
}
export type CarRole = 'player' | 'parked' | 'traffic' | 'police' | 'rival' | 'loose'
export interface Vehicle extends Pose {
  id: number
  role: CarRole
  service?:'military'|'tank'
  ignition?:number
  wreckedAt?:number
  driver: number|null
  kind: CarKind
  color: number
  model: Model
  y: number
  vx: number
  vz: number
  speed: number
  sideSpeed: number
  yawRate: number
  spin:number
  steer: number
  roll: number
  pitch: number
  slip: number
  wheel: number
  rearSpin: number
  throttle: number
  rpm: number
  gear: number
  shift: number
  brake: boolean
  brakePressure: number
  tune:Tuning
  health: number
  hot: boolean
  owner: boolean
  impact: number
  cosmeticImpact?:boolean
  lastHit: number
  panels:Panels
  strikeFront:number
  strikeSide:number
  dentTimer:number
  bounce: number
  onRoad: boolean
}
/** Position, velocity and contact state used by both cars and bikes.
 * A bike has no car ID, paint panels, driver record or garage account. */
export type RoadBody=Pick<Vehicle,keyof Pose|'role'|'model'|'y'|'vx'|'vz'|'speed'|'sideSpeed'|
  'yawRate'|'spin'|'impact'|'cosmeticImpact'|'strikeFront'|'strikeSide'>
export interface DriveInput {
  gas: number
  brake: number
  steer: number
  handbrake: boolean
}
export const neutral: DriveInput = {gas:0,brake:0,steer:0,handbrake:false}
export function car(id: number, pose: Pose, kind: CarKind, color: number, role: CarRole): Vehicle {
  return {
    tune:stock(),panels:intact(),strikeFront:0,strikeSide:0,dentTimer:0,
    id, x:pose.x,z:pose.z,h:angle(pose.h),y:0,role,kind,model:models[kind],color,
    driver:role==='traffic'||role==='rival'?(id*17+3)%12:null,
    vx:0,vz:0,speed:0,sideSpeed:0,yawRate:0,spin:0,steer:0,roll:0,pitch:0,slip:0,
    wheel:0,rearSpin:0,throttle:0,gear:1,rpm:805,shift:0,brake:false,brakePressure:0,health:100,hot:false,owner:role==='player',impact:0,lastHit:0,bounce:0,onRoad:true,
  }
}
export function localSpeed(c: RoadBody) {
  c.speed = c.vx * sin(c.h) - c.vz * cos(c.h)
  c.sideSpeed = c.vx * cos(c.h) + c.vz * sin(c.h)
}
export function setSpeed(c: RoadBody, speed: number, side = 0) {
  c.speed = speed
  c.sideSpeed = side
  c.vx = sin(c.h)*speed + cos(c.h)*side
  c.vz = -cos(c.h)*speed + sin(c.h)*side
}
export function resetCar(c: Vehicle, pose: Pose) {
  Object.assign(c, {x:pose.x, z:pose.z, h:pose.h, y:0, steer:0, yawRate:0,spin:0,rpm:805,gear:1,shift:0,roll:0,pitch:0,slip:0,bounce:0,impact:0,brake:false,brakePressure:0,rearSpin:0})
  if(c.kind==='limo'||c.kind==='compact')c.throttle=0
  setSpeed(c,0)
}

const roadRatios=[.228,.363,.526,.693,.86,1.05]
// Shift early in town. At cruising speed the small engine has a tall sixth.
const commuterRatios=[.197,.326,.47,.627,.802,1.13]
export function updateMotor(c:Vehicle,dt:number) {
  c.shift=max(0,c.shift-dt)
  const s=abs(c.speed)
  const fraction=s/c.model.maxSpeed
  const ranges=c.kind==='compact'?commuterRatios:roadRatios
  if(!c.shift) {
    if(c.gear<6 && fraction>ranges[c.gear-1]*(.79+.19*c.throttle)) {c.gear++;c.shift=.16}
    if(c.gear>1 && fraction<ranges[c.gear-2]*.7) {c.gear--;c.shift=.136}
  }
  const ratio=c.speed<-.1?clamp(s/14):clamp(fraction/ranges[c.gear-1])
  const revs=797+ratio*4740+526*c.throttle+543*c.slip
  c.rpm=damp(c.rpm,revs,c.shift?16:9,dt)
}

const near: Solid[] = []
const offsets = [-1,0,1]
// Keep the overlap between contact discs on the long, straight sills.
const stretched = [-1,-2/3,-1/3,0,1/3,2/3,1]
export const bodySamples = (c:RoadBody) => c.model.length>6?stretched:offsets
export const carDisc = (c: RoadBody) => c.model.width * .49
export const discOffset = (c: RoadBody) => c.model.length * .5 - carDisc(c)
export function carHit(c: RoadBody, point: Point, radius: number): Hit | null {
  const x = point.x - c.x, z = point.z - c.z
  // The furthest point on a rounded bumper is half a car length away.
  // Keep this check here so pedestrians, falls and vaults agree on long cars.
  if(x*x+z*z>=sq(c.model.length*.5+radius))return null
  const r = carDisc(c)+radius
  const s = sin(c.h), f = -cos(c.h)
  const axis = discOffset(c)
  const k = clamp(x * s + z * f, -axis, axis)
  const dx = x - k * s, dz = z - k * f
  if (dx*dx + dz*dz >= r*r) return null
  const d = hypot(dx,dz)
  return {nx:d ? dx/d : -f,nz:d ? dz/d : s,depth:r-d}
}
function pushSolid(c: RoadBody, hit: Hit, offset: number) {
  const {nx,nz,depth} = hit
  c.x += nx * depth
  c.z += nz * depth
  const speed = -(c.vx*nx + c.vz*nz)
  if (speed <= 0) return
  const impulse = speed * (speed < 1.8 ? 1 : 1.18)
  c.vx += nx * impulse
  c.vz += nz * impulse
  c.yawRate += clamp((nx*cos(c.h)+nz*sin(c.h))*offset*speed*.053,-1.4,1.4)
  recordStrike(c,speed,-nx,-nz,offset)
}
export type BreakPost=(solid:Solid,heading:number,speed:number)=>boolean
export function resolveWorld(c: RoadBody, city: City, breakPost?:BreakPost) {
  const r = carDisc(c), off = discOffset(c)
  const solids = city.grid.query(c.x,c.z,c.model.length+.4,c.model.length+.4,near)
  if (solids.length) for (let k = 0; k < 2; k++) {
    let moved = false
    for (const offset of bodySamples(c)) {
      const p = translate(c,c.h,offset*off)
      for (let i=0;i<solids.length;i++) {
        const s=solids[i]
        if (s.top <= c.y+.17 || (s.bottom ?? -1) > c.y+c.model.height) continue
        const hit = circleVsSolid(p,r,s)
        if (hit) {
          if(breakPost&&s.type==='bollard'){
            const closing=-(hit.nx*c.vx+hit.nz*c.vz)
            if(closing>4.2&&breakPost(s,Math.atan2(c.vx,-c.vz),closing)){
              // The grid and this step's candidate list must agree. A
              // second bumper sample must not collide with the broken base.
              solids.splice(i--,1)
              recordStrike(c,min(10,2.7+closing*.17),-hit.nx,-hit.nz,offset*off)
              const retained=1-min(.23,(1.16+closing*.031)/hypot(c.vx,c.vz))
              c.vx*=retained;c.vz*=retained
              continue
            }
          }
          pushSolid(c,hit,offset*off)
          p.x += hit.nx * hit.depth
          p.z += hit.nz * hit.depth
          moved = true
        }
      }
    }
    if (!moved) break
  }
  localSpeed(c)
}
export function contacts(a: RoadBody,b: RoadBody): Hit | null {
  if (distSq(a,b)>sq((a.model.length+b.model.length)*.5) || abs(a.y-b.y)>1.3) return null
  let deepest: Hit | null = null
  // Sample both axes for T-bones, including the extended rear compartment.
  for (const dir of a.model.length>6||b.model.length>6?stretched:offsets) {
    const hit = carHit(a,translate(b,b.h,dir*discOffset(b)),carDisc(b))
    if (hit && (!deepest || hit.depth > deepest.depth)) deepest = hit
    const reverse = carHit(b,translate(a,a.h,dir*discOffset(a)),carDisc(a))
    if (reverse && (!deepest || reverse.depth > deepest.depth)) deepest = {nx:-reverse.nx,nz:-reverse.nz,depth:reverse.depth}
  }
  return deepest
}
/** A lateral impulse on a nose or rear corner rotates the struck body.
 * The active driver's yaw assist preserves some steering authority. */
function angularImpact(c: RoadBody,other: RoadBody,nx:number,nz:number,velocity:number){
  const f=sin(c.h),r=cos(c.h)
  const pivot=clamp((other.x-c.x)*f-(other.z-c.z)*r,-discOffset(c),discOffset(c))
  const inertia=(sq(c.model.length)+sq(c.model.width))/12
  const assist=c.role==='player'?.188:c.role==='police'||c.role==='rival'?.32:.773
  const spin=pivot*(nx*r+nz*f)*velocity/inertia
  c.spin=clamp(c.spin+spin*assist,-3.8,3.8)
  return pivot
}
export function collide(a: RoadBody, b: RoadBody, hit: Hit) {
  const {nx,nz,depth} = hit
  const weight = b.model.mass / (a.model.mass + b.model.mass)
  a.x -= nx*depth*weight; a.z -= nz*depth*weight
  b.x += nx*depth*(1-weight); b.z += nz*depth*(1-weight)
  const impact = (a.vx-b.vx)*nx+(a.vz-b.vz)*nz
  if (impact<=0) return 0
  const impulse = 1.27 * impact
  const leverA=angularImpact(a,b,nx,nz,-impulse*weight)
  const leverB=angularImpact(b,a,nx,nz,impulse*(1-weight))
  a.vx -= nx*impulse*weight; a.vz -= nz*impulse*weight
  b.vx += nx*impulse*(1-weight); b.vz += nz*impulse*(1-weight)
  recordStrike(a,impact*(a.role==='player'?max(weight,.65):weight),nx,nz,leverA)
  recordStrike(b,impact*(1-weight),-nx,-nz,leverB)
  localSpeed(a); localSpeed(b)
  return impact
}

// Pitch and roll share the spring stroke at each wheel. A fixed travel
// limit keeps steered tyres clear of the body when braking through a bend.
interface Suspension {
  pitch:number; squat:number; dive:number; roll:number; lean:number
  travel:number; pitchRate:number; rollRate:number
}
const suspension:Partial<Record<CarKind,Suspension>>={
  muscle:   {pitch:.0046, squat:.04, dive:.043,roll:.0056,lean:.064,travel:.064,pitchRate:4.84,rollRate:4.84},
  trail:    {pitch:.0046, squat:.055,dive:.058,roll:.0056,lean:.074,travel:.072,pitchRate:6.13,rollRate:6.13},
  crossover:{pitch:.00235,squat:.026,dive:.031,roll:.0034,lean:.046,travel:.058,pitchRate:8.7, rollRate:9.6},
  hardtop:  {pitch:.0046, squat:.04, dive:.043,roll:.0056,lean:.064,travel:.058,pitchRate:6.75,rollRate:6.75},
  compact:  {pitch:.0034, squat:.03, dive:.034,roll:.0042,lean:.053,travel:.044,pitchRate:7.6, rollRate:8.4},
  lander:   {pitch:.0048, squat:.052,dive:.056,roll:.0068,lean:.084,travel:.081,pitchRate:5.8, rollRate:5.3},
}

/** Arcade bicycle response with a separate lateral velocity. Changing direction doesn't rotate
 * the momentum vector instantly. Releasing the handbrake progressively restores tyre grip. */
export function drive(c: Vehicle, input: DriveInput, city: City, wet: number, dt: number, breakPost?:BreakPost) {
  const {model} = c
  const hardtop=c.kind==='hardtop',compact=c.kind==='compact'
  const limo=c.kind==='limo',muscle=c.kind==='muscle'||hardtop
  const surface = city.surface(c)
  const lander=c.kind==='lander',beach=c.kind==='trail'
  // The Lumera splits torque across both axles. Its road tyres still
  // lose grip in rain and have the normal penalty on loose surfaces.
  const awd=c.kind==='crossover'
  const rainLoss=rainPenalty[c.tune.tyres]*(awd&&surface==='asphalt'?.71:1)
  // A tall, geared SUV ploughs through sand more slowly than the short
  // Keyline. The extra contact patch is most useful on wet grass.
  const grip=surface==='sand'?(beach?.824:lander?.654:.46):
    surface==='grass'?(lander?.906:.67):surface==='water'?.1:1
  const traction=grip*(1-wet*rainLoss)
  c.onRoad = surface === 'asphalt'
  const rolling=surface==='sand'?(beach?2.16:lander?3.17:3.9):
    surface==='grass'?(lander?1.53:2.35):surface==='water'?18:1
  const s = abs(c.speed)
  const throttle = input.gas-input.brake
  const braking = throttle*c.speed < -.25
  c.throttle = damp(c.throttle,braking ? 0 : abs(throttle),limo?4.1:compact?8.6:11,dt)
  if(limo)c.brakePressure=damp(c.brakePressure,braking?abs(throttle):0,braking?6.2:13,dt)
  c.brake = braking || input.handbrake || input.brake > 0 && c.speed >= 0
  const steerRate = !input.steer || input.steer*c.steer<0 ? 6.4 : mix(3.4,2.35,clamp(s/30))
  c.steer = approach(c.steer,input.steer,steerRate*dt*(model.steering?.input??1))
  const pivot = smooth(.1,6,s)
  const drift = input.handbrake && s>3
  // A short wheelbase helps in alleys. Ease the extra lock off at speed.
  const lock=model.steering?.lock??1
  const gain=lock>1?mix(lock,1.02,smooth(8,24,s)):lock
  // Rear-drive torque trades cornering force for longitudinal slip.
  // Backing off the throttle restores rear grip even on a wet bend.
  // The 6S pulls sooner but keeps a little more lateral grip at speed.
  const torque=muscle&&!braking?smooth(hardtop?.27:.36,1,throttle)*(1-.12*c.tune.tyres):0
  const launch=torque*(1-smooth(2,14,s))
  const slide=torque*(hardtop?.82:1)*smooth(4,16,s)*smooth(.06,.79,abs(c.steer))
  const yawTarget = gain * (1+slide*(.14+.23*wet)) * c.steer * sign(c.speed) * pivot * (drift ? 2.38 : 1.65 / (1 + .00105*s*s)) * mix(.7,1,traction)
  c.yawRate = damp(c.yawRate,yawTarget,drift?5.4:model.steering?.response??9,dt)
  c.h = angle(c.h+(c.yawRate+c.spin)*dt)
  c.spin=damp(c.spin,0,c.role==='player'?5.1:2.78,dt)
  localSpeed(c)
  const last = c.speed
  const power = model.power * mix(.58,1,clamp(c.health/55)) * mix(.4,1,traction)
  if (braking) {
    const brakes=stopping[c.tune.brakes]*(hardtop?1.02:muscle?.92:awd?1.085:1)
    c.speed = approach(c.speed,0,brakes * max(.62,traction) * (limo?.32*abs(throttle)+.68*c.brakePressure:abs(throttle)) * dt)
  } else {
    const limit = throttle < 0 ? 13 : model.maxSpeed
    const pedal=limo||compact?sign(throttle)*min(c.throttle,abs(throttle)):throttle
    c.speed += power * (1-launch*(.039+.09*wet)) * pedal * (throttle<0?.72:1) * clamp(1-sq(s/limit)) * dt
  }
  const drag = .56 + .009*s + .00128*s*s + (input.handbrake ? 7.7 : 0)
  c.speed = approach(c.speed,0,drag*rolling*dt)
  const lateralGrip = (drift ? 1.15 : 9.7)*model.grip*traction*(1-slide*(.31+.275*wet))
  c.sideSpeed = c.role==='loose'
    ?approach(c.sideSpeed,0,8.4*traction*dt)
    :damp(c.sideSpeed,0,max(1,lateralGrip),dt)
  if (s < 1.5&&c.role!=='loose') c.sideSpeed = approach(c.sideSpeed,0,2.6*dt)
  c.slip = clamp((abs(c.sideSpeed)-1.2)*.17 + (drift ? .35 : 0))
  const accel=(c.speed-last)/dt
  if(muscle){
    const spin=launch*(2.6+3.4*wet)+slide*(1.5+3*wet)
    c.rearSpin+=spin*dt/model.radius
    c.slip=max(c.slip,clamp(spin*.115))
  }
  const spring=suspension[c.kind]
  if(spring){
    const pitch=clamp(-accel*spring.pitch,-spring.squat,spring.dive)
    const roll=clamp(c.yawRate*c.speed*spring.roll,-spring.lean,spring.lean)
    const stroke=(abs(pitch)*model.wheelbase+abs(roll)*model.width)*.5
    const scale=spring.travel/max(spring.travel,stroke)
    c.pitch=damp(c.pitch,pitch*scale,spring.pitchRate,dt)
    c.roll=damp(c.roll,roll*scale,spring.rollRate,dt)
  }else{
    c.pitch=damp(c.pitch,clamp(accel*-.004,-.065,.08),7,dt)
    c.roll=damp(c.roll,clamp(c.yawRate*c.speed*.0046,-.115,.115),7,dt)
  }
  setSpeed(c,c.speed,c.sideSpeed)
  c.x += c.vx*dt
  c.z += c.vz*dt
  c.wheel += c.speed*dt/model.radius
  resolveWorld(c,city,breakPost)
  const ground = city.ground(c)
  if (ground - c.y > .124 && s>3) c.bounce = .07
  c.y = damp(c.y,ground,17,dt)
  c.bounce = damp(c.bounce,0,9,dt)
  updateMotor(c,dt)
}
