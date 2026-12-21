import * as T from 'three'
import {cos,distSq,floor,mix,Random,sin,smooth,sq,TAU} from '../core/math'
import type {Game} from '../sim/game'
import type {QualityControl} from './quality'

const capacity=208
const layer=new T.PlaneGeometry(2,2)
const vertexShader=`
  attribute vec4 centerWidth;
  attribute vec4 motion;
  varying vec2 disc;
  varying float opacity;
  void main(){
    disc=position.xy;
    vec4 eye=viewMatrix*vec4(centerWidth.xyz,1.);
    vec2 velocity=(mat3(viewMatrix)*motion.xyz).xy;
    float speed=length(velocity);
    vec2 up=speed>.0001?velocity/speed:vec2(0.,1.);
    vec2 right=vec2(up.y,-up.x);
    eye.xy+=(right*disc.x+up*disc.y*(1.+min(2.3,speed*.52)))*centerWidth.w;
    opacity=motion.w;
    gl_Position=projectionMatrix*eye;
  }
`
const fragmentShader=`
  varying vec2 disc;
  varying float opacity;
  uniform float light;
  void main(){
    float r=dot(disc,disc);
    float specular=1.-smoothstep(.002,.26,dot(disc-vec2(.22,.31),disc-vec2(.22,.31)));
    float a=(1.-smoothstep(.28,1.,r))*opacity;
    gl_FragColor=vec4(vec3(.63,.904,.99)*light*(.86+specular*.98),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** One camera-facing quad per drop. Gravity shapes each arc and its projected
 * velocity gives the streak a direction even with a moving follow camera. */
export class WaterSpray {
  private position=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  private velocity=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  private light={value:1}
  readonly geo=new T.InstancedBufferGeometry()
  readonly mesh=new T.Mesh(this.geo,new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{light:this.light},transparent:true,depthWrite:false
  }))
  constructor(){
    this.geo.setIndex(layer.index)
    this.geo.setAttribute('position',layer.attributes.position)
    this.geo.setAttribute('centerWidth',this.position)
    this.geo.setAttribute('motion',this.velocity)
    this.geo.instanceCount=0
    this.mesh.name='Sea spray'
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    this.mesh.renderOrder=8
  }
  update(g:Game,q:QualityControl,night:number){
    this.light.value=mix(1.31,.25,night)*(1-.52*g.rain)
    let n=0
    for(const event of g.wake.pulses){
      const t=g.time-event.at,p=event.spray
      if(!p||t<0||t>.92||distSq(event,g.p)>sq(37)||!q.visible(event,event.y,3))continue
      const rng=new Random(event.seed)
      const count=floor((9+69*p)*(q.cheap?.51:1))
      for(let i=0;i<count&&n<capacity;i++){
        const age=t-rng.range(-.014,.071)
        const a=rng.next()*TAU
        const spread=rng.range(.36,1.87)*p
        const vy=rng.range(.63,3.5)*p
        const radius=rng.range(.005,.025)*(.55+p*.45)*(q.cheap?1.21:1)
        const bright=rng.range(.39,.84)
        if(age<0||age>vy/4.9)continue
        const length=.062*p+spread*age
        const x=event.x+cos(a)*length,z=event.z+sin(a)*length
        const y=event.y+.014+event.vy*t+age*(vy-4.9*age)
        const alpha=bright*(1-smooth(.69,1,age*4.9/vy))
        this.position.setXYZW(n,x,y,z,radius)
        this.velocity.setXYZW(n,cos(a)*spread,vy+event.vy-age*9.8,sin(a)*spread,alpha)
        n++
      }
    }
    // The outside rail throws a wider fan in a carve. Each drop starts
    // from an old tail position and follows a ballistic arc after release.
    for(let k=g.surf.wash.length-1;k>=0&&n<capacity;k--){
      const sample=g.surf.wash[k],t=g.time-sample.at
      if(t>.79)break
      const strength=smooth(1,18,sample.speed)
      if(strength<.04)continue
      const rng=new Random(Math.floor(sample.at*94361))
      const count=floor((4+13*strength)*(q.cheap?.67:1))
      for(let i=0;i<count&&n<capacity;i++){
        const side=i%2?1:-1
        const rail=1-side*sample.turn*.45
        const age=t+rng.range(0,.048)
        const vertical=(.39+rng.range(.55,2.75)*strength)*rail
        if(age>vertical/4.9)continue
        const wide=side*(.104+age*rail*rng.range(1.31,3.81))
        const aft=age*rng.range(1,3.6),dx=cos(sample.h),dz=sin(sample.h)
        const y=sample.y+age*(vertical-4.9*age)
        const x=sample.x+dx*wide-dz*aft,z=sample.z+dz*wide+dx*aft
        this.position.setXYZW(n,x,y,z,rng.range(.008,.031)*rail)
        this.velocity.setXYZW(n,dx*side*rail-dz,vertical-age*9.8,dz*side*rail+dx,
          .76*strength*(1-smooth(.68,1,age*4.9/vertical)))
        n++
      }
    }
    this.geo.instanceCount=n
    this.mesh.visible=n>0
    if(n>0)this.position.needsUpdate=this.velocity.needsUpdate=true
  }
}
