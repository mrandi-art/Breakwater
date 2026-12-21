import * as T from 'three'
import {clamp,cos,floor,mix,Random,sin,smooth,sq,sqrt} from '../core/math'

// Pre-bake noise into one channel. Wind and rotation are handled by the
// emitter so each plume needs just one sample per pixel.
function cloud(){
  const size=128
  const data=new Uint8Array(size*size)
  const rng=new Random(21891)
  const values=Float32Array.from({length:size*size},()=>rng.next())
  const at=(x:number,y:number)=>values[(y&(size-1))*size+(x&(size-1))]
  const noise=(x:number,y:number)=>{
    const s=floor(x),t=floor(y)
    const u=smooth(0,1,x-s),v=smooth(0,1,y-t)
    return mix(mix(at(s,t),at(s+1,t),u),mix(at(s,t+1),at(s+1,t+1),u),v)
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size
    const k=noise(u*5,v*5)*.44+noise(u*11,v*11)*.29+noise(u*21,v*21)*.17+noise(u*46,v*46)*.1
    const r=2*sqrt(sq(u-.5)+sq(v-.5))
    data[y*size+x]=255*clamp((.33+k)*1.26)*(1-smooth(.05,.93,r+.53*(.46-k)))*(1-smooth(.84,1,r))
  }
  const map=new T.DataTexture(data,size,size,T.RedFormat)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

/** A fixed pool of translucent billboards for nearby vapour, smoke and spray.
 * Call start once, populate from active emitters, finish before the main draw. */
export class Plumes {
  readonly geo=new T.InstancedBufferGeometry()
  readonly mesh:T.Mesh
  private center:T.InstancedBufferAttribute
  private tint:T.InstancedBufferAttribute
  private angle:T.InstancedBufferAttribute
  private size=0
  constructor(readonly capacity=256){
    const base=new T.PlaneGeometry(1,1)
    this.geo.setIndex(base.index)
    this.geo.setAttribute('position',base.attributes.position)
    const buffer=(key:string,n:number)=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n).setUsage(T.DynamicDrawUsage)
      this.geo.setAttribute(key,a)
      return a
    }
    this.center=buffer('centerSize',4)
    this.tint=buffer('tint',4)
    this.angle=buffer('turn',3)
    this.mesh=new T.Mesh(this.geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{smoke:{value:cloud()}},
      vertexShader:`
        attribute vec4 centerSize;
        attribute vec4 tint;
        attribute vec3 turn;
        varying vec2 vUv;
        varying vec4 vTint;
        varying float vFloor;
        void main(){
          vUv=position.xy+.5;
          vTint=tint;
          vec4 center=viewMatrix*vec4(centerSize.xyz,1.);
          vec2 offset=mat2(turn.x,turn.y,-turn.y,turn.x)*position.xy*centerSize.w;
          center.xy+=offset;
          float y=centerSize.y+dot(viewMatrix[1].xy,offset);
          vFloor=(y-turn.z)/min(.28,centerSize.w*.27);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        uniform sampler2D smoke;
        varying vec2 vUv;
        varying vec4 vTint;
        varying float vFloor;
        void main(){
          gl_FragColor=vec4(vTint.rgb,texture2D(smoke,vUv).r*vTint.a*smoothstep(0.,1.,vFloor));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    this.mesh.frustumCulled=false
    this.mesh.name='Vapour'
    this.mesh.renderOrder=5
    this.mesh.visible=false
  }
  start(){this.size=0}
  add(x:number,y:number,z:number,w:number,angle:number,r:number,g:number,b:number,opacity:number,ground=-50){
    if(this.size>=this.capacity||opacity<.004||w<.02)return
    const n=this.size++
    this.center.setXYZW(n,x,y,z,w)
    this.tint.setXYZW(n,r,g,b,opacity)
    this.angle.setXYZ(n,cos(angle),sin(angle),ground)
  }
  finish(){
    this.geo.instanceCount=this.size
    this.mesh.visible=this.size!==0
    if(this.size)for(const a of [this.center,this.tint,this.angle]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,this.size*a.itemSize)
      a.needsUpdate=true
    }
  }
}
