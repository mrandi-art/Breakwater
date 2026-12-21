import * as T from 'three'
import {clamp,cos,distSq,floor,mix,Random,sin,smooth,sq,TAU} from '../../core/math'
import type {Game} from '../../sim/game'
import type {Burst,Fire,Flight} from '../../sim/action/street-effects'
import type {Plumes} from '../plumes'
import type {QualityControl} from '../quality'
import {barrelTip} from '../../sim/action/tank-fire'
import {flicker,prop} from './equipment'
import {Combustion} from './combustion'
import {fireEnvelope} from './fire-light'
import {onshore} from '../atmosphere'

const BALL=1,EMBER=2,POOL=3,RING=4
const capacity=1024
/** A small second draw for cinders, projectile glow and the gameplay
 * warning rings. Streaks are aligned with world velocity in both views. */
class FireBatch {
  readonly geo=new T.InstancedBufferGeometry()
  private param=(name:string)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute(name,a)
    return a
  }
  private center=this.param('center')
  private style=this.param('style')
  private streak=this.param('streak')
  private count=0
  readonly mesh:T.Mesh
  constructor(){
    const plane=new T.PlaneGeometry(1,1)
    this.geo.setIndex(plane.index)
    this.geo.setAttribute('position',plane.attributes.position)
    this.mesh=new T.Mesh(this.geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec4 center;
        attribute vec4 style;
        attribute vec4 streak;
        varying vec2 vPoint;
        varying vec3 vStyle;
        void main(){
          vStyle=style.yzw;
          vPoint=position.xy*2.;
          vec2 offset=position.xy*vec2(center.w,style.x);
          vec4 p=viewMatrix*vec4(center.xyz,1.);
          if(style.y>1.5&&style.y<2.5){
            vec2 velocity=(viewMatrix*vec4(streak.xyz,0.)).xy;
            float len=length(velocity);
            vec2 axis=len>.0001?velocity/len:vec2(0.,1.);
            vec2 lateral=vec2(axis.y,-axis.x);
            p.xy+=lateral*offset.x+axis*(offset.y+position.y*len*streak.w);
          }else if(style.y<2.5)p.xy+=offset;
          else p+=viewMatrix*vec4(offset.x,0.,-offset.y,0.);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 vPoint;
        varying vec3 vStyle;
        void main(){
          float kind=vStyle.x, a=vStyle.z;
          vec2 p=vPoint;
          float r=length(p);
          vec3 rgb=vec3(1.,.22,.019);
          if(kind>3.5){
            a*=1.-smoothstep(.0,.12,abs(r-.84));
            rgb=vec3(1.,.63,.22);
          }else if(kind>2.5){
            a*=1.-smoothstep(.04,1.,r);
            rgb=vec3(1.,.13,.002);
          }else if(kind>1.5){
            float streak=1.-smoothstep(.04,.54,abs(p.x));
            float core=(1.-smoothstep(.02,.93,r))*streak;
            a*=(core+.18*(1.-smoothstep(.1,1.,r)))*smoothstep(-1.,.54,p.y);
            rgb=mix(vec3(1.23,.087,.002),vec3(8.1,2.01,.164),core);
          }else{
            float hot=1.-smoothstep(.07,.44,r);
            rgb=mix(vec3(1.54,.14,.005),vec3(7.24,2.45,.4),hot);
            a*=.59*hot+.41*(1.-smoothstep(.08,1.,r));
          }
          gl_FragColor=vec4(rgb,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }))
    this.mesh.frustumCulled=false
    this.mesh.name='Fire and embers'
    this.mesh.renderOrder=7
  }
  start(){this.count=0}
  add(kind:number,x:number,y:number,z:number,w:number,h:number,t:number,alpha:number,vx=0,vy=0,vz=0,shutter=0){
    if(this.count>=capacity||alpha<.008||w<.004)return
    this.center.setXYZW(this.count,x,y,z,w)
    this.streak.setXYZW(this.count,vx,vy,vz,shutter)
    this.style.setXYZW(this.count++,h,kind,t,alpha)
  }
  finish(){
    this.geo.instanceCount=this.count
    this.mesh.visible=this.count>0
    if(!this.count)return
    for(const a of [this.center,this.style,this.streak]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,this.count*4)
      a.needsUpdate=true
    }
  }
}

export class FireView {
  readonly root=new T.Group()
  private particles=new FireBatch()
  readonly gas=new Combustion()
  private rockets:T.Mesh[]=[]
  private bottles:T.Mesh[]=[]
  private shells:T.Mesh[]=[]
  constructor(private smoke:Plumes){
    this.root.add(this.particles.mesh,this.gas.mesh)
  }
  private flight(f:Flight,n:number){
    const bottle=f.type==='molotov',tank=f.type==='tank',pool=bottle?this.bottles:tank?this.shells:this.rockets
    if(!pool[n]){
      pool[n]=prop(bottle?'molotov':tank?'shell':'rocket')
      this.root.add(pool[n])
    }
    const m=pool[n]
    m.visible=true
    m.position.set(f.x,f.y,f.z)
    m.rotation.set(bottle?-f.age*8:f.pitch,-f.heading,0,'YXZ')
    if(bottle)flicker(m,f.age)
    if(f.type==='tank')this.particles.add(BALL,f.x,f.y,f.z,.51,.51,f.age,.95)
    const len=bottle?7:15
    for(let i=0;i<len;i++){
      const t=f.age/f.span-i*(bottle?.015:.009)
      if(t<0)break
      const x=mix(f.origin.x,f.end.x,t),y=mix(f.origin.y,f.end.y,t)+f.arc*4*t*(1-t),z=mix(f.origin.z,f.end.z,t)
      const k=i/len
      this.smoke.add(x,y+.16*k,z,(.13+k*.52)*(bottle?.48:1),i*.8,.41,.405,.36,.49*(1-k))
      if(i<3)this.particles.add(BALL,x,y,z,.195,.193,f.age*2+i,.92-i*.23)
    }
  }
  private blast(e:Burst,t:number,cheap:boolean,night:number){
    if(t>2.53)return
    const rng=new Random(floor(e.at*1473)+17),fx=this.particles
    const rise=1-Math.exp(-5.1*t)
    // An uneven pressure front lifts road dust. The unbroken bright rings
    // are reserved for the tank's advance warning.
    for(let i=0;i<22;i++){
      const a=i*2.4+rng.range(-.28,.28),speed=rng.range(.61,1.36)
      const d=rise*e.size*speed*(1+.18*t)
      const opacity=(1-smooth(.05,.97,t))*rise*rng.range(.14,.41)
      const light=(1-night*.78)*rng.range(.16,.34)
      if(e.y-e.floor<2.9&&(!cheap||i<12)){
        this.smoke.add(e.x+cos(a)*d,e.floor+.08+t*speed*.56,e.z+sin(a)*d,
          .61+rise*speed*1.82,a+speed*t,light,light*.817,light*.68,opacity,e.floor)
      }
    }
    for(let i=0;i<16;i++){
      const a=rng.next()*TAU,s=rng.range(.15,.42),speed=rng.range(.97,2.37)
      const d=e.size*rise*s
      const r=rng.range(1.52,3.16)*(.63+.67*rise+t*.39)
      const light=(1-night*.78)*rng.range(.029,.099)
      const intensity=smooth(.14,.61,t)*(1-smooth(.67,2.53,t))
      if(cheap&&i>8)continue
      this.smoke.add(e.x+cos(a)*d+t*.62,e.y+rise*speed+t*.83,e.z+sin(a)*d,r,
        a+.57*t,light,light*.956,light*.94,intensity*.75,e.floor)
    }
    if(t>=1.66)return
    for(let i=0;i<(cheap?37:87);i++){
      const a=rng.next()*TAU,h=rng.range(1.2,13.7),speed=rng.range(3.3,21.3)
      const drag=1+1.24*t,d=speed*t/drag
      const y=e.y+h*t-7.3*t*t,v=speed/(drag*drag)
      const w=rng.range(.027,.093),fade=1-smooth(.14,rng.range(.46,1.66),t)
      if(y>e.floor+.025)fx.add(EMBER,e.x+cos(a)*d,y,e.z+sin(a)*d,w,w*1.27,t,fade,
        cos(a)*v,h-14.6*t,sin(a)*v,.042)
    }
  }
  private fire(e:Fire,t:number,cheap:boolean,rain:number,night:number){
    const fx=this.particles
    const intensity=fireEnvelope(e,t)
    // Detached smoke rises above the turbulent core and drifts inland.
    // Fade both ends of each parcel's lifetime before wrapping the path.
    const count=cheap?6:13
    for(let i=0;i<count;i++){
      const u=t*.32+i/count,phase=u-floor(u)
      if(phase>t*.32)continue
      const a=i*2.4+floor(u)*.59
      const drift=phase*phase*(4.64+3.3*rain)
      const drag=phase*phase*1.27
      const x=e.x+onshore.x*drift+cos(a+phase)*(.53+phase)-drag*(e.car?.vx??0)
      const z=e.z+onshore.y*drift+sin(a+phase)*(.53+phase)-drag*(e.car?.vz??0)
      const y=e.y+1.18+phase*10.31
      const k=intensity*smooth(.04,.36,phase)*(1-smooth(.48,1,phase))
      const shade=(.029+.157*phase*phase)*(1-.89*night)
      this.smoke.add(x,y,z,1.93+phase*4.7,a-phase*1.3,shade,shade*.984,shade*1.042,
        k*(cheap?.59:.38)*(e.car?1:.34))
    }
    for(let i=0;i<(cheap?15:39);i++){
      const life=1.26+.47*sin(i*8.13)
      const time=t/life+i*.61803,age=time-floor(time)
      if(age*life>t)continue
      const a=i*2.4+e.at+floor(time)*1.37,turn=a+age*2.78
      const radius=e.size*(.46+.21*cos(a*3.11))
      const wind=age*age*(1.06+rain*1.49),w=.025+.016*(1+sin(a*16.48))
      const x=e.x+sin(a)*radius+.23*cos(turn)+wind*onshore.x-age*age*.34*(e.car?.vx??0)
      const y=e.y+.39+age*(1.92+1.84*life)
      const z=e.z+cos(a)*radius+.23*sin(turn)+wind*onshore.y-age*age*.34*(e.car?.vz??0)
      const fade=smooth(.0,.19,age)*(1-smooth(.47,.98,age))
      fx.add(EMBER,x,y,z,w,w*1.71,t,fade*intensity,wind*2-.62*sin(turn),2.96,.62*cos(turn),.023)
    }
  }
  private tanks(g:Game){
    const {poses,warning}=g.law.tanks
    const shot=g.effects.flights.find(f=>f.type==='tank')
    const p=warning?.point??shot?.end
    if(p){
      const t=warning?clamp((g.time-warning.at)/warning.span):1
      const y=p.y+.003
      this.particles.add(POOL,p.x,y,p.z,9.4,9.4,g.time,.18+.17*t)
      this.particles.add(RING,p.x,y,p.z,10.4,10.4,g.time,.65+.28*sin(g.time*19))
      const w=10.1-7.2*t
      this.particles.add(RING,p.x,y,p.z,w,w,g.time,.93)
    }
    for(const u of g.law.units){
      const c=u.car,pose=poses.get(c)
      if(!pose||g.time-pose.flash>.77)continue
      const age=g.time-pose.flash,tip=barrelTip(c,pose)
      const w=1.78+.52*sin(age*28)
      this.particles.add(BALL,tip.x,tip.y,tip.z,w,w,age*2,1-smooth(.065,.25,age))
      for(let i=0;i<5;i++){
        const dx=sin(pose.heading+i)*age*1.91,dz=cos(pose.heading+i)*age*1.91
        this.smoke.add(tip.x+dx,tip.y+age*(.83+i*.41),tip.z+dz,1.1+age*2.13,i+age,
          .19,.175,.159,.41*(1-smooth(.065,.74,age)))
      }
    }
  }
  update(g:Game,q:QualityControl,night:number){
    this.gas.update(g,q,night)
    const fx=this.particles
    fx.start()
    if(g.heat===5)this.tanks(g)
    let b=0,r=0,s=0
    for(const f of g.effects.flights)this.flight(f,f.type==='molotov'?b++:f.type==='tank'?s++:r++)
    for(let i=s;i<this.shells.length;i++)this.shells[i].visible=false
    for(let i=b;i<this.bottles.length;i++)this.bottles[i].visible=false
    for(let i=r;i<this.rockets.length;i++)this.rockets[i].visible=false
    for(const e of g.effects.bursts){
      if(distSq(e,g.p)<sq(100)&&q.visible(e,e.y+1,9))this.blast(e,g.time-e.at,q.cheap,night)
    }
    for(const f of g.effects.fires){
      if(distSq(f,g.p)<sq(86)&&q.visible(f,f.y+4,9))this.fire(f,g.time-f.at,q.cheap,g.rain,night)
    }
    fx.finish()
    this.root.visible=!!(b||r||s||fx.mesh.visible||this.gas.mesh.visible)
  }
}
