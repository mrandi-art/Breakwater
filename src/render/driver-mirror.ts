import * as T from 'three'
import {abs,clamp,cos,max,min,PI,sin} from '../core/math'
import type {Game} from '../sim/game'
import type {Vehicle} from '../sim/vehicle'
import type {Quality} from './quality'
import {RearTraffic} from './rear-traffic'
import {renderRearView} from './rear-view'

const width=416,height=112
export const liveRear=(q:Quality)=>q==='balanced'||q==='cinematic'

// The physical mirror in the low fastback is above the default sightline,
// and every central mount is out of shot in portrait. Use a wide digital
// mirror, preserving its aspect and the sightline to the next junction.
export function mirrorRect(w:number,h:number,touch:boolean,racing=false){
  const portrait=w/h<.8
  const narrow=touch&&w<654
  const size=portrait?min(w*.46,max(116,w-180),272):min(w*(touch?.18:.25),h*.49,448)
  const tall=size/3.45
  const right=portrait?w*.963:narrow?w*.95:touch?min(w*.813,w-124):w*.859
  const top=portrait?racing?max(52,h*.173-tall):max(79,h*.15-tall*.5):narrow?max(53,h*.14):h*.031
  return {x:Math.round(right-size),y:Math.round(top),width:Math.round(size),height:Math.round(tall)}
}

export function rearLens(camera:T.PerspectiveCamera,c:Vehicle){
  // Look over the rear bumper, past the spare, chauffeur partition and head.
  const distance=c.model.length*.5+.035
  camera.position.set(c.x-sin(c.h)*distance,c.y+clamp(c.model.height-.12,1.15,1.64),c.z+cos(c.h)*distance)
  camera.rotation.set(-.076,PI-c.h,0,'YXZ')
  camera.updateMatrixWorld()
}

// Draw a bevel, rubber seal and image in one pass. The render target is
// viewed from behind the vehicle, hence the horizontal flip. The schematic
// already has driver-relative coordinates. Neither needs another scene.
function instrument(){
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,transparent:true,
    uniforms:{rect:{value:new T.Vector4()},rear:{value:null},live:{value:0},night:{value:0}},
    vertexShader:`
      uniform vec4 rect;
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=vec4(rect.xy+position.xy*rect.zw,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D rear;
      uniform float live,night;
      varying vec2 st;
      void main(){
        vec2 p=(st-.5)*vec2(3.45,1.);
        vec2 d=abs(p)-vec2(1.55,.33);
        float edge=length(max(d,vec2(0)))+min(max(d.x,d.y),0.);
        float aa=max(fwidth(edge),.001);
        float opacity=1.-smoothstep(.158-aa,.158,edge);
        if(opacity<=0.)discard;
        float top=smoothstep(-.47,.47,p.y);
        vec3 rim=mix(vec3(.008,.009,.011),vec3(.059,.066,.076),top);
        float lip=1.-smoothstep(.002,.017,abs(edge-.14));
        rim+=vec3(.21,.22,.225)*lip*(.23+top*.77);
        rim*=1.-.65*night;
        vec2 q=p/vec2(3.22,.867)+.5;
        q.x=mix(q.x,1.-q.x,live);
        vec3 image=texture2D(rear,q).rgb;
        image*=mix(vec3(1.),vec3(.91,.97,1.)*(.94+.26*night),live);
        float border=smoothstep(.093-aa,.093+aa,edge);
        gl_FragColor=vec4(mix(image,rim,border),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(),material)
  mesh.frustumCulled=false
  mesh.renderOrder=1000
  mesh.name='Driver rear-view mirror'
  mesh.visible=false
  return mesh
}

export class DriverMirror {
  readonly camera=new T.PerspectiveCamera(31,width/height,.13,124)
  readonly mesh=instrument()
  private target?:T.WebGLRenderTarget
  private fallback?:RearTraffic
  private current?:Vehicle
  private preset?:Quality
  private capture=false
  private last=-1
  private lastClock=0
  private lastRain=0
  private w=0
  private h=0
  private coarse=false
  private racing=false
  rect=mirrorRect(960,540,false)
  active=false

  get liveTexture(){
    return this.active&&this.preset&&liveRear(this.preset)?this.target?.texture:undefined
  }

  resize(w:number,h:number,coarse:boolean,racing:boolean){
    if(this.w===w&&this.h===h&&this.coarse===coarse&&this.racing===racing)return
    this.w=w;this.h=h;this.coarse=coarse;this.racing=racing
    const r=this.rect=mirrorRect(w,h,coarse||w<=720,racing)
    this.mesh.material.uniforms.rect.value.set(
      (r.x*2+r.width)/w-1,1-(r.y*2+r.height)/h,r.width*2/w,r.height*2/h)
  }
  hide(){
    this.mesh.visible=false
    this.capture=this.active=false
    this.current=undefined
  }
  prepare(g:Game,c:Vehicle,q:Quality){
    this.active=true
    this.capture=false
    const live=liveRear(q)
    const hz=q==='cinematic'?18:q==='balanced'?12:10
    const elapsed=g.time-this.last
    const reset=c!==this.current||q!==this.preset||elapsed<0||abs(g.clock-this.lastClock)>.6||abs(g.rain-this.lastRain)>.4
    if(!reset&&elapsed+1e-6<1/hz)return
    this.current=c
    this.preset=q
    this.last=g.time
    this.lastClock=g.clock
    this.lastRain=g.rain
    this.capture=true
    if(live){
      rearLens(this.camera,c)
      return this.camera
    }
  }
  refresh(g:Game,night:number,renderer:T.WebGLRenderer,scene:T.Scene,hide:T.Object3D[]){
    const u=this.mesh.material.uniforms
    u.night.value=night
    if(!this.capture||!this.current||!this.preset)return
    this.capture=false
    if(liveRear(this.preset)){
      this.target??=new T.WebGLRenderTarget(width,height,{
        type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
      })
      renderRearView(renderer,scene,this.camera,this.target,hide)
      u.rear.value=this.target.texture
      u.live.value=1
    }else{
      this.fallback??=new RearTraffic()
      this.fallback.update(g,this.current,night)
      u.rear.value=this.fallback.texture
      u.live.value=0
    }
  }
}
