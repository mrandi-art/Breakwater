import {abs,clamp,cos,distSq,hypot,max,sin,smooth,sq} from '../core/math'
import type {Point} from '../core/math'
import type {Vehicle} from './vehicle'
import type {Bike} from './motorcycles'
import type {City} from '../world/city'

export const trackLife=56
export const trackLimit=1792
export const cloudLimit=512
export interface Strip extends Point {
  y:number
  ax:number;az:number;leftX:number;leftZ:number;rightX:number;rightZ:number
  start:number;end:number;ageAt:number
  textureAt:number;length:number
}
export type Medium='rubber'|'mist'|'grass'|'sand'|'surf'
export interface Kickup extends Point {
  medium:Medium
  y:number;vx:number;vz:number;power:number;at:number;seed:number
}

class Ring<T> {
  private pool:T[]=[]
  head=0
  length=0
  constructor(readonly limit:number){}
  add(item:T) {
    this.pool[(this.head+this.length)%this.limit]=item
    if(this.length===this.limit)this.head=(this.head+1)%this.limit
    else this.length++
  }
  shift() {
    if(this.length){
      this.length--
      this.head=(this.head+1)%this.limit
    }
  }
  get(i:number){return this.pool[(this.head+i)%this.limit]}
  clear(){this.head=this.length=0}
}

interface Patch extends Point {
  y:number;nx:number;nz:number;power:number;at:number;along:number
}
type Print=[Patch?,Patch?,Patch?,Patch?]

/** Sample contact patches after the solver, independently of display rate.
 * Rubber persists in simulation time. Water advances the wear clock so marks
 * washed away by a shower cannot reappear when the road dries. */
export class TyreTrails {
  readonly strips=new Ring<Strip>(trackLimit)
  readonly clouds=new Ring<Kickup>(cloudLimit)
  private previous=new WeakMap<Vehicle|Bike,Print>()
  wear=0
  private tick=0
  clear(){
    this.strips.clear()
    this.clouds.clear()
    this.previous=new WeakMap()
  }
  private mark(prints:Print,index:number,x:number,y:number,z:number,at:number,power:number,width:number){
    const old=prints[index]
    if(!old||at-old.at>.14||at<old.at||abs(old.y-y)>.05||sq(x-old.x)+sq(z-old.z)>sq(2.4)){
      prints[index]={x,y,z,nx:0,nz:0,power:0,at,along:0}
      return
    }
    const dx=x-old.x,dz=z-old.z
    const length=hypot(dx,dz)
    if(length<.241)return
    let nx=-dz/length*width,nz=dx/length*width
    if(nx*old.nx+nz*old.nz<0){nx=-nx;nz=-nz}
    const start=old.nx||old.nz
    this.strips.add({ax:old.x,az:old.z,x,y,z,leftX:start?old.nx:nx,leftZ:start?old.nz:nz,rightX:nx,rightZ:nz,
      start:old.power,end:power,ageAt:this.wear,textureAt:old.along,length})
    old.x=x;old.y=y;old.z=z;old.nx=nx;old.nz=nz
    old.power=power;old.at=at;old.along+=length
  }
  private sample(c:Vehicle|Bike,city:City,at:number,wet:number,player:boolean){
    const speed=hypot(c.vx,c.vz)
    if(speed<2.1){this.previous.delete(c);return}
    const moving=smooth(2.1,7.7,speed)
    const gripLoss=max(c.slip,clamp((abs(c.sideSpeed)-1.2)*.17))
    const braking=c.brake&&c.role!=='traffic'?smooth(9,22,abs(c.speed)):0
    const rear=moving*max(smooth(.18,.94,gripLoss),braking*.54)
    const front=moving*max(smooth(.57,1,gripLoss)*.34,braking*.71)
    const dry=1-smooth(.04,.81,wet)
    const deposit=rear*dry>.015||front*dry>.015
    const bike='spot' in c
    const id=bike?c.kind==='sport'?-3:-2:c.id
    const emit=(this.tick+id)%(player?3:5)===0
    if(!deposit&&this.previous.has(c))this.previous.delete(c)
    if(!deposit&&!emit)return
    let prints=this.previous.get(c)
    if(!prints&&deposit){prints=[];this.previous.set(c,prints)}
    const s=sin(c.h),b=cos(c.h)
    const {width,radius,wheelbase}=c.model
    const halfTrack=width*.5-radius*.322
    const point={x:0,z:0}
    for(let i=0;i<4;i++){
      if(bike&&i%2)continue
      const aft=i<2
      const amount=(aft?rear:front)*dry
      if(amount<=.015&&!aft)break
      const side=i%2?1:-1
      const lateral=bike?(aft?c.model.radius:c.model.nose)*.12*sin(c.lean):side*halfTrack
      const forward=(aft?-.5:.5)*wheelbase
      const x=point.x=c.x+b*lateral+s*forward
      const z=point.z=c.z+s*lateral-b*forward
      const ground=city.ground(point)
      const surface=city.surface(point)
      if(abs(c.y-ground)>.26&&surface!=='water'){
        if(prints)prints[i]=undefined
        continue
      }
      const hard=surface==='asphalt'||surface==='concrete'
      if(hard&&amount>.015&&prints)this.mark(prints,i,x,ground,z,at,amount,bike?(aft?.079:.053):radius*.378)
      else if(prints)prints[i]=undefined
      if(!emit||!aft)continue
      let medium:Medium,power:number
      if(surface==='sand'||surface==='grass'){
        medium=surface
        power=moving*(.48+rear*.52)*(1-.72*wet)
      }else if(surface==='water'){
        medium='surf'
        power=moving
      }else if(wet>.12){
        medium='mist'
        power=smooth(.12,.88,wet)*smooth(3,18,speed)*(.75+.25*gripLoss)
      }else{
        medium='rubber'
        power=rear*dry
      }
      if(power<.047)continue
      const seed=this.tick*17+id*145+side*43
      const fan=(bike?sin(seed*17)*.6:side)*(medium==='surf'?3.4:medium==='mist'?1.65:.57)
      const drag=medium==='mist'?.34:.18
      this.clouds.add({x,z,y:ground+.097,medium,power,at,seed,vx:c.vx*drag+b*fan,vz:c.vz*drag+s*fan})
    }
  }
  update(city:City,cars:readonly Vehicle[],target:Point,ride:Vehicle|Bike|null,at:number,dt:number,wet:number){
    this.wear+=dt*(1+wet*9)
    this.tick++
    while(this.strips.length&&this.wear-this.strips.get(0).ageAt>trackLife)this.strips.shift()
    while(this.clouds.length&&at-this.clouds.get(0).at>1.54)this.clouds.shift()
    // Reserve the newest slots for the player's wheels in heavy rain.
    for(const c of cars){
      if(c===ride||c.role==='parked'||distSq(c,target)>sq(59))continue
      if(c.role==='traffic'&&(wet<=.12||(this.tick+c.id)%5!==0))continue
      this.sample(c,city,at,wet,false)
    }
    if(ride)this.sample(ride,city,at,wet,true)
  }
}
