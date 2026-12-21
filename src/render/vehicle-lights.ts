import * as T from 'three'
import {clamp,cos,distSq,max,min,sin,smooth,sq} from '../core/math'
import type {Bike} from '../sim/motorcycles'
import type {BikeKind} from '../world/motorcycles'
import type {Game} from '../sim/game'
import type {CarKind,Vehicle} from '../sim/vehicle'
import {forkTurn} from './bike-pose'
import {vehicleShape} from './vehicle-shape'
import type {Tone} from './night-streets'

const warm:Tone=[1,.907,.746],cool:Tone=[.823,.938,1]
export const headlightTone=(kind:CarKind|BikeKind)=>kind==='cabrio'||kind==='muscle'||kind==='truck'||kind==='cruiser'?warm:cool

interface Pair {spread:number;height:number;forward:number}
interface Lenses {front:Pair;rear:Pair}
// The Lowline has a single light on the fork. The Kite has two compact
// lights in its fairing. The rear lenses are almost on the centreline.
export const bikeLenses:Record<BikeKind,Lenses>={
  cruiser:{front:{spread:0,height:.972,forward:.711},rear:{spread:.04,height:.649,forward:-1.155}},
  sport:{front:{spread:.124,height:.846,forward:.776},rear:{spread:.04,height:.913,forward:-.847}}
}
const mounts=new Map<CarKind,Lenses>()

/** Positions on the bezels shared by the close body and traffic meshes. */
export function lenses(kind:CarKind){
  let rig=mounts.get(kind)
  if(!rig){
    const {W,L,H,open,sport,big,tail}=vehicleShape(kind)
    rig={
      front:{spread:W-.333,height:H-.222-(sport?.014:0),forward:L+.061},
      rear:{spread:open?.577:W-(big?.236:.378),height:tail+(open||big?0:sport?.061:.021),forward:-L-.059},
    }
    if(kind==='crossover'||kind==='lander'){
      rig.front.spread=W-.298
      rig.rear.height=tail+.119
    }
    if(kind==='compact'){
      rig.front.spread=W-.262
      rig.rear.height=tail+.027
    }
    if(kind==='hardtop')rig.front.spread+=.083
    if(kind==='muscle')rig.front.spread+=.094
    if(kind==='trail')rig.rear.height=tail+.102
    if(kind==='hatch'){
      rig.front.spread=W-.256
      rig.rear={spread:W-.201,height:tail+.066,forward:-L-.059}
    }
    mounts.set(kind,rig)
  }
  return rig
}

// Apply roll and pitch about the same 41 cm suspension pivot as CarObject.
export function lampPosition(out:T.Vector3,c:Vehicle,p:Pair,side:number,moving:boolean){
  const x=p.spread*side,y=p.height-.41
  const cr=moving?cos(c.roll):1,sr=moving?sin(c.roll):0
  const cp=moving?cos(c.pitch):1,sp=moving?sin(c.pitch):0
  const lateral=x*cr+y*sr,lift=y*cr-x*sr
  const forward=p.forward*cp+lift*sp
  return out.set(c.x+sin(c.h)*forward+cos(c.h)*lateral,
    c.y+.41+lift*cp-p.forward*sp+(moving?c.bounce:0),
    c.z-cos(c.h)*forward+sin(c.h)*lateral)
}

const bikeAngles=new T.Euler()
export function bikeLampPosition(out:T.Vector3,b:Bike,front:boolean,side=0){
  const rig=bikeLenses[b.kind],q=front?rig.front:rig.rear
  out.set(side*q.spread,q.height,-q.forward)
  if(front&&b.kind==='cruiser'){
    const angle=forkTurn(b)*b.model.steer
    const offset=b.model.wheelbase*.5-q.forward
    out.x-=sin(angle)*offset
    out.z+=(cos(angle)-1)*offset
  }
  out.applyEuler(bikeAngles.set(b.pitch,-b.h,-b.lean,'YXZ'))
  out.x+=b.x;out.y+=b.y+.085*(1-cos(b.lean));out.z+=b.z
  return out
}

// Test from the lens itself. In bonnet view the camera is ahead of the
// wheelbase centre but still behind the lamp and must see no direct glare.
export function facing(eye:T.Vector3,p:T.Vector3,c:Pick<Vehicle,'h'>,front:boolean){
  const dx=eye.x-p.x,dz=eye.z-p.z
  const along=(sin(c.h)*dx-cos(c.h)*dz)*(front?1:-1)
  const range=Math.sqrt(dx*dx+dz*dz+sq(eye.y-p.y))
  return smooth(.04,.87,along/max(.01,range))*smooth(.21,1.27,range)
}

export const activeLights=(c:Vehicle)=>c.wreckedAt===undefined&&c.role!=='parked'&&c.role!=='loose'
const slots=6
const vectors=()=>Array.from({length:slots},()=>new T.Vector4())

/** Reserve slot zero for the driver's lamps. Keep one spare candidate to
 * crossfade at the selection boundary when overtaking or turning a corner. */
export class RoadLights {
  pose={value:vectors()}
  beam={value:vectors()}
  tail={value:vectors()}
  colour={value:vectors()}
  count={value:0}
  private cars:Vehicle[]=[]
  private distance=new Float32Array(slots+1)
  private end={x:0,z:0}

  private project(g:Game,c:Vehicle|Bike,i:number,light:number,fade:number){
    const bike='spot' in c
    const rig=bike?bikeLenses[c.kind]:lenses(c.kind)
    const s=sin(c.h),b=cos(c.h)
    const radius=bike?27:i===0?32:19
    this.end.x=c.x+s*radius
    this.end.z=c.z-b*radius
    const limit=radius*g.city.trace(c,this.end,.68,.26,true)
    this.pose.value[i].set(c.x,c.z,s,-b)
    this.beam.value[i].set(rig.front.forward,rig.front.spread,light*fade,limit)
    const rgb=headlightTone(c.kind)
    this.colour.value[i].set(rgb[0],rgb[1],rgb[2],rig.front.height)
    const red=c.brake?.29+.71*light:.17*light
    this.tail.value[i].set(rig.rear.forward,rig.rear.spread,red*fade,rig.rear.height)
  }
  update(g:Game,night:number,cheap:boolean){
    this.count.value=0
    if(g.garage.active)return
    const light=max(night,g.rain*.53)
    const player=g.ride?.wreckedAt!==undefined?null:g.roadVehicle
    if(player&&(player.brake||light>.001)){
      this.project(g,player,0,light,1)
      this.count.value=1
    }
    if(light<.002)return
    const capacity=cheap?2:slots-1
    const far=cheap?32:56
    this.distance.fill(sq(far))
    let n=0
    for(const c of g.autos){
      if(c===player||!activeLights(c)||c.y<-.33)continue
      const d=distSq(c,g.p)
      if(d>=this.distance[capacity])continue
      let i=min(capacity,n)
      while(i>0&&d<this.distance[i-1]){
        this.distance[i]=this.distance[i-1]
        this.cars[i]=this.cars[i-1]
        i--
      }
      this.distance[i]=d
      this.cars[i]=c
      n=min(n+1,capacity+1)
    }
    if(!n)return
    // An empty driver slot keeps traffic falloff identical when on foot.
    if(!player){
      this.beam.value[0].set(0,0,0,0)
      this.tail.value[0].set(0,0,0,0)
    }
    const edge=max(1,this.distance[capacity])
    for(let i=0;i<min(n,capacity);i++){
      const fade=1-smooth(.56,1,this.distance[i]/edge)
      if(fade<.001)continue
      this.project(g,this.cars[i],i+1,light,clamp(fade))
      this.count.value=i+2
    }
  }
}

export const carLightUniforms=`
uniform int carLightCount;
uniform vec4 carPoses[${slots}];
uniform vec4 carBeams[${slots}];
uniform vec4 carTails[${slots}];
uniform vec4 carColours[${slots}];

// Both reflected rays converge at the eye. At a given depth the pair
// narrows about that line, even when it crosses the car's centre plane.
float streaks(vec2 p,vec2 eye,float height,float spread,float water){
  if(eye.y<=.1)return 0.;
  float t=p.y/eye.y;
  float side=abs(abs(p.x-eye.x*t)-spread*(1.-t));
  float size=length(eye);
  float centre=height/(height+max(.2,cameraPosition.y));
  float width=.073+.015*min(10.,centre*size)+.045*(1.-water);
  float span=.51+min(2.68,centre*size*.47);
  float d=(t-centre)*size/span;
  float stripe=1.-smoothstep(.01,width,side);
  float fade=smoothstep(.0,.36,p.y)*(1.-smoothstep(.57,.89,t));
  return stripe*fade*smoothstep(.08,.72,eye.y/size)/(1.+d*d*2.6);
}

vec3 projectCars(vec3 base,float wet,float pools,float grain){
  vec3 result=vec3(0.);
  for(int i=0;i<${slots};i++){
    if(i>=carLightCount)break;
    vec4 pose=carPoses[i],beam=carBeams[i],tail=carTails[i];
    vec2 delta=vGround.xz-pose.xy;
    if(dot(delta,delta)>(i==0?1130.:425.))continue;
    vec2 right=vec2(-pose.w,pose.z);
    vec2 p=vec2(dot(delta,right),dot(delta,pose.zw));
    float road=p.y-beam.x;
    float back=tail.x-p.y;
    if(road>0. && p.y<beam.w && beam.z>.0){
      // Two low beams cross on the lane centre, with wider, dimmer spill.
      float cone=abs(abs(p.x)-(beam.y+.032*road))/(.49+.181*road);
      float hot=1.-smoothstep(.16,1.17,cone);
      float fill=1.-smoothstep(.38,1.,abs(p.x)/(1.79+.292*road));
      float fade=smoothstep(.04,2.28,road)*(1.-smoothstep(beam.w*.56,beam.w,p.y));
      float energy=beam.z*fade*(.68*hot+.32*fill)/(1.+road*road*.0056);
      vec3 tone=carColours[i].rgb;
      result+=tone*(i==0?2.74:1.56)*energy*(base+.013*wet);
      if(wet>.001){
        vec2 eye=cameraPosition.xz-pose.xy;
        vec2 view=vec2(dot(eye,right),dot(eye,pose.zw)-beam.x);
        float glint=streaks(vec2(p.x,road),view,carColours[i].w,beam.y,pools);
        result+=tone*glint*beam.z*wet*grain*(.17+.44*pools)*(1.-smoothstep(beam.w*.8,beam.w,p.y));
      }
    }else if(back>0. && back<11. && tail.z>.0){
      float x=abs(p.x)-tail.y;
      float d=x/(.44+.23*back);
      float spill=1.-smoothstep(.1,1.5,abs(d));
      float falloff=(1.-smoothstep(.18,3.26,back))/(1.+back*back*.52);
      // The rear valance shades the first few centimetres beneath each lens.
      float red=spill*falloff*.264*smoothstep(0.,.42,back);
      if(wet>.001){
        vec2 eye=cameraPosition.xz-pose.xy;
        vec2 view=vec2(dot(eye,right),tail.x-dot(eye,pose.zw));
        float glint=streaks(vec2(p.x,back),view,tail.w,tail.y,pools);
        red+=wet*grain*glint*(.31+.81*pools)*(1.-smoothstep(7.,11.,back));
      }
      result+=vec3(1.,.023,.009)*red*tail.z;
    }
  }
  return result;
}`
