import * as T from 'three'
import {abs,distSq,hypot,min,mix,Random,sin,smooth,sq} from '../core/math'
import type {Game} from '../sim/game'
import {trackLife,trackLimit} from '../sim/trails'
import type {Medium} from '../sim/trails'
import type {QualityControl} from './quality'
import type {Plumes} from './plumes'

function treadPattern(){
  const size=128,data=new Uint8Array(size*size)
  const rng=new Random(843)
  const streak=Float32Array.from({length:size},()=>rng.range(.85,1))
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i+.5)/size,v=(j+.5)/size
    const edge=abs(2*u-1)
    const grooves=smooth(.015,.044,abs((u*4+.5)%1-.5))
    const notch=abs((v*8+u*.92)%1-.5)
    const blocks=1-.32*smooth(.35,.91,edge)*(1-smooth(.01,.11,notch))
    data[j*size+i]=255*(1-smooth(.69,1,edge))*mix(.39,1,grooves)*blocks*streak[i]*rng.range(.62,1)
  }
  const tex=new T.DataTexture(data,size,size,T.RedFormat)
  tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

/** Adjacent patches share their actual end vertices even in a sideways slide.
 * Quads carry cumulative distance so the worn tread pattern follows the path. */
export class TyreMarks {
  readonly geo=new T.InstancedBufferGeometry()
  readonly mesh:T.Mesh
  private start:T.InstancedBufferAttribute
  private end:T.InstancedBufferAttribute
  private offsets:T.InstancedBufferAttribute
  private paint:T.InstancedBufferAttribute
  constructor(){
    const quad=new T.PlaneGeometry(1,1)
    this.geo.setIndex(quad.index)
    this.geo.setAttribute('position',quad.attributes.position)
    const put=(name:string,components=4)=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(trackLimit*components),components).setUsage(T.DynamicDrawUsage)
      this.geo.setAttribute(name,a)
      return a
    }
    this.start=put('startPatch')
    this.end=put('endPatch')
    this.offsets=put('halfWidth')
    this.paint=put('ink',2)
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      uniforms:{tread:{value:treadPattern()}},
      vertexShader:`
        attribute vec4 startPatch;
        attribute vec4 endPatch;
        attribute vec4 halfWidth;
        attribute vec2 ink;
        varying vec3 sampleAt;
        void main(){
          float v=position.y+.5;
          vec4 p=mix(startPatch,endPatch,v);
          p.xz+=mix(halfWidth.xy,halfWidth.zw,v)*position.x*2.;
          gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz,1.);
          sampleAt=vec3(position.x+.5,(ink.x+v*ink.y)*2.37,p.w);
        }`,
      fragmentShader:`
        varying vec3 sampleAt;
        uniform sampler2D tread;
        void main(){
          float alpha=texture2D(tread,sampleAt.xy).r*sampleAt.z;
          gl_FragColor=vec4(.006,.005,.008,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    mat.forceSinglePass=true
    this.mesh=new T.Mesh(this.geo,mat)
    this.mesh.frustumCulled=false
    this.mesh.name='Tyre rubber'
    this.mesh.visible=false
    this.mesh.renderOrder=1
  }
  update(g:Game,q:QualityControl){
    const {wear,strips}=g.trails
    const radius=q.cheap?39:91
    const darkness=.78*(1-.84*g.wet)
    let n=0
    for(let i=0;i<strips.length;i++){
      const s=strips.get(i)
      const d2=distSq(s,g.p)
      if(d2>sq(radius)||!q.visible(s,s.y,2.5))continue
      const age=wear-s.ageAt
      const amount=darkness*(1-smooth(trackLife*.55,trackLife,age))*(1-smooth(sq(radius*.66),sq(radius),d2))
      if(amount<.009)continue
      this.start.setXYZW(n,s.ax,s.y+.012,s.az,amount*s.start)
      this.end.setXYZW(n,s.x,s.y+.012,s.z,amount*s.end)
      this.offsets.setXYZW(n,s.leftX,s.leftZ,s.rightX,s.rightZ)
      this.paint.setXY(n,s.textureAt,s.length)
      n++
    }
    this.mesh.visible=n>0
    this.geo.instanceCount=n
    if(n)for(const a of [this.start,this.end,this.offsets,this.paint]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,n*a.itemSize)
      a.needsUpdate=true
    }
  }
}

// lifetime, starting width, expansion, upwards velocity, opacity, linear RGB
const media:Record<Medium,readonly number[]>={
  rubber:[1.52,.46,2.16,.91,.29,.63,.65,.68],
  grass:[.83,.24,1.09,.82,.26,.38,.29,.14],
  sand:[1.38,.61,2.86,1.39,.54,1.07,.831,.556],
  mist:[.72,.43,1.89,1.13,.21,.68,.79,.82],
  surf:[.82,.43,2.21,2.29,.48,.72,.95,.96]
}
export function wheelSpray(g:Game,q:QualityControl,night:number,plumes:Plumes){
  const {clouds}=g.trails
  const light=mix(1,.136,night)*(1-g.rain*.28)
  const reach=q.cheap?23:59
  for(let i=clouds.length-1;i>=0;i--){
    const e=clouds.get(i)
    if(q.cheap&&(e.seed&1)&&distSq(e,g.p)>sq(11))continue
    const t=g.time-e.at
    const [life,base,expansion,rise,opacity,r,gc,b]=media[e.medium]
    if(t<0||t>=life||distSq(e,g.p)>sq(reach)||!q.visible(e,e.y+.65,5))continue
    const elapsed=t/life
    const drift=(1-Math.exp(-3.8*t))/3.8
    const noise=sin(e.seed*4.977)
    const velocity=hypot(e.vx,e.vz)
    const spread=min(1.12,velocity*(e.medium==='mist'?.077:.132))
    const width=(base+spread+expansion*elapsed)*(.84+.23*e.power+.15*noise)
    const a=e.seed*.389+elapsed*(.5+.63*noise)
    const alpha=opacity*e.power*(1-smooth(.03,.98,elapsed))*(q.cheap?1.23:1)
    const x=e.x+e.vx*drift+t*(.5+noise*.52)
    const y=e.y+t*rise*(.98+.3*noise)
    const z=e.z+e.vz*drift+sin(e.seed*.557)*t*.68
    plumes.add(x,y,z,width,a,r*light,gc*light,b*light,alpha,e.y-.081)
  }
}
