import * as T from 'three'
import {cos,distSq,floor,max,min,mix,Random,sin,smooth,sq} from '../../core/math'
import type {Game} from '../../sim/game'
import type {Burst,Fire} from '../../sim/action/street-effects'
import type {QualityControl} from '../quality'
import {onshore} from '../atmosphere'
import {fireEnvelope,flickerAt} from './fire-light'

// A repeatable 3D field. Red stores stacked octaves, green and blue bend
// convection currents in different directions. Alpha carries finer eddies.
// The GPU interpolates between voxels as the camera moves around the fire.
let cached:T.Data3DTexture|undefined
export function combustionField(){
  if(cached)return cached
  const n=48,data=new Uint8Array(n*n*n*4),random=new Random(771931)
  for(const [size,weight,channel] of [[4,128,0],[8,67,0],[16,36,0],[32,24,0],[6,255,1],[5,255,2],[19,255,3]]){
    const grid=Float32Array.from({length:size**3},()=>random.next()*weight)
    const low=new Uint32Array(n),high=new Uint32Array(n),fade=new Float32Array(n)
    for(let i=0;i<n;i++){
      const x=i*size/n,a=floor(x)
      low[i]=a;high[i]=(a+1)%size;fade[i]=smooth(0,1,x-a)
    }
    let index=channel
    for(let z=0;z<n;z++)for(let y=0;y<n;y++){
      const row0=low[z]*size*size,row1=high[z]*size*size
      const a=row0+low[y]*size,b=row0+high[y]*size,c=row1+low[y]*size,d=row1+high[y]*size
      for(let x=0;x<n;x++,index+=4){
        const l=low[x],h=high[x],t=fade[x]
        const v0=mix(mix(grid[a+l],grid[a+h],t),mix(grid[b+l],grid[b+h],t),fade[y])
        const v1=mix(mix(grid[c+l],grid[c+h],t),mix(grid[d+l],grid[d+h],t),fade[y])
        data[index]+=floor(mix(v0,v1,fade[z]))
      }
    }
  }
  const field=new T.Data3DTexture(data,n,n,n)
  field.name='Convection'
  field.minFilter=field.magFilter=T.LinearFilter
  field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
  field.needsUpdate=true
  return cached=field
}

// Composite a stack of cross sections through the ellipsoid from back to
// front. Each section is depth-tested against the actual car, road and scene.
// Only the sampling planes face the eye. Density stays in the emitter frame.
const vertexShader=`
attribute vec4 origin;
attribute vec4 radii;
attribute vec4 state;
attribute vec4 section;
varying vec3 vLocal;
varying vec4 vState;
varying vec2 vWind;
varying float vSpacing;
varying float vClearance;
uniform vec2 wind;
void main(){
  float c=origin.w,s=radii.w;
  mat2 turn=mat2(c,s,-s,c);
  vec3 eye=cameraPosition-origin.xyz;
  eye.xz=eye.xz*turn;
  eye/=radii.xyz;
  vec3 front=eye*inversesqrt(max(.000001,dot(eye,eye)));
  if(dot(front,front)<.1)front=vec3(0.,0.,1.);
  vec3 across=normalize(cross(abs(front.y)>.985?vec3(0.,0.,1.):vec3(0.,1.,0.),front));
  vec3 up=cross(front,across);
  vec3 p=state.x>3.5?vec3(position.x,0.,-position.y):across*position.x+up*position.y+front*section.x;
  vLocal=p;
  vState=state;
  vWind=wind*turn+vec2(0.,section.w);
  vSpacing=section.y;
  vec3 world=p*radii.xyz;
  world.xz=turn*world.xz;
  vClearance=origin.y+world.y-section.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(origin.xyz+world,1.);
}`

const fragmentShader=`
uniform highp sampler3D convection;
uniform float afterDark;
varying vec3 vLocal;
varying vec4 vState;
varying vec2 vWind;
varying float vSpacing;
varying float vClearance;

// Temperatures have a narrow incandescent core. Preserve radiance beyond
// display white so only the hot parts bleed into the HDR glow buffer.
vec3 flameColour(float heat){
  float h=clamp(heat,0.,1.);
  float h2=h*h;
  return vec3(.514+5.1*h, .01+.42*h+2.51*h2*h, .001+.047*h2+.538*h2*h2*h2);
}
void main(){
  float kind=vState.x,t=vState.y,weight=vState.z,seed=vState.w;
  vec3 p=vLocal;
  float edge=dot(p,p);
  if(edge>1.)discard;
  float y=p.y*.5+.5;
  vec3 uv=p*vec3(.59,.426,.59)+vec3(seed,-t*.491,seed*.47);
  vec4 warp=texture(convection,uv);
  vec3 drift=vec3(warp.g,warp.r,warp.b)-.5;
  vec3 rgb;
  float density;
  if(kind<1.5){
    // The hot column narrows and shears as it rises. Slow broad bends
    // carry rapidly climbing filaments, including detached tips.
    bool vehicle=kind>.5;
    vec2 xz=p.xz-vWind*y*y*.37+drift.xz*(.061+.39*y);
    vec3 rising=vec3(xz.x*1.21,y*.84-t*.87,xz.y*1.21)+seed;
    vec4 silk=texture(convection,rising+.17*drift);
    vec4 detail=texture(convection,rising*2.37+drift*.4+vec3(0.,t*.52,0.));
    float fuel=1.-dot(xz,xz)*1.42;
    if(vehicle){
      // A long engine bay and smaller fires escaping from the side sills.
      vec2 hood=xz-vec2(.0,-.39);
      float engine=1.-dot(hood*vec2(2.61,3.68),hood);
      float cabin=1.-dot(xz*vec2(3.52,2.01),xz);
      float sill=1.-dot(vec2(9.6,3.9)*vec2(abs(xz.x)-.55,xz.y),vec2(abs(xz.x)-.55,xz.y));
      fuel=max(engine,max(.77*cabin,.51*sill));
    }
    float flow=(silk.r-.48)*1.46+(warp.r-.48)*.93+(detail.r-.48)*.68+(detail.a-.5)*.27;
    float heat=fuel+.84*flow-y*(vehicle?1.59:1.82);
    heat+=.075*sin(12.*y-t*5.+seed);
    float filament=1.-smoothstep(.018,.19,abs(heat-.096));
    density=smoothstep(-.092,.23,heat)*1.96+filament*.61;
    rgb=flameColour(.059+max(0.,heat)*1.24+filament*.081);
  }else if(kind<2.5){
    // Burn from the outside in. Gas rolls outwards before cooling to
    // opaque, soot-rich lobes around pockets of burning material.
    vec3 curl=p*(.54+t*.135)+drift*.27;
    vec4 turbulence=texture(convection,curl+vec3(.91*seed,-t*.34,seed));
    vec4 fine=texture(convection,curl*2.8+drift*.6+vec3(.47*seed,-t*.64,0.));
    float cloud=(turbulence.r-.49)*1.9+(warp.r-.48)*.68+(fine.r-.48)*.73+(fine.a-.5)*.16;
    float shape=.697-edge+cloud*.82;
    float heat=.81-edge*.89+cloud*1.47-1.76*t+.08*p.y;
    float light=smoothstep(-.21,.2,heat);
    vec3 ash=mix(vec3(.018,.014,.012),vec3(.13,.119,.108),y*y)*(1.-.79*afterDark);
    ash+=vec3(.261,.036,.002)*smoothstep(-.69,-.06,heat);
    rgb=mix(ash,flameColour(.14+heat),light);
    density=smoothstep(-.087,.11,shape)*2.58;
  }else if(kind<3.5){
    // Soot catches amber light from below, with grey light on the upper
    // curls. A separate coarse and fine flow breaks up the silhouette.
    vec4 soot=texture(convection,uv*1.35+drift*.34);
    float shade=warp.r*.61+soot.r*.39;
    float cloud=.55-edge+(shade-.467)*2.61+(soot.a-.5)*.34;
    density=smoothstep(-.27,.31,cloud);
    float rim=clamp(.42*p.y+.34*edge+(.56-shade)*1.31,.0,1.);
    rgb=mix(vec3(.011,.012,.014),vec3(.179,.169,.16),rim)*(1.-.88*afterDark);
    rgb+=vec3(.241,.044,.006)*(1.-smoothstep(.09,.53,y))*(.35+shade);
  }else{
    // Ground residue goes behind the gas in this same draw. Only small
    // fissures in the blackened aggregate stay incandescent near the edges.
    vec4 coal=texture(convection,vec3(p.xz*.94,seed));
    vec4 sparks=texture(convection,vec3(p.xz*3.91,.14*t));
    float burn=length(p.xz)+.52*(coal.r-.47)+.16*(sparks.a-.5);
    float hot=smoothstep(.5,.78,coal.g*.43+sparks.r*.57);
    float bedMask=1.-smoothstep(.19,.73,burn);
    rgb=vec3(.014,.009,.007)+vec3(1.68,.192,.004)*bedMask*(.14+.86*hot);
    density=.64*(1.-smoothstep(.47,.96,burn));
  }
  density*=(1.-smoothstep(.68,1.,edge))*smoothstep(.0,.295,vClearance);
  float opacity=1.-exp2(-density*weight*vSpacing);
  gl_FragColor=vec4(rgb,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const maximum=12*(18+18+9+1)
export class Combustion{
  private geo=new T.InstancedBufferGeometry()
  private field=(key:string,size=4)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(maximum*size),size)
    a.setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute(key,a)
    return a
  }
  private origin=this.field('origin')
  private radii=this.field('radii')
  private state=this.field('state')
  private section=this.field('section')
  private afterDark={value:0}
  private count=0
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  constructor(){
    const plane=new T.PlaneGeometry(2,2)
    this.geo.setIndex(plane.index)
    this.geo.setAttribute('position',plane.attributes.position)
    this.mesh=new T.Mesh(this.geo,new T.ShaderMaterial({
      vertexShader,fragmentShader,transparent:true,depthWrite:false,
      uniforms:{wind:{value:onshore},afterDark:this.afterDark,convection:{value:combustionField()}},
    }))
    this.mesh.name='Burning gas and smoke'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=6
    this.mesh.visible=false
  }
  private volume(n:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,
    kind:number,age:number,power:number,seed:number,ground:number,slipstream=0){
    if(power<.005||n+this.count>maximum)return
    const c=cos(yaw),s=sin(yaw)
    for(let j=0;j<n;j++){
      const i=this.count++
      this.origin.setXYZW(i,x,y,z,c)
      this.radii.setXYZW(i,w,h,d,s)
      this.state.setXYZW(i,kind,age,power,seed)
      this.section.setXYZW(i,(2*j+1)/n-1,6/n,ground,slipstream)
    }
  }
  private column(g:Game,e:Fire,t:number,n:number){
    const k=fireEnvelope(e,t)*smooth(.05,1.28,t)
    const reach=min(1,t*.48)
    const wind=(.68+g.rain*.89)*reach
    const r=e.size*(e.car?1.21:.83)
    const x=e.x+wind*onshore.x-(e.car?.vx??0)*.123*reach
    const z=e.z+wind*onshore.y-(e.car?.vz??0)*.123*reach
    this.volume(n,x,e.y+1.04+reach*2.77,z,r,.3+3.69*reach,r,0,
      3,t*.76,k*(e.car?1.58:.37),e.at*.793,e.car?.y??e.y)
  }
  private flame(e:Fire,t:number,n:number){
    const k=fireEnvelope(e,t)
    if(k<.005)return
    const rise=(.28+.72*k)*(.8+.2*flickerAt(t,e.at))
    const car=e.car,r=e.size
    const height=(car?car.model.height+2.29:r*1.3)*rise
    const xRadius=car?car.model.width*1.11:r*1.16
    const zRadius=car?car.model.length*.61:xRadius
    const base=car?car.y-.12:e.y-.56
    const air=car?max(-1.2,min(2.48,car.speed*.12)):0
    this.volume(n,e.x,base+height*.5,e.z,xRadius,height*.61,zRadius,car?.h??0,
      car?1:0,t,k,e.at*.73,car?.y??e.y-.04,air)
  }
  private blast(e:Burst,t:number,n:number){
    if(t>1.48)return
    const rise=1-Math.exp(-7*t)
    const radius=e.size*(.12+.54*rise+.044*t)
    this.volume(n,e.x+.51*t,max(e.floor+.34,e.y)+rise*.99+t*1.23,e.z,radius,radius*.84,radius,0,
      2,t,1-smooth(.39,1.48,t),e.at*1.104,e.floor)
  }
  update(g:Game,q:QualityControl,night:number){
    this.count=0
    this.afterDark.value=night
    const fires=g.effects.fires,blasts=g.effects.bursts
    const base=q.cheap?6:q.level==='performance'?9:q.level==='balanced'?13:18
    // Reduce fill rate during a pile-up, keeping the same number of emitters.
    // A single wreck contributes a blast and a fire together.
    const budget=max(4,Math.ceil(base/Math.sqrt(max(1,(fires.length+blasts.length)*.5))))
    for(const e of fires){
      if(distSq(e,g.p)>sq(48)||!q.visible(e,e.y,3))continue
      const t=g.time-e.at,k=fireEnvelope(e,t),y=e.car?e.car.y+.029:e.y
      const radius=e.size*(.68+.49*k)
      this.volume(1,e.x,y,e.z,radius,.01,e.car?radius*1.32:radius,e.car?.h??0,4,t,k,e.at*.11,y-.32)
    }
    for(const e of fires){
      if(distSq(e,g.p)<sq(75)&&q.visible(e,e.y+3.4,6))this.column(g,e,g.time-e.at,Math.ceil(budget*.5))
    }
    for(const e of blasts){
      const d=distSq(e,g.p)
      if(d<sq(100)&&q.visible(e,e.y+1,9))this.blast(e,g.time-e.at,d>sq(36)?min(5,budget):budget)
    }
    for(const e of fires){
      const d=distSq(e,g.p)
      if(d<sq(86)&&q.visible(e,e.y+2,6))this.flame(e,g.time-e.at,d>sq(32)?min(5,budget):budget)
    }
    this.geo.instanceCount=this.count
    this.mesh.visible=this.count>0
    if(!this.count)return
    for(const a of [this.origin,this.radii,this.state,this.section]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,this.count*a.itemSize)
      a.needsUpdate=true
    }
  }
}
