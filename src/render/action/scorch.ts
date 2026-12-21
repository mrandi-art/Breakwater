import * as T from 'three'
import {abs,distSq,smooth,sq} from '../../core/math'
import type {Game} from '../../sim/game'
import type {Burst,Fire} from '../../sim/action/street-effects'

const visible=6,capacity=24
interface Stain {x:number;y:number;z:number;at:number;size:number;rain:number;start:number}

// Project soot onto the material already under the impact. Coordinates stay
// fixed when a car moves or despawns. A mark adds no burn time or collision.
export class Scorches{
  readonly count={value:0}
  readonly spots={value:Array.from({length:visible},()=>new T.Vector4())}
  readonly density={value:new Float32Array(visible)}
  private marks=new Map<Fire|Burst,Stain>()
  private last=-1
  private nearby:Stain[]=[]
  private add(e:Fire|Burst,y:number,scale:number,start:number){
    if(this.marks.has(e)||abs(e.y-y)>2.6)return
    if(this.marks.size===capacity)this.marks.delete(this.marks.keys().next().value!)
    this.marks.set(e,{x:e.x,y,z:e.z,at:e.at,size:e.size*scale,rain:0,start})
  }
  update(g:Game,cheap:boolean){
    if(g.time<this.last)this.marks.clear()
    const rain=this.last>=0?Math.max(0,g.time-this.last)*g.rain:0
    this.last=g.time
    this.count.value=0
    if(!this.marks.size&&!g.effects.bursts.length&&!g.effects.fires.length)return
    const near=this.nearby
    near.length=0
    for(const [effect,mark] of this.marks){
      mark.rain+=rain
      if(g.time-mark.at+mark.rain>30)this.marks.delete(effect)
    }
    for(const burst of g.effects.bursts)this.add(burst,burst.floor,.537,.29)
    for(const f of g.effects.fires)if(!f.car)this.add(f,f.y-.045,1.01,1.92)
    for(const m of this.marks.values())if(distSq(m,g.p)<sq(cheap?26:61))near.push(m)
    const budget=cheap?3:visible
    if(near.length>budget)near.sort((a,b)=>distSq(a,g.p)-distSq(b,g.p))
    for(const m of near){
      const t=g.time-m.at
      const strength=smooth(0,m.start,t)*(1-smooth(9,30,t+m.rain))
      if(strength<=.001)continue
      const i=this.count.value++
      this.spots.value[i].set(m.x,m.y,m.z,m.size*(.62+.38*smooth(0,m.start,t)))
      this.density.value[i]=strength
      if(this.count.value===budget)break
    }
  }
}

export const scorchUniforms=`
  uniform int scorchCount;
  uniform vec4 scorchAt[${visible}];
  uniform float charDensity[${visible}];
`

// Work in world space so paint, pavement, a kerb and the road beneath meet
// at the same edge. Ignore other storeys and preserve wet specular highlights.
export const scorchedSurface=`
  if(scorchCount>0){
    float charred=0.;
    for(int i=0;i<${visible};i++){
      if(i>=scorchCount)break;
      vec3 delta=vGround-scorchAt[i].xyz;
      vec2 p=delta.xz/scorchAt[i].w;
      float r2=dot(p,p);
      if(r2>=1.||abs(delta.y)>.38)continue;
      float r=sqrt(r2);
      float a=atan(p.y,p.x+.00001);
      float fans=sin(11.*a+.96*sin(7.*a))*.044+sin(31.*a+2.6*r)*.027;
      float grit=textureLod(macroRoad,vGround.xz*.127,1.2).r;
      float ash=clamp((grit-.134)*1.46,-.24,.21);
      float edge=r*(1.+fans*2.2)+ash;
      float damage=(1.-smoothstep(.36,.94,edge))*(1.-smoothstep(.82,1.,r));
      charred=max(charred,charDensity[i]*damage*(.927-.37*ash));
    }
    diffuseColor.rgb*=mix(vec3(1.),vec3(.106,.071,.058),charred);
  }
`
