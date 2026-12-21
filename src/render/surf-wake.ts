import * as T from 'three'
import {abs,clamp,cos,max,min,mix,sin,smooth} from '../core/math'
import type {Game} from '../sim/game'
import {wakeDuration} from '../sim/surf'
import {waterHeight} from '../world/tides'

const columns=11,capacity=52
const vertexShader=`
  attribute vec3 trail;
  varying vec3 strip;
  void main(){
    strip=trail;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const fragmentShader=`
  varying vec3 strip;
  uniform float light;
  float hash(vec2 p){
    vec3 x=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    x+=dot(x,x.yzx+33.33);
    return fract((x.x+x.y)*x.z);
  }
  float fizz(vec2 p){
    vec2 i=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
               mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),u.x),u.y);
  }
  void main(){
    float ripples=fizz(strip.xy*vec2(4.2,1.48));
    float grit=fizz(strip.xy*vec2(26.,11.5)+vec2(0.,ripples*4.5));
    float radius=abs(strip.x+.37*(ripples-.5)+.132*(grit-.5));
    float edge=1.-smoothstep(.027,.239,abs(radius-.715));
    float jet=1.-smoothstep(.02,.47,radius);
    float body=.19+.5*edge+.33*jet;
    float froth=smoothstep(.328,.701,.7*grit+.30*ripples);
    float a=(1.-smoothstep(.68,1.,abs(strip.x)))*body*(.145+1.16*froth)*strip.z;
    gl_FragColor=vec4(mix(vec3(.16,.71,.78),vec3(.91,1.,.99),.27+.73*froth)*light,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** Anchor each wake sample in world space. Spread its shoulders over time
 * and follow the same moving surface as the fins. A hop leaves a real gap. */
export class SurfWake {
  private tint={value:1}
  readonly geo=new T.BufferGeometry()
  private positions=new T.BufferAttribute(new Float32Array(capacity*columns*3),3).setUsage(T.DynamicDrawUsage)
  private trail=new T.BufferAttribute(new Float32Array(capacity*columns*3),3).setUsage(T.DynamicDrawUsage)
  private index=new T.BufferAttribute(new Uint16Array(capacity*(columns-1)*6),1).setUsage(T.DynamicDrawUsage)
  readonly mesh=new T.Mesh(this.geo,new T.ShaderMaterial({
    vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{light:this.tint}
  }))
  constructor(){
    this.geo.setAttribute('position',this.positions)
    this.geo.setAttribute('trail',this.trail)
    this.geo.setIndex(this.index)
    this.mesh.material.forceSinglePass=true
    this.mesh.visible=this.mesh.frustumCulled=false
    this.mesh.name='Skimmer wake'
    this.mesh.renderOrder=6
  }
  update(g:Game,night:number){
    const rows=g.surf.wash
    this.mesh.visible=rows.length>1
    if(!this.mesh.visible)return
    this.tint.value=mix(1.56,.245,night)*(1-.49*g.rain)
    let n=0
    const start=max(0,rows.length-capacity)
    for(let k=start;k<rows.length;k++){
      const row=rows[k],t=clamp((g.time-row.at)/wakeDuration)
      const force=smooth(1,19,row.speed),dx=cos(row.h),dz=sin(row.h)
      const w=.371+(1.21+force*2.72)*t**.728+.081*sin(78*row.at)
      const fade=(1-smooth(.058,1,t))*min(1,row.speed*.128)
      const connect=k>start&&row.at-rows[k-1].at<.089
      for(let j=0;j<columns;j++){
        const u=j*2/(columns-1)-1
        const outward=1-.21*row.turn*u
        const distance=u*w*outward
        const x=row.x+dx*distance,z=row.z+dz*distance
        const y=waterHeight({x,z},g.time,g.rain)+.021+.057*(1-t)*force*abs(u)
        const i=(k-start)*columns+j
        this.positions.setXYZ(i,x,y,z)
        this.trail.setXYZ(i,u,row.at*12,fade*outward)
        if(j&&connect){
          const a=i-columns
          this.index.array[n++]=a-1;this.index.array[n++]=a;this.index.array[n++]=i
          this.index.array[n++]=a-1;this.index.array[n++]=i;this.index.array[n++]=i-1
        }
      }
    }
    this.geo.setDrawRange(0,n)
    this.positions.needsUpdate=this.trail.needsUpdate=this.index.needsUpdate=true
  }
}
