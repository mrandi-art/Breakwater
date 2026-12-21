import {abs,clamp,cos,distSq,hypot,max,min,mix,sin,smooth,translate} from '../../core/math'
import type {Point,Pose,Pos} from '../../core/math'
import type {City} from '../../world/city'
import {circleVsSolid} from '../../world/spatial'
import type {Hit,Solid} from '../../world/spatial'
import {carHit} from '../vehicle'
import type {RoadBody,Vehicle} from '../vehicle'

export type Actor=Pose & {y:number;speed:number;stride:number}
export type Reaction='stumble'|'brace'|'tumble'
interface Particle extends Pos {
  px:number; py:number; pz:number
  radius:number; weight:number
}
interface Link {a:Particle;b:Particle;lo:number;hi:number}
const dt0=1/60

// Cancel incoming normal velocity. Applying a geometric correction as an
// impulse would keep launching the same joint when it is pinned against a car.
function slide(p:Particle,{nx,nz,depth}:Hit){
  const inward=min(0,(p.x-p.px)*nx+(p.z-p.pz)*nz)
  p.x+=nx*depth;p.z+=nz*depth
  p.px+=nx*(depth+inward);p.pz+=nz*(depth+inward)
}

/** Keep the knee on the forward side of the hip–ankle line (elbow behind
 * the shoulder–hand line). The pole follows the torso, even on its side. */
function bend(a:Particle,j:Particle,b:Particle,x:number,y:number,z:number){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  const t=(dx*x+dy*y+dz*z)/max(.0001,dx*dx+dy*dy+dz*dz)
  x-=dx*t;y-=dy*t;z-=dz*t
  const l2=x*x+y*y+z*z
  if(l2<.025)return
  const amount=((j.x-a.x)*x+(j.y-a.y)*y+(j.z-a.z)*z)
  const depth=(.024*Math.sqrt(l2)-amount)/l2
  if(depth<=0)return
  const k=min(depth,.031)
  // Limit geometry without adding all the bend correction to the velocity.
  shift(j,x,y,z,k*.7)
  shift(a,x,y,z,-k*.3)
  shift(b,x,y,z,-k*.3)
}
function shift(p:Particle,x:number,y:number,z:number,k:number){
  p.x+=x*k;p.y+=y*k;p.z+=z*k
  p.px+=x*k*.76;p.py+=y*k*.76;p.pz+=z*k*.76
}

// Resolve contact between two capsules at the closest pair of points.
// Endpoint links alone let a knee go through the opposite thigh.
function separateLegs(a:Particle,b:Particle,c:Particle,d:Particle,r:number){
  const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z
  const vx=d.x-c.x,vy=d.y-c.y,vz=d.z-c.z
  const wx=a.x-c.x,wy=a.y-c.y,wz=a.z-c.z
  const uu=ux*ux+uy*uy+uz*uz,vv=vx*vx+vy*vy+vz*vz
  if(uu<1e-8||vv<1e-8)return
  const uv=ux*vx+uy*vy+uz*vz,uw=ux*wx+uy*wy+uz*wz,vw=vx*wx+vy*wy+vz*wz
  const det=uu*vv-uv*uv
  let s=det>1e-9?clamp((uv*vw-vv*uw)/det):0
  const t=clamp((uv*s+vw)/vv)
  s=clamp((uv*t-uw)/uu)
  const x=wx+s*ux-t*vx,y=wy+s*uy-t*vy,z=wz+s*uz-t*vz
  const d2=x*x+y*y+z*z
  if(d2>=r*r||d2<1e-12)return
  const wa=a.weight*(1-s),wb=b.weight*s,wc=c.weight*(1-t),wd=d.weight*t
  const k=(r/Math.sqrt(d2)-1)/(wa*(1-s)+wb*s+wc*(1-t)+wd*t)
  shift(a,x,y,z,k*wa)
  shift(b,x,y,z,k*wb)
  shift(c,x,y,z,-k*wc)
  shift(d,x,y,z,-k*wd)
}

// Limit hip flexion relative to the moving chest. Sideways bends and
// tucked knees are possible without folding a thigh through the torso.
function hipLimit(hip:Particle,p:Particle,x:number,y:number,z:number,reach:number){
  const overlap=(p.x-hip.x)*x+(p.y-hip.y)*y+(p.z-hip.z)*z-reach
  if(overlap>0)shift(p,x,y,z,-min(.025,overlap))
}

/** Position based dynamics on the simulation clock. Normal walkers never
 * allocate a skeleton. The torso diagonals provide a continuous local frame. */
export class Ragdoll {
  readonly nodes:Particle[]=[]
  readonly links:Link[]=[]
  readonly sides
  readonly head:Particle
  age=0
  fatal=false
  private solids:Solid[]=[]
  private cars:Vehicle[]=[]
  private sample={x:0,z:0}
  readonly start:Pos & {h:number}
  readonly walk:number
  readonly height:number
  readonly width:number
  readonly mode:Reaction
  readonly rest:number
  readonly duration:number
  private quiet=0
  private striker?:RoadBody
  private previous?:Float32Array
  private support?:Pose & {car:Vehicle;y:number}
  private resumedAt=0
  constructor(readonly actor:Actor,readonly heading:number,strength:number,rest=1.16,mode?:Reaction) {
    this.start={x:actor.x,y:actor.y,z:actor.z,h:actor.h}
    this.mode=mode??(strength<3?'stumble':strength<4.9?'brace':'tumble')
    const brace=this.mode==='brace',stumble=this.mode==='stumble'
    this.rest=stumble?.21:rest
    this.duration=stumble?.33:.78
    const crowd='seed' in actor&&typeof actor.seed==='number'
    const seed=crowd?Number(actor.seed):0
    const npc=crowd||'replan' in actor
    const height=this.height=crowd?.92+(seed%19)*.008:1
    const width=this.width=crowd?.93+(seed%14)*.017:1
    this.walk=clamp(actor.speed*(crowd?.63:.52),0,crowd?1.24:1.35)
    const push=clamp(strength,2,9)
    const f=cos(heading-actor.h),lateral=sin(heading-actor.h)
    const joint=(x:number,y:number,z:number,r:number,weight:number,reach=0)=>{
      const p=translate(actor,actor.h,z*width,x*width)
      const v=push*((brace?.06:.14)+.63*y+reach)
      const spin=(x*f+z*lateral)*push*(brace?.42:.85)
      const carry=min(4.8,actor.speed)*.22
      const py=actor.y+y*height
      const j={...p,y:py,radius:r*height,weight,
        px:p.x-dt0*(v*sin(heading)+spin*cos(heading)+carry*sin(actor.h)),
        pz:p.z+dt0*(v*cos(heading)-spin*sin(heading)+carry*cos(actor.h)),
        py:py-dt0*((brace?.04:.175)*push*y+.16*x)}
      this.nodes.push(j)
      return j
    }
    const link=(a:Particle,b:Particle,lo?:number,hi=lo)=>{
      const d=hypot(a.x-b.x,a.y-b.y,a.z-b.z)
      this.links.push({a,b,lo:lo===undefined?d:lo*height,hi:hi===undefined?d:hi*height})
    }
    const pelvis=npc?.84:.916,shoulders=npc?1.39:1.4
    this.head=joint(0,1.62,.015,.146,.84)
    this.sides=[-1,1].map(s=>{
      const stride=s*sin(actor.stride)*this.walk
      const lift=max(0,-s*cos(actor.stride))*this.walk
      const thigh=stride*.53+lift*.27,shin=thigh-lift*.81
      const arm=-stride*.55+.066*this.walk,fore=arm+.38*this.walk
      const hip=joint(s*.096,pelvis,0,.14,.45)
      const shoulder=joint(s*.188,shoulders,0,.134,.54)
      const catchFall=brace?clamp(.4+.34*f+s*lateral*.29,.07,.78):0
      const elbow=joint(s*.24,shoulders-.278*cos(arm),-.031+.278*sin(arm),.073,1.2,catchFall*.65)
      const hand=joint(s*.26,shoulders-.278*cos(arm)-.28*cos(fore),.064+.278*sin(arm)+.28*sin(fore),.069,1.52,catchFall)
      const upper=npc?.38:.426,lower=npc?.38:.391
      const knee=joint(s*.108,pelvis-upper*cos(thigh),.035+upper*sin(thigh),.088,.98)
      const ankle=joint(s*.122,pelvis-upper*cos(thigh)-lower*cos(shin),upper*sin(thigh)+lower*sin(shin),npc?.082:.099,1.16)
      link(hip,shoulder)
      link(this.head,shoulder)
      link(this.head,hip,1.62-pelvis-.014,1.62-pelvis+.017)
      link(shoulder,elbow,.289)
      link(elbow,hand,.308)
      link(hip,knee,upper)
      link(knee,ankle,lower)
      link(hip,ankle,.34,upper+lower-.003)
      link(shoulder,hand,.19,.59)
      link(hip,elbow,.206,.8)
      link(hip,hand,.207,1.08)
      link(this.head,hand,.197,1)
      return {hip,shoulder,elbow,hand,knee,ankle}
    })
    const [l,r]=this.sides
    link(l.hip,r.hip)
    link(l.shoulder,r.shoulder)
    link(l.hip,r.shoulder)
    link(r.hip,l.shoulder)
    link(l.knee,r.knee,.17,.75)
    link(l.ankle,r.ankle,.166,1.06)
    link(l.hand,r.hand,.14,1.5)
    link(l.elbow,r.shoulder,.36,.74)
    link(r.elbow,l.shoulder,.36,.74)
    actor.speed=0
  }
  // Start the lower joints moving first. The torso lags behind the
  // hips, so it folds onto the bonnet before the vehicle passes under it.
  bumper(car:RoadBody,speed:number,glance:number){
    this.striker=car
    // With hip limits the bonnet can redirect more of this forward kick
    // upwards. Bound the carry at 25 mph for those constrained falls.
    const speedAlong=min(this.fatal?11.2:12.6,speed*.56)*(1-.41*glance)
    const lift=min(5.6,1.4+speed*.18)*(1-.23*glance)
    const sn=sin(this.heading),co=cos(this.heading)
    for(const p of this.nodes){
      const h=(p.y-this.start.y)/this.height
      const high=smooth(.38,1.67,h)
      const carry=speedAlong*(1.12-.6*high)
      const priorX=p.x-p.px,priorZ=p.z-p.pz
      p.px=p.x-carry*sn*dt0-priorX*.085
      p.pz=p.z+carry*co*dt0-priorZ*.085
      p.py=p.y-lift*(1.19-.53*high)*dt0
    }
  }
  // Only the impacting car needs a sloped collision profile. Other cars
  // still present their full side, including closed doors and glass.
  surface(car:RoadBody,p:Point){
    if(this.striker!==car)return car.y+car.model.height
    const forward=(p.x-car.x)*sin(car.h)-(p.z-car.z)*cos(car.h)
    const u=.5-forward/car.model.length
    const nose=.5+.1*smooth(0,.25,u)+.4*smooth(.23,.44,u)
    const tail=1-.32*smooth(.7,.93,u)
    return car.y+car.model.height*min(nose,tail)
  }
  get rise(){return this.fatal?0:smooth(this.rest,this.rest+this.duration,this.age)}
  get blend(){return smooth(0,.095,this.age)*(1-this.rise)}
  /** Facing of an upright torso after undoing its pitch and roll. When flat on
   * one side the shoulder line is vertical, so use the chest normal instead. */
  get facing(){
    const [l,r]=this.sides
    const x=r.shoulder.x-l.shoulder.x,y=r.shoulder.y-l.shoulder.y,z=r.shoulder.z-l.shoulder.z
    const ux=l.shoulder.x+r.shoulder.x-l.hip.x-r.hip.x
    const uy=l.shoulder.y+r.shoulder.y-l.hip.y-r.hip.y
    const uz=l.shoulder.z+r.shoulder.z-l.hip.z-r.hip.z
    return x*x+z*z>.049?Math.atan2(z,x):Math.atan2(uy*z-uz*y,uy*x-ux*y)
  }
  private hinges(){
    const [l,r]=this.sides
    const dx=r.shoulder.x-l.shoulder.x,dy=r.shoulder.y-l.shoulder.y,dz=r.shoulder.z-l.shoulder.z
    const ux=l.shoulder.x+r.shoulder.x-l.hip.x-r.hip.x
    const uy=l.shoulder.y+r.shoulder.y-l.hip.y-r.hip.y
    const uz=l.shoulder.z+r.shoulder.z-l.hip.z-r.hip.z
    const x=(uy*dz-uz*dy)*2.5,y=(uz*dx-ux*dz)*2.5,z=(ux*dy-uy*dx)*2.5
    if(this.fatal){
      const inv=1/max(.001,Math.sqrt(ux*ux+uy*uy+uz*uz))
      for(const s of this.sides){
        hipLimit(s.hip,s.knee,ux*inv,uy*inv,uz*inv,.04*this.height)
        hipLimit(s.hip,s.ankle,ux*inv,uy*inv,uz*inv,.085*this.height)
      }
      const span=.166*this.height
      separateLegs(l.hip,l.knee,r.hip,r.knee,span)
      separateLegs(l.knee,l.ankle,r.hip,r.knee,span)
      separateLegs(l.hip,l.knee,r.knee,r.ankle,span)
      separateLegs(l.knee,l.ankle,r.knee,r.ankle,span)
    }
    for(const s of this.sides){
      bend(s.hip,s.knee,s.ankle,x,y,z)
      bend(s.shoulder,s.elbow,s.hand,-x,-y,-z)
    }
  }
  private constrain(){
    for(const {a,b,lo,hi} of this.links){
      const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z
      const d2=x*x+y*y+z*z
      if(d2<1e-12||d2>=lo*lo&&d2<=hi*hi)continue
      const d=Math.sqrt(d2),f=(1-clamp(d,lo,hi)/d)/(a.weight+b.weight)
      const u=f*a.weight,v=f*b.weight
      a.x-=x*u;a.y-=y*u;a.z-=z*u
      b.x+=x*v;b.y+=y*v;b.z+=z*v
    }
  }
  private strained(){
    return this.links.some(({a,b,lo,hi})=>{
      const d2=(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2
      return d2<(lo-.03)**2||d2>(hi+.03)**2
    })
  }
  private collide(city:City,p:Particle,previous:number){
    const r=p.radius
    let floor=city.ground(p)
    for(const s of this.solids){
      if(p.y+r<(s.bottom??-Infinity)||p.y-r>=s.top)continue
      const hit=circleVsSolid(p,r,s)
      if(!hit)continue
      if(p.py>=s.top+r*.4){floor=max(floor,s.top);continue}
      slide(p,hit)
    }
    for(const car of this.cars){
      if(p.y-r>=car.y+car.model.height)continue
      // Sample the path of a moving capsule across this step. Fast cars
      // otherwise separate the feet from the torso in a single projection.
      this.sample.x=p.x+car.vx*previous;this.sample.z=p.z+car.vz*previous
      const hit=carHit(car,this.sample,r)
      if(!hit)continue
      const top=this.surface(car,this.sample)
      if(p.y-r>=top)continue
      if(this.striker===car&&p.y>=top-.16){
        // Project onto the sloping hood without injecting the change in
        // height as velocity on subsequent constraint iterations.
        const rise=max(0,p.y-p.py)
        p.y=top+r
        p.py=p.y-rise
        continue
      }
      if(p.py>=top+r*.4){floor=max(floor,top);continue}
      slide(p,hit)
    }
    const ground=city.ground(p)
    floor=max(floor,ground)
    // A shoe can reach the kerb before its ankle crosses the height step.
    if(ground===0&&p.y<.32&&(p===this.sides[0].ankle||p===this.sides[1].ankle)){
      for(const side of [-1,1]){
        this.sample.x=p.x+r*side;this.sample.z=p.z
        floor=max(floor,city.ground(this.sample))
        this.sample.x=p.x;this.sample.z=p.z+r*side
        floor=max(floor,city.ground(this.sample))
      }
    }
    if(p.y<=floor+r){
      p.y=floor+r
      p.py=p.y
      p.px=mix(p.px,p.x,.41)
      p.pz=mix(p.pz,p.z,.41)
    }
  }
  private separate(other:Ragdoll){
    for(const a of this.nodes)for(const b of other.nodes){
      const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z,r=a.radius+b.radius
      const d2=x*x+y*y+z*z
      if(d2>=r*r||d2<1e-12)continue
      const k=min(.36*(r/Math.sqrt(d2)-1),.42)
      a.x+=k*x;a.y+=k*y;a.z+=k*z
      a.px+=k*x;a.py+=k*y;a.pz+=k*z
    }
  }
  /** During stand-up the particles stay settled. Expose the nearby faces
   * to the animated rig without ever feeding a drawn pose into physics. */
  recoveryFaces(visit:(hit:Hit,top:number)=>void){
    for(const s of this.solids){
      if(s.top<=this.actor.y+.18||(s.bottom??-Infinity)>this.actor.y)continue
      const hit=circleVsSolid(this.actor,1,s)
      if(hit)visit(hit,s.top)
    }
    for(const car of this.cars){
      const top=car.y+car.model.height
      if(top<=this.actor.y||car.y>this.actor.y+.3)continue
      const hit=carHit(car,this.actor,1)
      if(hit)visit(hit,top)
    }
  }
  private settle(){
    // A stopped car can be supporting a limb or the whole torso. Keep only
    // that reference so the body can fall the rest of the way if it leaves.
    const car=this.cars.find(c=>this.nodes.some(p=>
      abs(p.y-p.radius-this.surface(c,p))<.025&&carHit(c,p,p.radius+.01)))
    if(car)this.support={car,x:car.x,y:car.y,z:car.z,h:car.h}
    if(car!==this.striker)this.striker=undefined
    this.solids.length=this.cars.length=0
    this.previous=undefined
    return true
  }
  supportMoved(autos:Vehicle[]){
    const s=this.support
    if(!s)return false
    const {car}=s
    if(distSq(car,s)<.03**2&&abs(car.h-s.h)<.018&&abs(car.y-s.y)<.03&&autos.includes(car))return false
    this.support=undefined
    this.quiet=0
    this.resumedAt=this.age
    for(const p of this.nodes){p.px=p.x;p.py=p.y;p.pz=p.z}
    return true
  }
  step(city:City,autos:Vehicle[],dt:number,neighbours?:Iterable<Ragdoll>){
    this.age+=dt
    if(this.fatal){
      // Keep simulating the flight over a bonnet and the landing. A fatal
      // fall finishes in the last physical pose, with no stand-up phase.
      const elapsed=this.age-this.resumedAt
      if(elapsed>.48&&(this.quiet>=7||elapsed>=2.4))return this.settle()
    }else if(this.age>=this.rest+this.duration)return true
    // Get up from one stable pose. The clearance pass still reacts to cars
    // that arrive during recovery, without resimulating the whole fall.
    if(this.mode==='stumble')return false
    const a=this.actor
    city.grid.query(a.x,a.z,6,6,this.solids)
    this.cars.length=0
    for(const c of autos)if(distSq(a,c)<36)this.cars.push(c)
    if(!this.fatal&&this.age>=this.rest)return false
    if(this.quiet>=7&&!this.cars.some(c=>abs(c.speed)+abs(c.sideSpeed)>.1))return false
    // Collision projections change px/py/pz to remove incoming velocity.
    // For permanent poses measure real movement between solved frames.
    const before=this.fatal?(this.previous??=new Float32Array(this.nodes.length*3)):undefined
    let i=0
    for(const p of this.nodes){
      const {x,y,z}=p
      if(before){before[i++]=x;before[i++]=y;before[i++]=z}
      const drag=this.quiet?.81:.986
      p.x+=clamp(x-p.px,-.194,.194)*drag
      p.y+=clamp(y-p.py,-.237,.14)*.992-16.5*dt*dt
      p.z+=clamp(z-p.pz,-.194,.194)*drag
      p.px=x;p.py=y;p.pz=z
    }
    if(neighbours)for(const body of neighbours){
      if(body!==this&&distSq(body.actor,a)<3.4&&body.mode!=='stumble'&&!body.rise)this.separate(body)
    }
    const fast=this.cars.some(c=>abs(c.speed)+abs(c.sideSpeed)>10&&distSq(c,a)<16)
    const iterations=fast?24:12
    for(let k=0;k<iterations;k++){
      if(k<7)this.hinges()
      this.constrain()
      if(k%2===1){
        const previous=fast?dt*max(0,1-(k+1)/14):0
        for(const p of this.nodes)this.collide(city,p,previous)
      }
    }
    // A corner can pin one end of a limb just as the other clears the top.
    // Pay for extra projections only while that constraint is stretched.
    for(let k=0;k<6&&this.strained();k++){
      this.constrain();this.constrain()
      for(const p of this.nodes)this.collide(city,p,0)
    }
    let motion=0
    i=0
    for(const p of this.nodes){
      if(before)motion=max(motion,abs(p.x-before[i++]),abs(p.y-before[i++]),abs(p.z-before[i++]))
      else motion=max(motion,abs(p.x-p.px),abs(p.y-p.py),abs(p.z-p.pz))
    }
    this.quiet=motion<(this.fatal?.003:.0018)?this.quiet+1:0
    const [l,r]=this.sides
    a.x=(l.hip.x+r.hip.x)*.5
    a.z=(l.hip.z+r.hip.z)*.5
    city.bound(a)
    a.y=city.ground(a)
    return false
  }
}
