import * as T from 'three'
import {cos,mod,Random,sin} from '../core/math'
import type {Game} from '../sim/game'
import {onshore} from './atmosphere'
import {RainCover,coverSize} from './rain-cover'

// Two scales of rain, with a pair of fall speeds in each. Wrap in world
// metres on the CPU to keep the shader precise even after hours of play.
const flights=[
  {span:22,height:18,fall:14.6,wind:4.61},
  {span:60,height:32,fall:16.9,wind:5.12},
  {span:60,height:32,fall:12.2,wind:4.67},
  {span:22,height:18,fall:10.2,wind:4.36},
]
const count=4096,compact=1856

const vertex=`
  attribute vec4 seed;
  attribute vec2 traits;
  uniform vec3 offset[4];
  uniform vec3 velocity[4];
  uniform vec2 cell[4];
  uniform vec3 motion;
  uniform vec2 resolution;
  uniform vec2 coverCenter;
  uniform sampler2D shelter;
  uniform float amount;
  varying vec2 streak;
  varying float alpha;

  float roof(vec3 p){
    vec2 coord=(p.xz-coverCenter)/${coverSize.toFixed(1)}+.5;
    return texture2D(shelter,coord).r*63.75;
  }
  void main(){
    int id=int(seed.w);
    vec3 span=cell[id].xyx;
    vec3 delta=mod(seed.xyz*span+offset[id]-cameraPosition+span*.5,span)-span*.5;
    vec3 drop=cameraPosition+delta;
    vec3 edge=abs(delta)/span;
    float life=1.-smoothstep(.375,.499,max(max(edge.x,edge.y),edge.z));
    float d=length(delta);
    // At light rain some drops have yet to arrive. Even at full rainfall,
    // taper both ends of the volume before selecting the next periodic copy.
    float strength=smoothstep(.84*traits.x,.84*traits.x+.16,amount);
    float fade=smoothstep(.85,2.85,d)*(1.-smoothstep(8.,31.,d));
    float shutter=mix(.015,.037,traits.y);
    vec3 past=drop-velocity[id]*shutter;
    alpha=life*strength*fade*(.147+.199*traits.y);
    streak=position.xy*2.;
    vec4 head=projectionMatrix*viewMatrix*vec4(drop,1.);
    // Motion changes the apparent streak during exposure. It never changes
    // the world point at which the drop meets an occluder.
    vec4 tail=projectionMatrix*viewMatrix*vec4(past+motion*shutter,1.);
    if(alpha<.002||head.w<.35||tail.w<.35||
      any(greaterThan(min(abs(head.xy),abs(tail.xy)),vec2(max(head.w,tail.w)+.08)))){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    float ceiling=max(roof(drop),roof(past));
    if(ceiling>0.)alpha*=smoothstep(ceiling,ceiling+.15,drop.y);
    vec2 along=(tail.xy/tail.w-head.xy/head.w)*resolution;
    vec2 axis=vec2(along.y,-along.x)/max(.01,length(along));
    // A very close drop at motorway speed should not slash the whole view.
    float limit=.197*min(resolution.x,resolution.y);
    tail=mix(head,tail,min(1.,limit/max(.01,length(along))));
    float width=clamp(.019*resolution.y/head.w,1.75,3.01);
    gl_Position=mix(head,tail,position.y+.5);
    gl_Position.xy+=axis*streak.x*width*gl_Position.w/resolution;
  }`

const fragment=`
  uniform vec3 tint;
  varying vec2 streak;
  varying float alpha;
  void main(){
    float rim=1.-smoothstep(.06,.97,abs(streak.x));
    float tip=smoothstep(-1.,-.69,streak.y)*(1.-smoothstep(-.61,1.,streak.y));
    gl_FragColor=vec4(tint,alpha*rim*tip);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export class Rain {
  exposed=false
  private cover?:RainCover
  private eye?:T.Camera
  private previous=new T.Vector3()
  private last=-1
  private intensity=0
  private u={
    offset:{value:flights.map(()=>new T.Vector3())},
    velocity:{value:flights.map(()=>new T.Vector3())},
    cell:{value:flights.map(f=>new T.Vector2(f.span,f.height))},
    tint:{value:new T.Color()},amount:{value:0},
    resolution:{value:new T.Vector2()},motion:{value:new T.Vector3()},
    shelter:{value:null as T.DataTexture|null},coverCenter:{value:new T.Vector2()},
  }
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  constructor(){
    const quad=new T.PlaneGeometry(),geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',quad.attributes.position)
    geo.setIndex(quad.index)
    const rng=new Random(537)
    const seeds=[],traits=[]
    for(let i=0;i<count;i++){
      seeds.push(rng.next(),rng.next(),rng.next(),i%flights.length)
      traits.push(rng.next(),rng.next())
    }
    geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
    geo.setAttribute('traits',new T.InstancedBufferAttribute(new Float32Array(traits),2))
    const rain=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:this.u,
      transparent:true,depthWrite:false})
    this.mesh=new T.Mesh(geo,rain)
    this.mesh.name='Coastal rain'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=9
    this.mesh.onBeforeRender=(renderer,_,camera)=>{
      // Keep nearby streaks out of the slowly refreshed vehicle cubemap.
      this.u.amount.value=camera===this.eye?this.intensity:0
      renderer.getDrawingBufferSize(this.u.resolution.value)
    }
  }
  update(g:Game,camera:T.Camera,night:number,cheap:boolean){
    const u=this.u,time=g.time,dt=time-this.last
    this.eye=camera
    this.mesh.visible=g.rain>.004
    const motion=u.motion.value
    if(dt>0&&dt<.2&&this.last>=0){
      motion.subVectors(camera.position,this.previous).divideScalar(dt)
      if(motion.lengthSq()>72*72)motion.setScalar(0)
      else motion.clampLength(0,34)
    }else if(dt!==0||!this.previous.equals(camera.position))motion.setScalar(0)
    this.last=time
    this.previous.copy(camera.position)
    this.exposed=false
    if(!this.mesh.visible)return
    this.cover??=new RainCover(g.city)
    this.cover.update(camera.position)
    this.exposed=this.cover.heightAt(camera.position)<camera.position.y
    u.shelter.value=this.cover.texture
    u.coverCenter.value=this.cover.center
    this.mesh.geometry.instanceCount=cheap?compact:count
    this.intensity=g.rain
    u.tint.value.setRGB(.563,.725,.79).multiplyScalar(1-night*.74)
    for(let i=0;i<flights.length;i++){
      const {span,height,fall,wind}=flights[i]
      const phase=time*.918+i*.33
      const drift=wind*time+.827*sin(phase)
      const speed=wind+.827*.918*cos(phase)
      u.offset.value[i].set(mod(onshore.x*drift,span),mod(-fall*time,height),mod(onshore.y*drift,span))
      u.velocity.value[i].set(onshore.x*speed,-fall,onshore.y*speed)
    }
  }
}
