import {abs,angle,bearing,clamp,damp,dampAngle,dist,hypot,max,min,mix,sin,smooth,translate} from '../../core/math'
import type {Pos} from '../../core/math'
import type {City} from '../../world/city'
import {traceBox} from '../../world/spatial'
import type {Report} from './dispatch'

/** A single aircraft stays with the dispatch report for the whole chase.
 * This also keeps the search circle independent of an unseen player's route. */
export class AirSupport implements Pos {
  x:number
  z:number
  y:number
  h:number
  bank=0
  pitch=0
  age=0
  readonly light:Pos={x:0,y:0,z:0}
  blocked=false
  private course:number
  constructor(city:City,report:Report){
    this.course=report.h
    const p=translate(report,this.course,66,-4)
    this.x=p.x
    this.z=p.z
    this.h=bearing(this,report)
    this.y=max(21,this.altitude(city))
    this.update(city,report,0,0)
  }
  private altitude(city:City){
    let top=13.2+sin(this.age*1.37)*.48
    // Start climbing before reaching a roof. Include the rotor disc and
    // leave room for the parapets above the coarse city solids.
    for(const s of city.grid.query(this.x,this.z,144,144)){
      if(s.top<8)continue
      const dx=max(0,abs(this.x-s.x)-s.w*.5),dz=max(0,abs(this.z-s.z)-s.d*.5)
      const gap=max(0,hypot(dx,dz)-6)
      top=max(top,s.top+(s.type==='wall'?6:2.4)-gap*1.22)
    }
    return top
  }
  update(city:City,report:Report,unseen:number,dt:number){
    this.age+=dt
    const t=this.age,search=smooth(.8,3.6,unseen)
    const travelling=report.driving&&report.speed>5&&unseen<1.5
    this.course=travelling?dampAngle(this.course,report.h,1.45,dt):this.course+smooth(2,6,t)*dt*.29
    const goal=translate(report,this.course,40+4*sin(t*.61),-5+sin(t*.92)*4.5)
    const d=dist(this,goal)
    const advance=min(1-Math.exp(-dt*1.46),dt*43/max(.01,d))
    this.x=mix(this.x,goal.x,advance)
    this.z=mix(this.z,goal.z,advance)
    const floor=this.altitude(city)
    this.y=max(floor,damp(this.y,floor+.45,1.3,dt))
    const heading=bearing(this,report)+.52*sin(t*.51)
    this.bank=damp(this.bank,clamp(angle(heading-this.h)*.46,-.24,.24),3,dt)
    this.pitch=damp(this.pitch,-.13*smooth(2,27,d),3,dt)
    this.h=dampAngle(this.h,heading,2.35,dt)
    const radius=.65+search*10
    this.light.x=report.x+sin(t*1.9)*radius
    this.light.z=report.z+sin(t*2.75)*radius*.74
    this.light.y=city.ground(this.light)+.055
    this.clipLight(city)
  }
  private clipLight(city:City){
    const b=this.light,x=this.x,z=this.z,y=this.y-1
    let end=1
    for(const s of city.grid.query((b.x+x)*.5,(b.z+z)*.5,abs(b.x-x),abs(b.z-z))){
      if(s.type!=='wall'||s.top<=b.y)continue
      const t=max(traceBox(this,b,s),clamp((y-s.top)/(y-b.y)))
      if(t>=end)continue
      const dx=abs(mix(x,b.x,t)-s.x),dz=abs(mix(z,b.z,t)-s.z)
      if(dx<=s.w*.5+.001&&dz<=s.d*.5+.001)end=t
    }
    this.blocked=end<1
    b.x=mix(x,b.x,end)
    b.y=mix(y,b.y,end)
    b.z=mix(z,b.z,end)
  }
}
