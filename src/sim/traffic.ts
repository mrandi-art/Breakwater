import { abs, along, angle, approach, bearing, clamp, cos, damp, dist, distSq, max, min, PI, Random, sign, sin, smooth, sqrt, translate } from '../core/math'
import type { Point, Pose } from '../core/math'
import { streetFleet } from './street-fleet'
import { passingPose, tryPass } from './traffic-pass'
import type { Detour } from './traffic-pass'
import { LANE, PARK, START, crossing, lanePose, other, signal } from '../world/roads'
import type { Road, Junction } from '../world/roads'
import type { City } from '../world/city'
import { car, models, resetCar, setSpeed } from './vehicle'
import type { CarKind, Vehicle } from './vehicle'

const kinds: CarKind[] = ['sedan','sedan','sedan','sedan','suv','suv','suv','truck','truck','coupe','cabrio']
const curve = 10
const braking = 7.4 // m/s²
const stoppedGap = 10.94
const noseRoom=crossing.queue-crossing.bar-crossing.thickness*.5-crossing.clearance
// Queue distances already allow for a Foreman. Only longer bodies need
// extra room beyond the normal stop, following and pedestrian margins.
const overhang=(c:Vehicle)=>max(0,(c.model.length-models.truck.length)*.5)
const obstacleWidth=(relativeHeading:number,extra:number,base=2.13)=>base+(1.66+extra)*abs(sin(relativeHeading))
interface Driver {
  auto: Vehicle
  road: Road
  reverse: boolean
  to: Junction
  next: Road
  s: number
  cruise: number
  held: number
  approachOffset:number
  committed: boolean
  turn: number
  detour: Detour|null
  checkAt: number
  merge?:{start:number;span:number;offset:number}
}
function choose(rng: Random, r: Road, junction: Junction) {
  const straight = junction.roads.find(n=>n!==r && n.vertical===r.vertical)
  if (straight && rng.chance(.65)) return straight
  return rng.pick(junction.roads.filter(n=>n!==r))
}
function changeHeading(d: Driver) {
  const incoming = d.road.h + (d.reverse?PI:0)
  const outgoing = d.next.h + (d.next.a===d.to?0:PI)
  return angle(outgoing-incoming)
}
function laneAt(d: Driver): Pose {
  if(d.detour)return passingPose(d.detour,d.road,d.reverse,d.s)
  const position=d.s-d.approachOffset
  const left = d.road.len - position
  if(d.merge){
    const {start,span,offset}=d.merge
    if(d.s>=start+span)d.merge=undefined
    else {
      const x=(s:number)=>offset*smooth(span,0,s-start)
      const a=lanePose(d.road,d.reverse,d.s,LANE+x(d.s))
      a.h+=Math.atan((x(d.s+.17)-x(d.s-.17))/.34)
      return a
    }
  }
  if (left >= curve) return lanePose(d.road,d.reverse,position)
  const start = lanePose(d.road,d.reverse,d.road.len - curve)
  const end = lanePose(d.next,d.next.b===d.to,curve)
  const t = clamp(.5-left/(2*curve))
  const center = translate(start,start.h,curve - sign(Math.round(d.turn))*LANE)
  const a = along(start,center,t), b = along(center,end,t)
  return {...along(a,b,t),h:bearing(a,b)}
}
export class Traffic {
  autos: Vehicle[] = []
  drivers: Driver[] = []
  private rng = new Random(28411)
  private active = new Map<number,Driver>()
  private occupied = new Map<number,Driver>()
  private nextId = 1
  private curb = new WeakMap<Vehicle,Pose>()
  private waiting = new Map<number,number>()
  private lanes:Driver[][]=[]
  private temporary=new Set<Vehicle>()
  constructor(readonly city: City) {
    const rng = this.rng
    for (const r of city.roads.roads) {
      const beach = r.vertical && r.x===0
      if (!r.bridge) for (const reverse of [false,true]) {
        if (!beach && rng.chance(.25)) continue
        const count = beach ? rng.int(3,6) : rng.int(0,3)
        for (let k=0; k<count; k++) {
          const s = 13+(r.len-26)*((k+rng.range(.16,.83))/count)
          const pose = lanePose(r,reverse,s,PARK+rng.range(-.19,.25))
          if (distSq(pose,START)<125 || abs(pose.z-91)<6 && pose.x>0 && beach) continue
          pose.h += rng.range(-.024,.024)
          this.create(pose, rng.pick(kinds),'parked')
        }
      }
      for (const reverse of [true,false]) {
        if (distSq(r,START)<45*45) continue
        if (rng.chance(beach?.86:.42)) this.addDriver(r,reverse,rng.range(14,r.len-16))
      }
    }
    streetFleet(city,this.autos)
    const street = city.roads.nearest(START).road
    this.create(lanePose(street,true,street.b.z-91,PARK),'suv','parked',0x263642)
    this.addDriver(street,false,36,'suv',0xf7f2e9)
    this.addDriver(street,false,18,'sedan',0x1b272c)
    this.addDriver(street,true,86,'sedan',0x376e81)
    for(const c of this.autos)if(c.role==='parked')this.curb.set(c,{x:c.x,z:c.z,h:c.h})
    this.lanes=Array.from({length:city.roads.roads.length*2},()=>[])
  }
  create(pose: Pose, kind: CarKind, role: Vehicle['role'], color = this.rng.pick(models[kind].colors)) {
    const c = car(this.nextId++,pose,kind,color,role)
    c.y = this.city.ground(c)
    this.autos.push(c)
    return c
  }
  addDriver(r: Road, reverse: boolean, s: number, kind = this.rng.pick(kinds), color?: number) {
    const c = this.create(lanePose(r,reverse,s),kind,'traffic',color)
    const d=this.assign(c,r,reverse,s)
    setSpeed(c,d.cruise)
  }
  /** A stopped car needs a clear footprint and enough road behind it for
   * approaching drivers to brake. Leave parallel lanes and departing cars alone. */
  clearForSpawn(p:Pose,vehicle:Vehicle|null) {
    const extra=vehicle?overhang(vehicle):0
    for(const c of this.autos){
      if(c===vehicle)continue
      const gap=max(6.27,(c.model.length+(vehicle?.model.length??0))*.5+.25)
      if(distSq(c,p)<gap*gap)return false
      if(c.role!=='traffic'||c.speed<=0)continue
      const dx=p.x-c.x,dz=p.z-c.z
      const ahead=dx*sin(c.h)-dz*cos(c.h)
      const room=vehicle?stoppedGap+extra+overhang(c):gap
      if(ahead<=0||ahead>=room+c.speed*c.speed/(2*braking))continue
      const across=abs(dx*cos(c.h)+dz*sin(c.h))
      if(across<=(vehicle?obstacleWidth(p.h-c.h,extra):1.64))return false
    }
    return true
  }
  private assign(c:Vehicle,r:Road,reverse:boolean,s:number){
    const to = reverse?r.a:r.b
    const cruise = this.rng.range(8.6,14.2)
    const d: Driver = {auto:c, road:r,reverse,to, next:choose(this.rng,r,to), s,cruise,held:0,approachOffset:0,committed:false,turn:0,detour:null,checkAt:0}
    d.turn = changeHeading(d)
    this.drivers.push(d)
    this.active.set(c.id,d)
    return d
  }
  /** Coast across the timing line, then merge smoothly back into regular
   * circulation. Unload these extra participants once they are out of view. */
  retire(c:Vehicle){
    if(c.role!=='rival')return
    this.temporary.add(c)
    const {road:r,t}=this.city.roads.nearest(c)
    const reverse=cos(c.h-r.h)<0
    const s=r.len*(reverse?1-t:t)
    const line=lanePose(r,reverse,s)
    const offset=(c.x-line.x)*cos(line.h)+(c.z-line.z)*sin(line.h)
    if(s<10||s>r.len-26||abs(offset)>7.4||abs(angle(line.h-c.h))>.9){
      c.role='loose';return
    }
    c.role='traffic'
    const d=this.assign(c,r,reverse,s)
    setSpeed(c,clamp(c.speed,6,17))
    d.merge={start:s,span:min(r.len-s-10,24),offset}
    this.waiting.delete(c.id)
  }
  /** An abandoned patrol is still a physical car until it leaves the scene. */
  abandon(c:Vehicle){
    if(c.role==='loose')this.temporary.add(c)
  }
  /** A low-speed tap in a queue should not strand the leading car forever.
   * Keep its lane and junction reservation unless the impact breaks its line. */
  afterContact(c:Vehicle,impact:number,depth:number){
    if(c.role==='traffic'){
      if(impact<2.25&&depth<.127&&abs(c.sideSpeed)<1.95&&this.active.has(c.id)){
        c.spin=0
        return
      }
      this.removeDriver(c)
      c.role='loose'
    }else if(c.role==='parked')c.role='loose'
  }
  /** Tow crash debris and clear both ends of the trip to the station.
   * Keep vehicle identities intact for the garage, jobs and renderer. */
  afterArrest(home:Vehicle,scene:Point,exitRadius:number){
    const roads=this.city.roads.roads
    const reserved=(p:Point)=>distSq(p,home)<exitRadius**2||distSq(p,scene)<11**2
    for(const c of this.autos.slice()){
      if(c===home||c.role==='rival'||c.role==='police')continue
      const curb=this.curb.get(c)
      const displaced=curb&&distSq(c,curb)>.16
      if(!reserved(c)&&!displaced&&c.role!=='loose'&&!(c.role==='parked'&&c.driver!==null))continue
      if(c.ignition!==undefined||c.wreckedAt!==undefined||c.service||c.kind==='patrol'){
        this.remove(c)
        continue
      }
      const clear=(p:Pose)=>!reserved(p)&&!this.autos.some(b=>b!==c&&
        distSq(b,p)<((c.model.length+b.model.length)*.5+.75)**2)
      const driving=c.driver!==null
      let pose=curb&&clear(curb)?curb:null
      let lane:Road|undefined,reverse=false,s=0
      // Each car tries different streets first. Check earlier relocations
      // too, so even a completely blocked station has a clear exit.
      for(let i=0;!pose&&i<roads.length;i++){
        const r=roads[(c.id*17+i)%roads.length]
        if(r.bridge)continue
        for(const side of [false,true]){
          s=r.len*.5
          const p=lanePose(r,side,s,driving?LANE:PARK)
          if(!clear(p)||!this.city.isFree(p,c.model.width*.5+.12))continue
          pose=p;lane=r;reverse=side
          break
        }
      }
      if(!pose)continue
      this.removeDriver(c)
      this.waiting.delete(c.id)
      resetCar(c,pose)
      c.y=this.city.ground(c)
      c.lastHit=c.throttle=0
      if(driving&&lane){
        c.role='traffic'
        this.assign(c,lane,reverse,s)
      }else{
        c.role='loose'
        this.curb.set(c,pose)
      }
    }
  }
  removeDriver(c: Vehicle) {
    const d = this.active.get(c.id)
    if (d) {
      this.active.delete(c.id)
      this.drivers.splice(this.drivers.indexOf(d),1)
      if (this.occupied.get(d.to.id)===d) this.occupied.delete(d.to.id)
    }
  }
  remove(c: Vehicle) {
    this.removeDriver(c)
    this.temporary.delete(c)
    this.waiting.delete(c.id)
    const i = this.autos.indexOf(c)
    if (i>=0) this.autos.splice(i,1)
  }
  closest(p: Point,r: number, stopped = true) {
    let auto: Vehicle | null = null
    for (const c of this.autos) {
      if(c.service||c.wreckedAt!==undefined||c.ignition!==undefined)continue
      if (stopped && abs(c.speed)>4) continue
      // A person coming from either end of a stretch can still reach its doors.
      const d = dist(c,p)-overhang(c)
      if (d<r) {r=d;auto=c}
    }
    return auto
  }
  update(time: number, dt: number, p: Point, person?:Point, landing?:Pose) {
    for(const c of this.temporary){
      if(c.role==='player'||c.hot||c.owner)this.temporary.delete(c)
      else if(distSq(c,p)>152*152)this.remove(c)
    }
    const obstacles:(Vehicle|Pose)[]=[]
    if(landing)obstacles.push(landing)
    for(const c of this.autos) {
      if(c.role==='traffic')continue
      if(c.role==='parked'){
        const original=this.curb.get(c)
        if(original&&distSq(c,original)<.16)continue
      }
      if(abs(c.speed)<.32&&abs(c.sideSpeed)<.32)this.waiting.set(c.id,(this.waiting.get(c.id)??0)+dt)
      else this.waiting.delete(c.id)
      obstacles.push(c)
    }
    for(const lane of this.lanes)lane.length=0
    for(const d of this.drivers)this.lanes[2*d.road.id+Number(d.reverse)].push(d)
    for (const d of this.drivers) {
      const c = d.auto
      const margin = d.road.len-d.s,extra=overhang(c)
      const visible = distSq(c,p) < 220*220
      if(d.detour&&d.s>=d.detour.end)d.detour=null
      let target = d.cruise, signalQueue=false, following=0
      if (margin < 26 && abs(d.turn)>.3) target = min(target, (d.turn>0 ? 8 : 10) + max(0,margin-15)*.38)
      const outgoing=this.lanes[2*d.next.id+Number(d.next.b===d.to)]
      if (margin < 31 && !d.committed) {
        const green = signal(d.to,d.road.vertical,time)==='green'
        // Reserve the crossing before the last safe braking point. Do not
        // release until the whole car has cleared the receiving lane.
        const free = !this.occupied.has(d.to.id)&&!outgoing.some(n=>n.s<crossing.exit)
        if (green && free && margin < max(14.8,11.48+c.speed*c.speed/14.2)) {
          d.committed = true
          this.occupied.set(d.to.id,d)
        } else if (!green || !free) {
          signalQueue=d.to.signal
          target = min(target,sqrt(max(0,margin-crossing.queue)*9.4))
        }
      }
      if(margin<22&&d.committed)for(const od of outgoing) {
        const gap=margin+od.s-7.1-extra-overhang(od.auto)
        target=min(target,sqrt(max(0,gap*7+od.auto.speed*od.auto.speed)))
      }
      for (const od of this.lanes[2*d.road.id+Number(d.reverse)]) {
        if (od===d || od.s<=d.s) continue
        // A longer bonnet moves the entire line back, including short followers.
        if(od.approachOffset)following=max(following,od.approachOffset*smooth(21,8,od.s-d.s))
        const stop = od.s - d.s - 6.6 - extra - overhang(od.auto)
        target = min(target,sqrt(max(0, stop*9 + od.auto.speed*od.auto.speed)))
      }
      if(d.detour)target=min(target,8.2)
      for (const a of obstacles) {
        if (distSq(c,a)>31*31||a===d.detour?.obstacle) continue
        const dx=a.x-c.x, dz=a.z-c.z
        const f=dx*sin(c.h)-dz*cos(c.h)
        const r=dx*cos(c.h)+dz*sin(c.h)
        const car='model' in a?a:undefined
        const length=car?overhang(car):.22
        if(f<=0||abs(r)>obstacleWidth(a.h-c.h,length,car?2.13:2.4))continue
        const waiting=car?this.waiting.get(car.id)??0:0
        const bypass=!car||car.role==='parked'||car.role==='player'&&waiting>2.24||car.role==='loose'&&waiting>.32
        if(bypass&&!d.detour&&!d.merge&&!d.approachOffset&&f<24&&f>=8.7&&d.checkAt<=time){
          d.detour=tryPass(c,d.road,d.reverse,d.s,a,f,r,this.autos,person)
          d.checkAt=time+.41
          if(d.detour){target=min(target,8.2);continue}
        }
        const moving=car?max(0,car.vx*sin(c.h)-car.vz*cos(c.h)):0
        const buffer=bypass||waiting>.1&&car?.role==='player'?stoppedGap:6.62
        target = min(target,sqrt(max(0,(f-buffer-extra-length)*11+moving*moving)))
      }
      if(visible&&person&&distSq(c,person)<20*20){
        const dx=person.x-c.x,dz=person.z-c.z
        const f=dx*sin(c.h)-dz*cos(c.h)
        if(f>0&&abs(dx*cos(c.h)+dz*sin(c.h))<1.64)target=min(target,sqrt(max(0,(f-4.78-extra)*11)))
      }
      d.held = target<.2 ? d.held+dt : 0
      c.brake = target < c.speed-1 || target<1
      const speed = approach(c.speed,target,dt*(target>c.speed?3.85:braking))
      d.s += speed*dt * (margin<curve && d.turn>.5 ? 1.48 : 1)
      if (d.s >= d.road.len+curve) {
        d.s -= d.road.len
        if (this.occupied.get(d.to.id)===d) this.occupied.delete(d.to.id)
        d.committed=false
        d.detour=null
        d.road = d.next
        d.reverse = d.road.b===d.to
        d.to=other(d.road,d.to)
        d.next=choose(this.rng,d.road,d.to)
        d.turn=changeHeading(d)
      }
      // Keep the schedule in d.s so reservations, turn selection and green
      // lights don't depend on body style. Move the actual car and its wheels
      // a little less on the approach, then make up the distance on departure.
      // Limit both adjustments by distance travelled so a car never slides
      // backwards or creeps while completely stopped.
      const last=d.approachOffset
      const nose=signalQueue?max(0,c.model.length*.5-noseRoom)*smooth(23,14,margin):0
      const offset=d.merge||d.detour?0:max(following,nose)
      const rate=offset>last?min(speed*.5,2.75):min(speed*.38,2.64)
      d.approachOffset=approach(last,offset,dt*rate)
      const pose=laneAt(d)
      c.x=pose.x; c.z=pose.z
      const delta=angle(pose.h-c.h)
      c.h=angle(pose.h)
      c.wheel+=(speed*dt+last-d.approachOffset)/c.model.radius
      c.steer = damp(c.steer,clamp(delta/max(.001,dt*speed)*5.06,-.74,.74),8,dt)
      setSpeed(c,speed)
    }
  }
}
