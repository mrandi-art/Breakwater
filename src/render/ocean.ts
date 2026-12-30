import * as T from 'three'
import {SEA} from '../world/city'
import {min,max,abs} from '../core/math'
import {bandGrid,bandSpan,coarseGrid,seaNear,seaReach,standardGrid,type SeaView} from '../world/tides'
import {wakeCapacity,wakeLife} from '../sim/wake'
import {WEST_SHORE,EAST_SHORE,CHANNEL_W,CHANNEL_E,NORTH_SHORE,SOUTH_SHORE,inCanal} from '../world/roads'
import type {QualityControl} from './quality'

export const seaVertex=`
varying vec3 vWorld;
varying vec3 vWave;
uniform float uTime;
uniform float uStorm;
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  float sand=smoothstep(${NORTH_SHORE-22}.,${NORTH_SHORE-4}.,p.z)*(1.-smoothstep(${SOUTH_SHORE+4}.,${SOUTH_SHORE+22}.,p.z));
  float intoBeach=sand*smoothstep(-98.,-79.,p.x)*(1.-smoothstep(-75.,-69.,p.x));
  vec3 angles=p.x*vec3(.534,-.278,.182)+p.z*vec3(-.075,.773,.101)-uTime*vec3(1.218,1.749,.92);
  vec3 sinA=sin(angles);
  float primary=sinA.x;
  float swell=dot(vec3(.043,.036,.091),sinA);
  float reach=smoothstep(-247.,-215.,p.x)*(1.-smoothstep(-117.,-82.,p.x));
  float bend=p.z*.121+p.x*.034-uTime*.37;
  float phase=p.x*.29+p.z*.048-uTime*1.68+.43*sin(bend);
  float peak=sin(phase)-.18*cos(2.*phase);
  float amplitude=reach*(.103+.173*uStorm);
  float wave=peak*amplitude;
  float fade=1.-smoothstep(${seaNear}.,${seaReach}.,length(p.xz-cameraPosition.xz));
  float gust=.65+uStorm*1.86;
  p.y+=(swell*gust+wave)*fade+intoBeach*(.082+.043*primary*fade);
  // Interpolate smooth derivatives rather than reflecting a row of
  // individual facets. Fine capillary waves are added in the fragment.
  vec3 weight=cos(angles)*vec3(.043*(gust+intoBeach),.036*gust,.091*gust);
  vec2 slope=vec2(dot(weight,vec3(.534,-.278,.182)),dot(weight,vec3(-.075,.773,.101)));
  vec2 direction=vec2(.29,.048)+.43*cos(bend)*vec2(.034,.121);
  slope+=direction*(cos(phase)+.36*sin(2.*phase))*amplitude;
  vWave=vec3(-slope,swell*4.6+peak*reach*.66)*fade;
  float tidalZone=sand*smoothstep(-82.,-79.,p.x)*(1.-smoothstep(-71.,-65.,p.x));
  float beach=.13-1.18*smoothstep(44.,79.,-p.x);
  p.y=mix(p.y,max(p.y,beach+.028),tidalZone);
  vWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const seaFragment=`
varying vec3 vWorld;
varying vec3 vWave;
uniform float uTime;
uniform float uDay;
uniform float uStorm;
uniform float uDusk;
uniform vec3 uSun;
uniform vec3 uHaze;
uniform sampler2D waveMap;
uniform sampler2D uClouds;
uniform sampler2D waterReflection;
uniform mat4 waterVP;
uniform float waterBlend;
uniform int uWakeCount;
uniform vec4 uDownwash;
uniform vec4 uWake[${wakeCapacity}];

void main(){
  vec2 p=vWorld.xz;
  vec3 v=normalize(cameraPosition-vWorld);
  float d=length(cameraPosition-vWorld);
  float wind=1.+uStorm*.7;
  float sunWeight=uDay*(1.-.92*uStorm);
  float flow=uTime;
  vec3 a=texture2D(waveMap,p*.037+vec2(-.029,.007)*flow).rgb-.5;
  vec3 b=texture2D(waveMap,p.yx*.105+vec2(.011,-.033)*flow).rgb-.5;
  vec3 c=texture2D(waveMap,p*.291+vec2(-.057,.029)*flow).rgb-.5;
  float roll=sin(p.x*.534-p.y*.075-flow*1.218);
  vec2 slope=(a.xy*.438+b.yx*.34+c.xy*.206)*wind+vWave.xy;
  slope+=vec2(.025*roll,.026*sin(p.y*.788+p.x*.216-flow*1.371));
  // Reuse the sky's multi-scale noise to break a long whitecap into
  // curling banks of foam, smaller bubbles and clear gaps between them.
  vec2 capUV=(p-vec2(2.26,.28)*flow)*.067+vec2(a.z,b.z)*.013;
  vec4 frothField=texture2D(uClouds,capUV)-.5;
  float breakUp=a.z*.65+b.z*.56+c.z*.82+frothField.g*.63;
  float crestWeight=smoothstep(.49,1.21,vWave.z+.5*breakUp);
  float lace=smoothstep(-.18,.23,frothField.b*1.73+frothField.g+.8*frothField.a+c.z*.47);
  float caps=crestWeight*(.056+.694*uStorm)*(.069+.931*lace);
  float froth=0.;
  float churn=0.;
  if(uDownwash.z>0.001 && d<58.){
    vec2 delta=p-uDownwash.xy;
    float radius=length(delta);
    float band=radius-uDownwash.w+a.z*1.76+b.z*1.27+c.z*.64;
    float field=uDownwash.z*smoothstep(.54,3.72,radius)*(1.-smoothstep(1.8,6.5,band));
    if(field>.002){
      vec2 outflow=delta/max(radius,.001);
      // Blend two short outward advections. Letting the radius grow with
      // absolute time would stretch every angular difference into a spoke.
      float phase=fract(flow*.91);
      float alt=fract(phase+.5);
      vec2 drift=outflow*2.72;
      vec3 crest=mix(texture2D(waveMap,p*.725-drift*phase).xyz,
                     texture2D(waveMap,p*.725-drift*alt).xyz,abs(phase*2.-1.))-.5;
      float ripple=sin(5.16*band-12.27*flow+4.17*crest.y+2.15*crest.z);
      float white=1.-smoothstep(.07,2.38,abs(band-.91*crest.z));
      slope+=(.09*outflow*ripple+.56*c.xy+.57*crest.xy+.24*b.yx)*field;
      float foam=smoothstep(.01,.42,crest.z+.13*ripple+.55*c.z+.47*b.z);
      froth+=field*(.136+.72*white)*(.12+.86*foam);
      churn+=field*(.36+.12*ripple);
    }
  }
  if(uWakeCount>0&&d<65.){
    float fine=texture2D(waveMap,p*1.43+uTime*vec2(.012,-.036)).z-.5;
    for(int i=0;i<${wakeCapacity};i++){
      if(i>=uWakeCount)break;
      vec4 contact=uWake[i];
      vec2 dp=p-contact.xy;
      float r2=dot(dp,dp);
      if(r2>24.)continue;
      float t=contact.z;
      float force=contact.w;
      float r=sqrt(max(r2,.0001));
      float rough=.13*b.z+.093*c.z+.077*fine;
      float travel=t*(.76+.44*force);
      float radius=.131*force+travel;
      float band=r-radius+rough*min(1.,.23+travel);
      float fade=force*(1.-smoothstep(.04,${wakeLife},t));
      float reach=.094+.124*t+.062*force;
      float crest=1.-smoothstep(.0,reach*1.74,abs(band));
      float pulse=1.-smoothstep(.0,reach*2.7,abs(band+.19+.07*t));
      float energy=fade*(.46*crest+.21*pulse);
      slope+=dp/r*energy*sin((band+.024)/(reach+.021)*4.2);
      float turbulence=(1.-smoothstep(.0,.32*force+.224*t,r+rough))*fade;
      slope+=(c.xy+b.yx*.41)*turbulence*.73;
      float pearls=smoothstep(.18,.69,.414+fine*1.91+c.z*.93+b.z*.78);
      froth+=(.97*crest+.23*pulse)*fade*(.083+.73*pearls)/(1.+t*3.36);
      froth+=turbulence*(.15+.88*pearls);
      churn+=turbulence*.58+energy*.31;
    }
  }
  slope*=mix(1.,.43,smoothstep(32.,295.,d));
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 r=reflect(-v,n);
  float fresnel=.048+.898*pow(1.-clamp(dot(n,v),0.,1.),4.3);
  float beachEnd=smoothstep(${NORTH_SHORE-40}.,${NORTH_SHORE+9}.,p.y)*(1.-smoothstep(${SOUTH_SHORE-9}.,${SOUTH_SHORE+40}.,p.y));
  float western=(1.-smoothstep(-76.,-67.,p.x))*beachEnd;
  float canal=smoothstep(405.,430.,p.x)*(1.-smoothstep(550.,580.,p.x));
  float clarity=1.-.47*canal;
  float depthLine=p.x+5.7*a.z+1.76*b.z+4.4*sin(.063*p.y);
  float shoal=smoothstep(-153.,-82.,depthLine)*western;
  float shallows=smoothstep(-108.,-79.,depthLine)*western;
  vec3 depth=mix(vec3(.002,.062,.123),vec3(.006,.32,.328),shoal);
  depth=mix(depth,vec3(.077,.509,.394),shallows);
  depth=mix(depth,vec3(.019,.084,.107),canal*.55);
  float softLight=.76+.071*roll+.227*a.z+.146*b.z+.211*vWave.z;
  // A shallow sand bar and refraction lines are easiest to see looking
  // down across the surf. Direct light disappears under storm clouds.
  float caustic=1.-smoothstep(.011,.125,abs(a.z+b.z*.74+c.z*.47));
  depth+=vec3(.101,.124,.065)*shallows*sunWeight*caustic*max(0.,v.y);
  vec3 body=depth*softLight*clarity*mix(.103,1.,uDay)*(1.-.45*uStorm);
  body+=vec3(.007,.077,.052)*crestWeight*uDay*(1.-.58*uStorm);
  vec3 zenith=mix(vec3(.069,.24,.524)*(.06+.94*uDay),uHaze*.385,uStorm);
  vec3 reflection=mix(uHaze,zenith,smoothstep(-.018,.69,r.y));
  float glitter=pow(max(0.,dot(uSun,r)),min(1500.,281.+d*1.919));
  float bloom=pow(max(0.,dot(uSun,r)),35.);
  float occult=0.;
  if(waterBlend>.5){
    vec4 h=waterVP*vec4(p.x,-1.05,p.y,1.);
    vec2 uv=h.xy/max(.001,h.w)*.5+.5;
    float edge=smoothstep(.0,.074,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
    vec2 waveOffset=vec2((mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).x,slope.x*.72+slope.y);
    vec2 offset=waveOffset*vec2(.04,.109)*mix(1.,.34,smoothstep(7.,142.,d));
    vec2 sampleAt=clamp(uv+offset*edge,.001,.999);
    vec3 mirror=.55*texture2D(waterReflection,sampleAt).rgb+
                .245*texture2D(waterReflection,sampleAt+vec2(.002,.002)).rgb+
                .205*texture2D(waterReflection,sampleAt-vec2(.002,.003)).rgb;
    float weight=edge*(1.-smoothstep(170.,385.,d));
    occult=weight*(1.-smoothstep(.034,.63,mirror.g));
    reflection=mix(reflection,min(mirror,vec3(2.47)),weight);
  }
  // Rough water scatters part of the mirror image into the wave face.
  reflection*=mix(.74,1.,smoothstep(17.,173.,d))*(1.-.138*uStorm);
  vec3 light=mix(body,reflection,clamp(.021+fresnel*.724+max(0.,slope.y)*.167,0.,.884));
  light=mix(light,vec3(.817,.966,1.)*(.076+.959*uDay)*(1.-.59*uStorm),caps);
  light+=(.32*bloom+5.91*glitter)*mix(vec3(1.,.91,.774),vec3(1.,.54,.207),uDusk)*sunWeight*(1.-occult);
  float wetness=1.;
  if(western>.05){
    float coast=p.x+78.335+sin(p.y*.21)*.561+a.z*.994+b.z*.39;
    float line=coast*.856-flow*1.174+sin(p.y*.327)*.43+a.z*1.685;
    float ripples=1.-smoothstep(.16,.832,abs(sin(line+b.z*.56)));
    float breaker=smoothstep(-13.,-.53,coast)*ripples;
    float tide=coast-2.742+1.196*sin(p.y*.31-flow*1.154)+.302*sin(p.y*1.44+flow*.79)+.916*c.z;
    float segment=smoothstep(${NORTH_SHORE}.,${NORTH_SHORE+4}.,p.y)*(1.-smoothstep(${SOUTH_SHORE-4}.,${SOUTH_SHORE}.,p.y));
    wetness=1.-segment*smoothstep(-2.3,.47,tide);
    if(wetness<.009)discard;
    float wash=smoothstep(-1.936,-.121,tide);
    float textureFoam=smoothstep(.194,.885,.266+b.z*1.372+c.z*1.415+abs(a.y)+.427*lace+.53*frothField.g);
    float foam=clamp((breaker*.546+wash*.708+smoothstep(-3.1,1.9,coast)*.273)*(.051+1.191*textureFoam),0.,.94);
    light=mix(light,vec3(.86,1.,.965)*(.114+.93*uDay)*(1.-.625*uStorm),foam*beachEnd);
    // Occlusion below the midway and its access ramp.
    vec2 delta=abs(p-vec2(-130.,-180.))-vec2(31.,30.);
    float shade=1.-smoothstep(-3.,3.,max(delta.x,delta.y)+a.z*2.);
    shade=max(shade,(1.-smoothstep(1.7,6.,abs(p.y+180.)))*smoothstep(-103.,-98.,p.x));
    light*=1.-shade*.62;
  }
  light*=1.-min(.26,churn*.38);
  light=mix(light,vec3(.8,.99,1.)*(.13+.988*uDay)*(1.-.575*uStorm),clamp(froth,0.,.92));
  float fog=smoothstep(64.,881.-uStorm*685.,d)*(.68+.32*uStorm);
  light=mix(light,uHaze,fog);
  gl_FragColor=vec4(light,wetness);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`


/** The surface ends beyond the camera far plane. Holes remove hidden pixels on land. */
export function seaGeometry(distant=false,grid=distant?coarseGrid:standardGrid){
  const pos:number[]=[],indices:number[]=[]
  // With the camera inland the wave shader supplies the visible detail.
  // Keep both channel edges and coastal holes coincident at either resolution.
  const {xs,zs}=grid
  for(let k=0;k<zs.length;k++)for(let i=0;i<xs.length;i++){
    const n=pos.length/3
    pos.push(xs[i],0,zs[k])
    const inside=xs[i-1]>=WEST_SHORE+9&&xs[i]<=CHANNEL_W-3||xs[i-1]>=CHANNEL_E+3&&xs[i]<=EAST_SHORE-3
    if(!i||!k||inside&&zs[k-1]>=NORTH_SHORE+3&&zs[k]<=SOUTH_SHORE-3)continue
    indices.push(n-xs.length-1,n-1,n,n-xs.length-1,n,n-xs.length)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setIndex(indices)
  return geometry
}

/** Only cameras within wave range need the detailed profile. Cache the
 * four tiles at a corner so pacing across it never churns GPU buffers. */
export class OceanMeshes {
  readonly standard=seaGeometry()
  readonly distant=seaGeometry(true)
  readonly view:SeaView={x:0,z:0,grid:standardGrid}
  private patches=new Map<number,{grid:typeof standardGrid;geometry:T.BufferGeometry}>()
  private recent=Infinity
  choose(x:number,z:number,distance:number,low:boolean){
    const view=this.view
    view.x=x;view.z=z
    if(low&&distance>94){view.grid=coarseGrid;return this.distant}
    if(distance>seaReach+9){view.grid=standardGrid;return this.standard}
    const col=Math.round(x/bandSpan),row=Math.round(z/bandSpan)
    const key=col*1024+row
    let patch=this.patches.get(key)
    if(!patch){
      const grid=bandGrid(col*bandSpan,row*bandSpan)
      patch={grid,geometry:seaGeometry(false,grid)}
      if(this.patches.size>=4){
        const oldest=this.patches.keys().next().value!
        this.patches.get(oldest)!.geometry.dispose()
        this.patches.delete(oldest)
      }
    }
    if(this.recent!==key){
      this.patches.delete(key)
      this.patches.set(key,patch)
      this.recent=key
    }
    view.grid=patch.grid
    return patch.geometry
  }
}

export class WaterMirror {
  private target=new T.WebGLRenderTarget(688,387,{type:T.HalfFloatType,minFilter:T.LinearFilter,depthBuffer:true})
  private mirror=new T.PerspectiveCamera()
  private aim=new T.Vector3()
  private plane=new T.Plane()
  private clip=new T.Vector4()
  private corner=new T.Vector4()
  readonly map={value:null as T.Texture|null}
  readonly blend={value:0}
  readonly vp={value:new T.Matrix4()}
  private nearWater(c:T.Vector3,q:QualityControl){
    if(inCanal(c))return true
    const reach=(q.level==='performance'?43:64)+max(0,c.y-4)
    return min(c.x-WEST_SHORE,EAST_SHORE-c.x,c.z-NORTH_SHORE,SOUTH_SHORE-c.z,abs(c.x-CHANNEL_W),abs(c.x-CHANNEL_E))<reach
  }
  render(renderer:T.WebGLRenderer,scene:T.Scene,view:T.PerspectiveCamera,q:QualityControl,skip:T.Object3D[]){
    this.blend.value=0
    if(q.cheap||view.position.y<SEA+.08||!this.nearWater(view.position,q))return
    const m=this.mirror
    m.position.copy(view.position)
    m.position.y=2*SEA-view.position.y
    m.up.set(0,1,0).applyQuaternion(view.quaternion)
    m.up.y*=-1
    view.getWorldDirection(this.aim);this.aim.y*=-1
    m.lookAt(this.aim.add(m.position))
    m.aspect=view.aspect;m.fov=view.fov
    m.near=.128;m.far=405
    m.updateProjectionMatrix()
    m.updateMatrixWorld()
    this.vp.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse)
    // Oblique near plane at sea level keeps terrain undersides out of the reflection.
    const plane=this.plane.setComponents(0,1,0,-SEA+.048).applyMatrix4(m.matrixWorldInverse)
    const c=this.clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    const e=m.projectionMatrix.elements
    const w=this.corner.set((Math.sign(c.x)+e[8])/e[0],(Math.sign(c.y)+e[9])/e[5],-1,(1+e[10])/e[14])
    const det=c.dot(w)
    if(det<.004)return
    c.multiplyScalar(2/det)
    e[2]=c.x;e[6]=c.y;e[10]=1+c.z;e[14]=c.w
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert()
    const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
    const visible=skip.map(o=>o.visible)
    const width=q.level==='performance'?(matchMedia('(pointer:coarse)').matches?256:384):q.level==='balanced'?592:864
    this.target.setSize(width,Math.round(width/m.aspect))
    for(const o of skip)o.visible=false
    this.map.value=null
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(this.target)
    renderer.render(scene,m)
    renderer.setRenderTarget(prev)
    renderer.shadowMap.autoUpdate=auto
    skip.forEach((o,i)=>o.visible=visible[i])
    this.blend.value=1
    this.map.value=this.target.texture
  }
}
