import * as T from 'three'
import type { Quality } from './quality'
import type { Weather } from './weather'
import {smooth} from '../core/math'

// Project a direction (w=0), including the camera's off-axis framing.
// Fade at the edges before the bloom textures would start clamping to them.
export function projectSun(view:T.PerspectiveCamera,direction:T.Vector3,amount:number,out:T.Vector4){
  out.set(direction.x,direction.y,direction.z,0)
    .applyMatrix4(view.matrixWorldInverse).applyMatrix4(view.projectionMatrix)
  if(out.w<=.01||amount<=0)return out.set(0,0,0,1)
  const x=.5+.5*out.x/out.w,y=.5+.5*out.y/out.w
  const fade=smooth(0,.095,Math.min(x,y,1-x,1-y))
  return out.set(x,y,amount*fade,view.aspect)
}

const vertexShader=`
varying vec2 tc;
void main(){
  tc=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`

// Recover positions from device depth. Looking up pixel centres keeps a sloping
// road coplanar even when the half-size pass has an odd number of columns.
const depthFunctions=`
varying vec2 tc;
uniform sampler2D depthMap;
uniform vec2 pixel;
uniform vec2 clip;
uniform vec2 slopes;
uniform vec2 opticalCenter;
float distanceAt(vec2 uv){
  float d=texture2D(depthMap,uv).r;
  return clip.x/(1.0-d*clip.y);
}
vec3 eyePoint(vec2 uv){
  uv=(floor(uv/pixel)+.5)*pixel;
  return vec3((uv*2.-1.+opticalCenter)*slopes,-1.)*distanceAt(uv);
}`

// A view-space hemisphere projected onto the depth buffer. Choose derivatives
// on the flat side of each silhouette to avoid dark outlines on foreground edges.
const contactShader=depthFunctions+`
vec3 tangentAt(vec3 p,vec2 centre,vec2 stepUV){
  vec3 a=eyePoint(centre+stepUV)-p;
  vec3 b=p-eyePoint(centre-stepUV);
  return abs(a.z)<abs(b.z)?a:b;
}
void main(){
  vec2 centre=(floor(tc/pixel)+.5)*pixel;
  vec3 p=eyePoint(centre);
  float z=-p.z;
  if(z>88.){
    gl_FragColor=vec4(1.,z,0.,1.);
    return;
  }
  vec3 dx=tangentAt(p,centre,vec2(pixel.x,0.));
  vec3 dy=tangentAt(p,centre,vec2(0.,pixel.y));
  vec3 perp=cross(dx,dy);
  vec3 n=perp*inversesqrt(max(1.e-24,dot(perp,perp)));
  float radius=clamp(z*.19,.27,1.5);
  vec2 ring=.5*radius/(slopes*z);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float phi=jitter*6.2831853;
  vec2 dir=vec2(cos(phi),sin(phi));
  float sum=0.;
  for(int i=0;i<16;++i){
    float stepSize=(float(i)+.58+jitter*.45)*.0625;
    vec2 uv=centre+dir*(ring*stepSize*stepSize+pixel*1.83);
    vec3 delta=eyePoint(clamp(uv,pixel,1.-pixel))-p;
    float len2=max(.000001,dot(delta,delta));
    float incidence=(dot(n,delta)-.0024-z*.00015)*inversesqrt(len2);
    float range=max(0.,1.-len2/(radius*radius));
    sum+=max(0.,incidence-.065)*range;
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  float intensity=1.-smoothstep(32.,88.,z);
  float ao=exp(-sum*.242*intensity);
  gl_FragColor=vec4(max(.3,ao),z,0.,1.);
}`

const denoiseShader=`
varying vec2 tc;
uniform sampler2D source;
uniform vec2 strideUV;
void main(){
  vec2 centre=texture2D(source,tc).rg;
  float value=centre.x;
  float weight=1.;
  float sigma=1./(.023+.009*centre.y);
  for(int i=-3;i<=3;i++){
    if(i==0)continue;
    float x=float(i);
    vec2 a=texture2D(source,tc+x*strideUV).rg;
    float k=(a.y-centre.y)*sigma;
    float w=exp2(-.153*x*x-k*k);
    value+=w*a.x;
    weight+=w;
  }
  gl_FragColor=vec4(value/weight,centre.y,0.,1.);
}`

// Downsample in linear light so small, very bright sources still cast a glow.
// The threshold is soft and finite, including at the centre of the sun.
const scatterShader=`
varying vec2 tc;
uniform sampler2D source;
uniform vec2 spread;
uniform float threshold;
uniform vec4 solar;
uniform sampler2D depthMap;
// Store sun visibility in the otherwise unused bloom alpha. First isolate
// bright sky using the resolved depth. Then integrate along the light ray
// in the eighth- and sixteenth-resolution buffers, behind foreground edges.
float shafts(vec3 light){
  if(solar.z<=0.)return 0.;
  vec2 ray=solar.xy-tc;
  if(threshold>.5){
    vec2 angular=ray*vec2(solar.w,1.);
    float sky=smoothstep(.999995,1.,texture2D(depthMap,tc).r);
    float sourceLight=smoothstep(.42,1.78,max(light.r,light.g));
    return sky*sourceLight*exp2(-54.*dot(angular,angular))*solar.z;
  }
  float air=0.;
  for(int i=0;i<12;i++){
    float t=(float(i)+.5)/12.;
    air+=texture2D(source,tc+ray*(.65*t)).a;
  }
  return air/12.;
}
vec3 sampleLight(vec2 uv){
  vec3 c=clamp(texture2D(source,uv).rgb,0.,12.);
  float peak=max(max(c.r,c.g),c.b);
  return c*mix(1.,smoothstep(.62,1.86,peak),threshold);
}
void main(){
  vec3 sum=4.*sampleLight(tc);
  sum+=sampleLight(tc+spread);
  sum+=sampleLight(tc-spread);
  sum+=sampleLight(tc+vec2(-spread.x,spread.y));
  sum+=sampleLight(tc+vec2(spread.x,-spread.y));
  gl_FragColor=vec4(sum*.125,shafts(sum*.125));
}`

const finishShader=depthFunctions+`
uniform sampler2D radiance;
uniform sampler2D occlusion;
uniform sampler2D tight;
uniform sampler2D wide;
uniform vec3 climate;
uniform vec4 hotAir[2];
uniform int hotCount;
uniform float heatTime;
uniform sampler2D heatFlow;
// Bend distant light only along sightlines through a hot column. Test
// both the source and destination against opaque depth so a foreground
// shoulder, dashboard or pole stays sharp even at the edge of the plume.
vec2 heatOffset(float depth){
  vec2 ray=(tc*2.-1.+opticalCenter)*slopes;
  vec2 offset=vec2(0.);
  for(int i=0;i<2;i++){
    if(i>=hotCount)break;
    vec4 source=hotAir[i];
    float z=-source.z;
    if(depth<=z-.28)continue;
    vec2 delta=ray*z-source.xy;
    vec2 local=delta*vec2(.632,.481);
    float extent=1.-dot(local,local);
    if(extent<=0.)continue;
    vec2 sampleAt=delta*vec2(.098,.059)-vec2(.057,.217)*heatTime;
    vec2 current=textureLod(heatFlow,sampleAt,.74).gb-.5;
    float amplitude=extent*smoothstep(z-.28,z+.32,depth)*source.w;
    vec2 shift=current*amplitude*vec2(.114,.057)/(z*slopes);
    offset+=shift*smoothstep(z-.28,z+.32,distanceAt(tc+shift));
  }
  return clamp(offset,-.008,.008);
}
void main(){
  float depth=distanceAt(tc);
  vec2 at=tc;
  if(hotCount>0)at+=heatOffset(depth);
  vec3 raw=max(texture2D(radiance,at).rgb,vec3(0.));
  vec2 shadow=texture2D(occlusion,tc).rg;
  float agreement=1.-smoothstep(.09,.5,abs(shadow.g-depth)/max(depth,.1));
  float ao=mix(1.,shadow.r,agreement);
  vec4 nearGlow=texture2D(tight,tc),farGlow=texture2D(wide,tc);
  vec3 bloom=nearGlow.rgb*.032+farGlow.rgb*.105;
  float night=climate.x;
  float dusk=climate.y;
  float rain=climate.z;
  vec3 light=raw*ao+bloom*(.6+.51*dusk+night*.84+rain*.28);
  float sunAir=(nearGlow.a*.084+farGlow.a*.35)*smoothstep(1.8,22.,depth);
  light+=vec3(1.,.57,.26)*sunAir;
  light*=mix(vec3(1.035,.996,.952),vec3(.88,.988,1.),rain);
  gl_FragColor=vec4(light,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 rgb=gl_FragColor.rgb;
  float luma=dot(rgb,vec3(.25,.64,.11));
  rgb=mix(vec3(luma),rgb,.897+.08*night-.22*rain);
  // Preserve detail in the dark end of the display range.
  rgb=rgb*(1.06-.042*night)-.023+.035*night;
  rgb+=vec3(.006,.013,.023)*(1.-smoothstep(.05,.68,luma));
  gl_FragColor.rgb=clamp(rgb,0.,1.);
}`

const pass=(fragmentShader:string,uniforms:Record<string,T.IUniform>,toneMapped=false)=>
  new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,toneMapped,depthTest:false,depthWrite:false})
const buffer=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})


/** Runs once for the main camera. Cubemaps, water, wet roads and the HTML HUD
 * stay separate. The cheap presets do no offscreen work or GPU allocations here. */
export class Finish {
  private readonly scene=new T.Scene()
  private readonly camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private readonly hdr=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  private readonly ao=buffer()
  private readonly scratch=buffer()
  private readonly bright=buffer()
  private readonly middle=buffer()
  private readonly broad=buffer()
  private readonly size=new T.Vector2()
  private readonly depth={
    pixel:{value:new T.Vector2()},slopes:{value:new T.Vector2()},opticalCenter:{value:new T.Vector2()},
    clip:{value:new T.Vector2()},depthMap:{value:this.hdr.depthTexture}
  }
  private readonly contacts=pass(contactShader,this.depth)
  private readonly filter=pass(denoiseShader,{source:{value:null},strideUV:{value:new T.Vector2()}})
  private readonly scatter=pass(scatterShader,{source:{value:null},spread:{value:new T.Vector2()},threshold:{value:0},
    depthMap:this.depth.depthMap,solar:{value:new T.Vector4()}})
  private readonly final=pass(finishShader,{
    ...this.depth,radiance:{value:this.hdr.texture},occlusion:{value:this.ao.texture},
    tight:{value:this.middle.texture},wide:{value:this.broad.texture},climate:{value:new T.Vector3()},
    hotAir:{value:[new T.Vector4(),new T.Vector4()]},hotCount:{value:0},
    heatTime:{value:0},heatFlow:{value:null}
  },true)
  private readonly triangle:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly supported:boolean
  active=false
  constructor(private renderer:T.WebGLRenderer){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.triangle=new T.Mesh(g,this.contacts)
    this.triangle.frustumCulled=false
    this.scene.add(this.triangle)
    const gl=renderer.getContext() as WebGL2RenderingContext
    this.supported=renderer.extensions.has('EXT_color_buffer_float')
    if(this.supported&&gl.getContextAttributes()?.antialias){
      const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES) as Int32Array
      this.hdr.samples=counts.includes(4)?4:counts.includes(2)?2:0
    }
  }
  resize(level:Quality){
    this.active=this.supported&&(level==='balanced'||level==='cinematic')
    const {x:w,y:h}=this.renderer.getDrawingBufferSize(this.size)
    const set=(t:T.WebGLRenderTarget,divisor:number)=>{
      const width=this.active?Math.max(1,Math.ceil(w/divisor)):1
      const height=this.active?Math.max(1,Math.ceil(h/divisor)):1
      t.setSize(width,height)
    }
    this.depth.pixel.value.set(1/w,1/h)
    set(this.hdr,1)
    set(this.ao,level==='cinematic'?2:3)
    set(this.scratch,level==='cinematic'?2:3)
    set(this.bright,4)
    set(this.middle,8)
    set(this.broad,16)
  }
  private drawPass(mat:T.ShaderMaterial,target:T.WebGLRenderTarget|null){
    this.triangle.material=mat
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene,this.camera)
  }
  private blur(from:T.WebGLRenderTarget,to:T.WebGLRenderTarget,x:number,y:number){
    this.filter.uniforms.source.value=from.texture
    this.filter.uniforms.strideUV.value.set(x/from.width,y/from.height)
    this.drawPass(this.filter,to)
  }
  private spread(from:T.WebGLRenderTarget,to:T.WebGLRenderTarget,offset:number,threshold:number){
    this.scatter.uniforms.source.value=from.texture
    this.scatter.uniforms.spread.value.set(offset/from.width,offset/from.height)
    this.scatter.uniforms.threshold.value=threshold
    this.drawPass(this.scatter,to)
  }
  private convection(view:T.PerspectiveCamera,weather:Weather){
    const {heatTime,heatFlow,hotCount,hotAir}=this.final.uniforms
    const lights=weather.materials.fireLights
    heatTime.value=weather.materials.time.value
    heatFlow.value=weather.uniforms.uClouds.value
    hotCount.value=0
    for(let i=0;i<lights.count.value&&hotCount.value<2;i++){
      const source=lights.sources.value[i]
      const point:T.Vector4=hotAir.value[hotCount.value]
      point.set(source.x,source.y+1.49,source.z,1).applyMatrix4(view.matrixWorldInverse)
      const d=-point.z
      if(d<1.4||d>36||Math.abs(point.x)>d*this.depth.slopes.value.x+2)continue
      point.w=smooth(1.4,4,d)*(1-smooth(19,36,d))*Math.min(1.33,source.w*.48)
      hotCount.value++
    }
  }
  render(world:T.Scene,view:T.PerspectiveCamera,weather:Weather){
    const r=this.renderer
    if(!this.active){
      r.render(world,view)
      return
    }
    const projection=view.projectionMatrix.elements
    this.depth.opticalCenter.value.set(projection[8],projection[9])
    this.depth.slopes.value.set(1/projection[0],1/projection[5])
    this.depth.clip.value.set(view.near,1-view.near/view.far)
    this.final.uniforms.climate.value.set(weather.night,weather.dusk,weather.uniforms.uStorm.value)
    const reset=r.info.autoReset
    r.info.autoReset=false
    r.info.reset()
    try{
      r.setRenderTarget(this.hdr)
      r.render(world,view)
      const clear=(1-weather.uniforms.uStorm.value)*weather.uniforms.uDay.value
      projectSun(view,weather.direction,clear*clear*weather.dusk,
        this.scatter.uniforms.solar.value)
      this.drawPass(this.contacts,this.ao)
      this.blur(this.ao,this.scratch,1,0)
      this.blur(this.scratch,this.ao,0,1)
      this.spread(this.hdr,this.bright,1.24,1)
      this.spread(this.bright,this.middle,1.19,0)
      this.spread(this.middle,this.broad,1.45,0)
      this.convection(view,weather)
      this.drawPass(this.final,null)
    }finally{
      r.setRenderTarget(null)
      r.info.autoReset=reset
    }
  }
}
