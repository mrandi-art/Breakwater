import {abs,clamp,cos,distSq,inside,max,sin,sq,translate} from '../core/math'
import type {Pos} from '../core/math'
import {airframe,airfields,padRadius} from '../world/airfields'
import type {LandingPad} from '../world/airfields'
import {onRoof,roof,roofPalms,roofY} from '../world/orla'
import {wheel} from '../world/pier'
import type {Solid} from '../world/spatial'
import {circleVsSolid} from '../world/spatial'
import {carHit} from './vehicle'
import {EAST_SHORE,NORTH_SHORE,onBridge,openWater,SOUTH_SHORE,WEST_SHORE} from '../world/roads'
import type {Game} from './game'

export const ceiling=142
export const crossingHeight=99

// Skid height is measured above city datum. A mast or crown can be
// several metres taller and wider than its collision box at street level.
const wheelSweep:Solid={
  type:'wall',x:wheel.x,z:wheel.z,w:6.4,d:wheel.radius*2+4.3,
  top:wheel.y+wheel.radius+1.95
}
// Palm crowns extend past the slim planter collision used on foot.
const terraceCrowns:Solid[]=roofPalms.map((p,i)=>({...p,w:2.85,d:2.85,round:true,
  type:'wall',bottom:roofY+1.8,top:roofY+3.46+i%3*.68,deck:false}))
// Detailed roofs already have exact ledges and plant. Retain the taller
// envelope for pitched roofs, the observation wheel and Hotel Orla's stage.
const top=(s:Solid)=>s.top+(s.deck!==undefined?.23:s.type==='wall'&&s.top>5?3.65:s.type==='tree'?1.35:.37)
function extent(s:Solid,base:number){
  if(s.type==='tree')return airframe.rotor+3.6
  if(s.top-base<=2.48)return 2.72
  if(s.deck!==undefined)return airframe.rotor+.32
  return s.type==='wall'?airframe.tail+.48:airframe.rotor+.63
}
export interface Aircraft extends Pos {vx:number;vz:number;h?:number}
const skids=[[-1.88,-1.16],[-1.88,1.16],[2.16,-1.16],[2.16,1.16]]

export class Airspace {
  private near:Solid[]=[]
  private at={x:0,z:0}
  floor=0
  surface='Pad'
  pad:LandingPad|null=null
  clear=false
  passing=false
  impact=0
  caution=''
  // Push the craft along a facade when the attempted move is below the
  // rooftop. The downward pass handles a separate descent onto the roof.
  private deflect(f:Aircraft,s:Solid,base:number){
    if(f.y>=top(s)||s.top<=base+.01)return
    const r=extent(s,base),hit=circleVsSolid(f,r,s)
    if(!hit)return
    const {nx,nz,depth}=hit
    if(depth>1.7)return
    const inward=-(f.vx*nx+f.vz*nz)
    f.x+=nx*(depth+.01)
    f.z+=nz*(depth+.01)
    if(inward>0){
      this.impact=max(this.impact,inward)
      f.vx+=nx*inward*1.105
      f.vz+=nz*inward*1.105
      this.caution='Climb to clear'
    }
  }
  private limit(g:Game,p:Aircraft){
    const base=g.city.ground(p),deck=onRoof(p)?roof:g.city.roofAt(p,p.y)
    this.floor=base
    this.pad=null
    this.surface=deck?'Roof':onBridge(p)?'Bridge':g.city.roads.roadAt(p)?'Street':g.city.surface(p)==='sand'?'Beach':'Ground'
    let clear=!openWater(p)
    for(const pad of airfields)if(distSq(p,pad)<sq(padRadius-2.47)){
      this.pad=pad
      this.surface='Pad'
      this.floor=pad.y
      break
    }
    const h=p.h??0
    if(!this.pad){
      // Sample both ends of both skids. A kerb is fine, a cliff or a
      // missing corner of a roof isn't. Rest on the highest contact.
      const dx=sin(h),dz=-cos(h)
      for(const [forward,side] of skids){
        this.at.x=p.x+dx*forward-dz*side
        this.at.z=p.z+dz*forward+dx*side
        const y=g.city.ground(this.at,p.y)
        if(openWater(this.at)||abs(y-base)>.27||deck&&!inside(this.at,deck,-.22))clear=false
        else this.floor=max(this.floor,y)
      }
    }
    if(!clear){
      this.caution=openWater(p)?'Over water':deck?'Roof edge':'Uneven ground'
      this.floor=max(this.floor+1.78,1.56)
    }
    const tail=translate(p,h,-airframe.tail+.58)
    for(const s of this.near){
      if(s.top<=base+.01)continue
      if(!circleVsSolid(p,extent(s,base),s)&&!(s.top>base+.88&&circleVsSolid(tail,.82,s)))continue
      this.floor=max(this.floor,top(s))
      clear=false
      this.caution='Obstructed'
    }
    // Compare the skid footprint against the actual vehicle, so a car in
    // an adjacent lane can pass and street traffic can't block a roof.
    const nose=translate(p,h,1.35),aft=translate(p,h,-1.24)
    let transient=clear
    for(const c of g.autos)if(c.y+c.model.height>base&&distSq(p,c)<sq(c.model.length*.5+2.85)&&
        (carHit(c,nose,1.47)||carHit(c,p,1.47)||carHit(c,aft,1.47))){
      this.floor=max(this.floor,c.y+c.model.height+.68)
      transient=transient&&c.role==='traffic'&&abs(c.speed)>.9
      clear=false
      this.caution='Traffic below'
    }
    for(const b of g.bikes.all)if(b.y+b.model.height>base&&distSq(p,b)<sq(4.5)&&
        (carHit(b,nose,1.47)||carHit(b,p,1.47)||carHit(b,aft,1.47))){
      this.floor=max(this.floor,b.y+b.model.height+.88)
      transient=false
      clear=false
      this.caution='Obstructed'
    }
    this.passing=!clear&&transient
    this.clear=clear
  }
  inspect(g:Game,f:Aircraft,move=true){
    this.caution=''
    this.impact=0
    // The flying envelope extends beyond the walk/swim limits so a long
    // turn along the shore doesn't hold the aircraft against the map edge.
    if(move){
      const x=clamp(f.x,WEST_SHORE-129,EAST_SHORE+129)
      const z=clamp(f.z,NORTH_SHORE-129,SOUTH_SHORE+129)
      if(x!==f.x||z!==f.z){
        if(x!==f.x)f.vx=0
        if(z!==f.z)f.vz=0
        f.x=x;f.z=z
        this.caution='City limit'
      }
    }
    g.city.grid.query(f.x,f.z,26,26,this.near)
    if(distSq(f,wheel)<sq(44))this.near.push(wheelSweep)
    if(inside(f,roof,10))this.near.push(...terraceCrowns)
    if(move){
      const base=g.city.ground(f)
      for(let i=0;i<2;i++)for(const s of this.near)this.deflect(f,s,base)
    }
    this.limit(g,f)
    return this.floor
  }
}
