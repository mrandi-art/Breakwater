import * as T from 'three'
import {cabinHeight,cloudGates,ringRadius,sweetSpot} from '../world/cloudbreak'
import {distSq,sq} from '../core/math'
import type {Game} from '../sim/game'

/** Each timing hoop is a world-space plane. The inner and outer radii are
 * shared with the flight judge, including when approaching from behind.
 * Analytic edges stay legible on the low-resolution renderer. */
const vertex=`
  varying vec2 vOffset;
  void main(){
    vOffset=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragment=`
  uniform float clock;
  uniform float fade;
  uniform float state;
  uniform float last;
  uniform float clean;
  varying vec2 vOffset;
  float edge(float x,float width,float aa){
    return 1.-smoothstep(width-aa,width+aa,abs(x));
  }
  void main(){
    const float r=${ringRadius.toFixed(3)};
    const float goal=${sweetSpot.toFixed(3)};
    float d=length(vOffset);
    float a=atan(vOffset.y,vOffset.x)/6.2831853;
    float aa=clamp(fwidth(d)*.87,.035,.64);
    float passed=1.-step(-.5,state);
    float next=step(.5,state);
    float now=1.-next-passed;
    float w=d-r-passed*(1.-fade)*3.1;
    if(w>2.6)discard;
    vec3 dark=vec3(.008,.043,.063);
    vec3 sun=mix(vec3(1.,.515,.046),vec3(1.,.182,.04),last);
    vec3 gold=mix(vec3(1.,.872,.328),vec3(1.,.72,.333),last);
    vec3 colour=mix(sun,vec3(.16,.876,1.),next);
    colour=mix(colour,mix(gold,vec3(.047,1.,.661),clean),passed);
    float tick=abs(fract(a*24.+.5)-.5);
    float quarter=abs(fract(a*4.+.5)-.5);
    float big=1.-smoothstep(.051,.063,quarter);
    float dash=1.-smoothstep(.082,.133,tick);
    float cut=1.-smoothstep(.423,.482,tick);
    float bright=.68+.32*cos(a*25.13274-clock*3.);
    float trim=edge(w,.63+.27*big,aa);
    float strip=edge(w,.39+.26*big,aa*.83);
    float bulbs=edge(w-.78,.411,aa)*dash;
    vec3 body=mix(dark,colour*(.92+.23*bright),strip);
    body=mix(body,vec3(1.,1.,.87),bulbs);
    float alpha=max(trim*mix(.84,1.,cut),bulbs);
    float halo=exp(-abs(w)*1.485)*.6;
    if(halo>alpha)body=colour;
    alpha=max(alpha,halo);
    // Four arrows point to the scoring area. A broken line around the
    // middle distinguishes the precision bonus from a regular crossing.
    if(now>.5){
      float axis=max(abs(vOffset.x),abs(vOffset.y));
      float side=min(abs(vOffset.x),abs(vOffset.y));
      float chevron=edge(axis-(r-2.95)+.29*bright-side*.78,.282,aa);
      chevron*=1.-smoothstep(1.46,1.78,side);
      float arcs=edge(d-goal,.121,aa)*smoothstep(.26,.49,abs(fract(a*12.+clock*.064)-.5));
      float dot=edge(d,.252,aa);
      float detail=max(chevron,max(dot,arcs*.85));
      if(detail>alpha)body=mix(gold,vec3(1.),dot);
      alpha=max(alpha,detail);
      float fill=(1.-smoothstep(0.,goal,d))*.06;
      if(fill>alpha){alpha=fill;body=gold;}
      if(last>.5){
        float checkers=mod(floor(a*112.)+step(.0,w),2.);
        body=mix(body,mix(dark,vec3(1.),checkers),strip*.88);
      }
    }
    if(alpha<.009)discard;
    gl_FragColor=vec4(body,alpha*fade);
    #include <colorspace_fragment>
  }`

export class CloudCourse {
  readonly root=new T.Group()
  private hoops:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>[]=[]
  private create(){
    const width=2*(ringRadius+6)
    const mesh=new T.PlaneGeometry(width,width)
    for(let i=0;i<4;i++){
      const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
        uniforms:{clock:{value:0},fade:{value:1},state:{value:0},last:{value:0},clean:{value:0}},
        side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false})
      m.forceSinglePass=true
      const ring=new T.Mesh(mesh,m)
      ring.renderOrder=4-i
      ring.name='Cloudbreak timing ring'
      this.root.add(ring)
      this.hoops.push(ring)
    }
  }
  update(g:Game,outdoors:boolean){
    const r=g.jobs.cloud
    this.root.visible=outdoors&&r.active
    if(!this.root.visible)return
    if(!this.hoops.length)this.create()
    for(let k=0;k<this.hoops.length;k++){
      const hoop=this.hoops[k],offset=k-1,gate=cloudGates[r.next+offset]
      hoop.visible=!!gate&&(k!==0||r.flash>.055)&&distSq(g.flight,gate)<sq(720)
      if(!hoop.visible)continue
      hoop.position.set(gate.x,gate.y+cabinHeight,gate.z)
      hoop.rotation.y=-gate.h
      const u=hoop.material.uniforms
      u.clock.value=g.time;u.last.value=Number(gate.last)
      u.clean.value=Number(r.lastClean)
      u.state.value=offset
      u.fade.value=offset<0?r.flash:offset===0?1:offset===1?.542:.256
    }
  }
}
