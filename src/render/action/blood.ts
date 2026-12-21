import * as T from 'three'
import {abs,cos,distSq,sin,sq} from '../../core/math'
import type {Game} from '../../sim/game'
import {bodyLimit} from '../../sim/action/falls'
import type {BloodPool} from '../../sim/action/falls'
import {CURB} from '../../world/city'
import {openWater} from '../../world/roads'
import {sandMeshHeight,slope} from '../../world/sand'
import type {QualityControl} from '../quality'

// Sample a fixed field in the torso's frame. The fluid front advances
// through it, so the little fingers and separate droplets stay in place.
const shape=`
  varying vec4 vStain;
  uniform float poolTime;
  float stainHash(vec2 cell){
    vec3 q=fract(cell.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float stainNoise(vec2 p){
    vec2 i=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(stainHash(i),stainHash(i+vec2(1.,0.)),u.x),
      mix(stainHash(i+vec2(0.,1.)),stainHash(i+1.),u.x),u.y);
  }
`
const surface=`
  float age=max(0.,poolTime-vStain.z);
  float spread=1.-exp(-age*1.02);
  float dry=smoothstep(6.,43.,age);
  vec2 q=vStain.xy;
  vec2 seed=vec2(vStain.w,-vStain.w*.74);
  vec2 st=q+seed;
  float coarse=stainNoise(st*3.9);
  float small=stainNoise(st*12.4);
  float grain=stainNoise(st*64.);
  float radius=length(q*vec2(1.13,.94));
  float flow=radius+(coarse-.5)*.253+(small-.5)*.09+(grain-.5)*.036;
  float front=.127+.704*spread-flow;
  float aa=clamp(fwidth(flow)*.75,.005,.059);
  float coverage=smoothstep(-aa,aa,front);

  // The small spatters appear on landing. Vary the size, aspect and
  // position within each cell, leaving gaps beyond the expanding edge.
  vec2 cell=st*8.1;
  vec2 id=floor(cell);
  float jitter=stainHash(id);
  vec2 offset=vec2(stainHash(id+.37),stainHash(id-9.52))-.5;
  vec2 uv=(fract(cell)-.5-offset*.61)*vec2(1.13,.86);
  float r=length(uv);
  float edge=clamp(fwidth(r)*.54,.012,.211);
  float drop=.036+.146*jitter*jitter*jitter;
  float speck=(1.-smoothstep(drop-edge,drop+edge,r))*smoothstep(.49,.68,jitter);
  speck*=1.-smoothstep(.85,1.13,radius+.13*(coarse-.5));
  float pigment=max(coverage,speck);
  if(pigment<.008)discard;
  float rim=1.-smoothstep(.0,.074,abs(front));
  float depth=clamp(.26+.72*coverage+.17*small-.25*rim,0.,1.);
  vec3 fresh=mix(vec3(.37,.009,.01),vec3(.129,.0018,.003),depth);
  vec3 colour=mix(fresh,vec3(.064,.004,.003),dry)*(.73+.28*grain+.2*coarse);
  diffuseColor.rgb=colour;
  diffuseColor.a=pigment*smoothstep(.0,.18,age)*(.78+.17*depth);
`

const steps=20,span=1.23
const vertices=bodyLimit*(steps+1)**2
function attribute(n:number){
  return new T.BufferAttribute(new Float32Array(vertices*n),n).setUsage(T.DynamicDrawUsage)
}

/** One ground-conforming draw for all visible pools. Only rebuild the
 * patches when the set changes. The material handles spreading and drying. */
export class BloodPools {
  readonly geo=new T.BufferGeometry()
  readonly mesh:T.Mesh
  private position=attribute(3)
  private normal=attribute(3)
  private stain=attribute(4)
  private valid=new Uint8Array((steps+1)**2)
  private index=new T.BufferAttribute(new Uint16Array(bodyLimit*steps*steps*6),1).setUsage(T.DynamicDrawUsage)
  private clock={value:0}
  private patches:BloodPool[]=[]
  private points=0
  private count=0
  constructor(){
    this.geo.setAttribute('position',this.position)
    this.geo.setAttribute('normal',this.normal)
    this.geo.setAttribute('stain',this.stain)
    this.geo.setIndex(this.index)
    this.geo.setDrawRange(0,0)
    const material=new T.MeshPhongMaterial({specular:0x393030,shininess:35,transparent:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,depthWrite:false})
    material.onBeforeCompile=s=>{
      s.uniforms.poolTime=this.clock
      s.vertexShader='attribute vec4 stain; varying vec4 vStain;\n'+s.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vStain=stain;')
      s.fragmentShader=shape+s.fragmentShader.replace('#include <map_fragment>',surface)
        .replace('#include <lights_phong_fragment>',`
          #include <lights_phong_fragment>
          material.specularColor*=mix(.21,1.-dry,.92)*(.54+.46*small);
        `)
    }
    this.mesh=new T.Mesh(this.geo,material)
    this.mesh.name='Blood pools'
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.receiveShadow=true
    this.mesh.renderOrder=1
  }
  private patch(g:Game,p:BloodPool){
    const start=this.points,seed=sin(p.x*27.11+p.z*11.4+p.at)*12.7
    const c=cos(p.heading),s=sin(p.heading)
    const base=g.city.surface(p)
    const flat=(x:number,z:number)=>g.city.ground({x,z},p.y)===p.y&&g.city.surface({x,z})===base
    const simple=base!=='sand'&&flat(p.x-span,p.z-span)&&flat(p.x+span,p.z-span)&&
      flat(p.x-span,p.z+span)&&flat(p.x+span,p.z+span)
    const n=simple?1:steps
    const scale=1+.055*sin(seed)
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const dx=span*(2*i/n-1),dz=span*(2*j/n-1)
      const at={x:p.x+dx,z:p.z+dz}
      const floor=g.city.ground(at,p.y)
      const surface=g.city.surface(at)
      const sand=surface==='sand'&&floor<CURB
      const y=sand?sandMeshHeight(at.x):surface==='grass'&&floor===CURB?(at.x<-13.5?.131:CURB+.012):floor
      const tilt=sand?slope(at.x):0
      const k=this.points++
      this.position.setXYZ(k,at.x,y+.009,at.z)
      this.normal.setXYZ(k,-sin(tilt),cos(tilt),0)
      this.stain.setXYZW(k,(dx*c+dz*s)*scale,dx*s-dz*c,p.at,seed)
      this.valid[k-start]=Number(!openWater(at)&&abs(floor-p.y)<=.084)
    }
    // Split at kerbs and deck edges instead of drawing a sloping sheet
    // through empty space. No triangle can cross onto a different level.
    const tri=(a:number,b:number,c:number)=>{
      if(!this.valid[a-start]||!this.valid[b-start]||!this.valid[c-start])return
      this.index.setX(this.count++,a)
      this.index.setX(this.count++,b)
      this.index.setX(this.count++,c)
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=start+j*(n+1)+i,b=a+n+1
      tri(a,b,a+1)
      tri(b,b+1,a+1)
    }
  }
  update(g:Game,q:QualityControl){
    this.clock.value=g.time
    let used=0,changed=false
    for(const {pool} of g.falls.bodies.values()){
      if(!pool||distSq(pool,g.p)>sq(q.settings.peopleFar)||!q.visible(pool,pool.y,2,4))continue
      if(this.patches[used]!==pool)changed=true
      this.patches[used++]=pool
    }
    this.mesh.visible=used>0
    if(!changed&&this.patches.length===used)return
    this.patches.length=used
    this.points=this.count=0
    for(const p of this.patches)this.patch(g,p)
    this.geo.setDrawRange(0,this.count)
    if(!this.count)return
    for(const a of [this.position,this.normal,this.stain,this.index]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,a===this.index?this.count:this.points*a.itemSize)
      a.needsUpdate=true
    }
  }
}
