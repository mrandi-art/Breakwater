import * as T from 'three'
import {distSq,sin,smooth} from '../../core/math'
import type {Game} from '../../sim/game'
import type {Fire} from '../../sim/action/street-effects'

export const fireEnvelope=(e:Fire,t:number)=>smooth(0,.32,t)*(1-smooth(e.span-1.21,e.span,t))
export const flickerAt=(t:number,phase:number)=>.93+.12*sin(t*13.1+phase)+.08*sin(24.7*t+3.7*phase)+.046*sin(t*38.1)
const capacity=4

// Bounded incident light, shared by the ground, traffic, wreckage and facades.
// Keep the number of Three lights stable. A blast must never recompile all
// the scene's materials or bake a flash into the slow street probe.
export class FireLights{
  readonly count={value:0}
  readonly sources={value:Array.from({length:capacity},()=>new T.Vector4())}
  private scores=new Float64Array(capacity)
  update(g:Game){
    this.count.value=0
    for(const e of g.effects.bursts){
      const t=g.time-e.at
      const flash=1-smooth(.04,.31,t),glow=1-smooth(.14,.82,t)
      this.push(g,e.x,e.y+.49+t*1.15,e.z,(flash*9+glow*3.6)*e.size/6)
    }
    for(const e of g.effects.fires){
      const t=g.time-e.at
      const k=fireEnvelope(e,t)*flickerAt(t,e.at)
      this.push(g,e.x+.13*sin(t*4.7),e.y+.61+.4*k,e.z,e.size*k)
    }
  }
  private push(g:Game,x:number,y:number,z:number,power:number){
    if(power<.002)return
    const d=distSq(g.p,{x,z})
    if(d>105*105)return
    const score=power/(8+d)
    const weights=this.scores,list=this.sources.value
    let i=this.count.value
    if(i===capacity&&weights[i-1]>=score)return
    while(i>0&&weights[i-1]<score){
      if(i<capacity){
        weights[i]=weights[i-1]
        list[i].copy(list[i-1])
      }
      i--
    }
    weights[i]=score
    list[i].set(x,y,z,power)
    if(this.count.value<capacity)this.count.value++
  }
  receive(material:T.MeshLambertMaterial|T.MeshPhongMaterial,interior=false){
    const base=material.onBeforeCompile,key=material.customProgramCacheKey()+(interior?' hot shell':' firelight')
    material.customProgramCacheKey=()=>key
    material.onBeforeCompile=(s,renderer)=>{
      base.call(material,s,renderer)
      s.uniforms.fireCount=this.count
      s.uniforms.fireLights=this.sources
      s.fragmentShader=`
        uniform int fireCount;
        uniform vec4 fireLights[${capacity}];
      `+s.fragmentShader.replace('#include <opaque_fragment>',`
        if(fireCount>0){
          vec3 sourcePoint=cameraPosition-vViewPosition*mat3(viewMatrix);
          vec3 surfaceNormal=normal*mat3(viewMatrix);
          vec3 toEye=normalize(vViewPosition)*mat3(viewMatrix);
          for(int f=0;f<${capacity};f++){
            if(f>=fireCount)break;
            vec3 delta=fireLights[f].xyz-sourcePoint;
            float range2=dot(delta,delta);
            float power=fireLights[f].w;
            float falloff=max(0.,1.-range2/(35.+9.*power));
            vec3 ray=delta*inversesqrt(max(.002,range2));
            float gain=power*falloff*falloff/(1.+range2*.78);
            float incidence=dot(surfaceNormal,ray);
            float matte=${interior?'.21+.62*abs(incidence)':'.073+.927*max(0.,incidence)'};
            vec3 halfway=ray+toEye;
            float highlight=max(0.,dot(surfaceNormal,halfway)*inversesqrt(max(.001,dot(halfway,halfway))));
            float spec=pow(highlight,15.)*max(0.,incidence);
            vec3 bounce=(diffuseColor.rgb+${interior?'vec3(.069)':'vec3(.009)'})*matte*1.48+vec3(.22*spec);
            outgoingLight+=vec3(1.,.194,.024)*gain*bounce;
          }
        }
        #include <opaque_fragment>
      `)
    }
  }
}
