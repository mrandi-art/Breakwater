import {playDeck} from './skyline-pose'
import {surfPose} from './surf-pose'
import {guests,host,lobbyY,roof,roofY} from '../world/orla'
import {stalls,yard} from '../world/pomelo'
import {pilotPose} from './pilot'
import {bikePose} from './bike-pose'
import {accessLayout} from '../sim/access'
import {entryPose} from './entry-pose'
import {cabinFrame,driverLimb,reachWheel} from './driver-pose'
import type {Hand} from './hands'
import type {JointSkin} from './joint-skin'
import {arm,leg,shirtFit,upperBody} from './wardrobe'
import {Fabric} from './fabric'
import type {Outfit} from '../sim/outfit'
import {playerHead} from './player-head'
import type {PlayerPaint} from './player-head'
import type {Runner} from '../sim/runner'
import {locomotionPose} from './locomotion'
import {CrowdFalls,fallPose} from './action/falls'
import {stencil} from './action/insignia'
import {focusPose,GunfireView} from './action/gunfire'
import * as T from 'three'
import {raceTop,raceHead} from './ivo'
import {shoulder} from '../sim/swim'
import { clamp, cos, distSq, max, min, mix, PI, Random, sin, smooth, sq, translate } from '../core/math'
import type { Vehicle } from '../sim/vehicle'
import type { Game } from '../sim/game'
import type {Passenger} from '../sim/passenger'
import { Batch, shade } from './mesh'
import type { Materials } from './materials'
import type { QualityControl } from './quality'
import type { Contacts } from './cars'

const hair=0x231a17,skin=0xa66947,shirt=0xf9f4e8
const black=0x161a1b, sole=0xe6dfd3

function attach(p:T.Object3D,b:Batch,x:number,y:number,z:number) {
  const pivot=new T.Group()
  pivot.position.set(x,y,z)
  b.finish(pivot,{name:'Character'})
  p.add(pivot)
  return pivot
}
/** Low-cost seated silhouette. The seat, footwell and bodywork hide the lower body. */
function drivingPose(m:Pick<Materials,'solid'|'detail'>){
  const b=new Batch(m.detail),out=new T.Group()
  b.loft([[-.09,.166,.141],[.17,.18,.131],[.414,.197,.127],[.511,.167,.095]],shirt,10)
  const vest=b.count
  b.tube([0,.454,0],[0,.667,0],.071,skin,8)
  for(const d of [-1,1]){
    b.sphere(d*.184,.471,0,.078,.072,.077,skin,7)
    b.tube([d*.184,.48,0],[d*.221,.363,-.263],.068,skin,7,.046)
    b.tube([d*.221,.363,-.263],[d*.163,.487,-.477],.049,skin,7,.039)
    b.sphere(d*.157,.487,-.485,.044,.047,.047,skin,6)
  }
  const torso=b.finish(out,{name:'Seated driver'})!
  const head=new Batch(m.detail)
  head.sphere(0,0,0,.093,.116,.113,skin,9)
  head.sphere(0,.005,.053,.106,.118,.088,hair,8)
  head.loft([[.012,.107,.126],[.044,.104,.123],[.121,.084,.094],[.149,.028,.046]],0x24242b,10)
  head.sphere(0,.019,.151,.096,.013,.09,0x222427,8)
  head.box(0,-.013,-.101,.155,.038,.022,0x202733)
  head.sphere(0,-.085,-.059,.062,.051,.053,hair,7)
  const turn=attach(out,head,0,.716,-.012)
  return {out,turn,vest,colours:torso.geometry.getAttribute('color')}
}
class AthleteMesh {
  root=new T.Group()
  body:T.Group
  head:T.Group
  readonly joints:JointSkin[]=[]
  limbs:{s:number;arm:T.Group;fore:T.Group;leg:T.Group;shin:T.Group;foot:T.Group;hand:Hand}[]=[]
  constructor(m:PlayerPaint,racing=false){
    this.body=attach(this.root,racing?raceTop(m):upperBody(m),0,.932,0)
    if(racing)this.head=attach(this.body,raceHead(m),0,.716,-.012)
    else{
      const {head,lens}=playerHead(m)
      this.head=attach(this.body,head,0,.716,-.012)
      lens.finish(this.head,{name:'Sunglasses',cast:false})
    }
    for(const s of [-1,1]){
      const a=arm(m,s,racing),l=leg(m,s,racing)
      const upper=attach(this.body,a.b,s*shoulder.x,shoulder.y,shoulder.z)
      const fore=attach(upper,a.f,0,-.289,0)
      const thigh=attach(this.body,l.b,s*.094,-.016,.002)
      const shin=attach(thigh,l.c,0,-.426,0)
      const foot=attach(shin,l.foot,0,-.391,0)
      a.hand.bind(fore)
      a.elbow.bind(upper,fore)
      l.knee.bind(thigh,shin)
      this.joints.push(a.elbow,l.knee)
      this.limbs.push({s,arm:upper,fore,leg:thigh,shin,foot,hand:a.hand})
    }
  }
  gesture(g:Runner,focus=0){
    const vault=g.traversal.active
    for(const q of this.limbs){
      if(vault&&q.s===vault.side)q.hand.plant(q,this.body,vault)
      else if(g.hero.swimming)q.hand.swim()
      else q.hand.relax(max(g.gait.run*.81,focus*.69))
    }
  }
}

export class PlayerMesh extends AthleteMesh {
  seated:ReturnType<typeof drivingPose>
  private shirt:ReturnType<typeof shirtFit>
  private portrait:T.Mesh
  private fullHead:T.BufferGeometry
  private compactHead:T.BufferGeometry
  private fabric:Fabric
  constructor(m:PlayerPaint){
    // Never change Ivo's kit or a guest's clothes with the player's selection.
    const wardrobe=m.wardrobe?.clone()
    super({solid:m.solid,detail:m.detail,shades:m.shades,portrait:m.portrait,wardrobe})
    this.fabric=new Fabric(wardrobe)
    this.shirt=shirtFit(this.body.children[0] as T.Mesh)
    this.portrait=this.head.children[0] as T.Mesh
    this.fullHead=this.portrait.geometry
    this.compactHead=playerHead(m,true).head.geometry()
    this.seated=drivingPose(m)
    this.root.add(this.seated.out)
  }
  cockpit(active:boolean,road=false){
    // The lens lies inside the torso in a racing tuck. Preserve the
    // articulated forearms, wrists and fingers in the near view.
    this.head.visible=this.body.children[0].visible=!active
    for(const q of this.limbs)q.arm.children[0].visible=road||!active
  }
  dress(outfit:Outfit){
    const change=this.fabric.wear(outfit)
    if(!change)return
    const colour=new T.Color(change==='default'?shirt:change)
    const {colours,vest}=this.seated
    for(let i=0;i<vest;i++)colours.setXYZ(i,colour.r,colour.g,colour.b)
    colours.needsUpdate=true
  }
  fit(){
    this.shirt.update(this.limbs)
    for(const joint of this.joints)joint.update()
  }
  update(g:Game,cheap:boolean){
    this.dress(g.outfit)
    this.pose(g,cheap)
    if(this.body.visible)this.fit()
  }
  private pose(g:Game,cheap:boolean){
    const h=g.hero, c=g.garage.preview??g.ride
    this.root.visible=true
    for(const q of this.limbs)q.foot.rotation.set(0,0,0)
    this.seated.out.visible=!!c&&cheap
    this.body.visible=!this.seated.out.visible
    this.portrait.geometry=cheap?this.compactHead:this.fullHead
    if(c){
      const seat=accessLayout(c.kind)
      cabinFrame(this.root,c)
      if(this.seated.out.visible){
        this.seated.out.position.set(-seat.seatX,seat.seatY,seat.seatZ)
        this.seated.out.rotation.set(-.074,0,0)
        this.seated.turn.rotation.set(-.025,-c.steer*.22,-c.steer*.076)
        return
      }
      this.body.position.set(-seat.seatX,seat.seatY,seat.seatZ)
      this.body.rotation.set(-.074,0,0)
      this.head.rotation.set(-.025,-c.steer*.22,-c.steer*.076)
      for(const q of this.limbs){
        driverLimb(q,this.body,c,seat)
        q.hand.wheel(q,this.body,c)
      }
      return
    }
    this.root.position.set(h.x,h.y,h.z)
    this.root.rotation.set(0,-h.h,0,'XYZ')
    if(g.access&&!g.access.approaching) {
      const a=g.access
      entryPose(this,g,a)
      for(const q of this.limbs)q.hand.wheel(q,this.body,a.car,reachWheel(a.pose,q.s===a.side))
      return
    }
    if(g.surf.active){
      surfPose(this,g,g.surf.active)
      return
    }
    if(g.flight.active){
      pilotPose(this,g)
      return
    }
    if(g.bikes.active){
      bikePose(this,g,g.bikes.active)
      return
    }
    if(g.wheel.active){
      this.body.position.set(0,.646,0)
      this.body.rotation.set(-.063,0,0)
      this.head.rotation.set(.04,sin(g.time*.64)*.37,0)
      for(const q of this.limbs){
        q.hand.relax()
        q.leg.rotation.set(1.48,0,.031*q.s);q.shin.rotation.set(-1.51,0,0);q.foot.rotation.x=0
        q.arm.rotation.set(.52,0,.16*q.s);q.fore.rotation.set(.61,0,-.18*q.s)
      }
      return
    }
    locomotionPose(this,g)
    const fall=g.falls.active.get(h)
    if(fall)fallPose(this,fall)
    else focusPose(this,g)
    this.gesture(g,fall?0:g.combat.focus)
    if(g.hotel.round)playDeck(this,g)
  }
}

// Slots 0–11 are civilians. Each uniform pair keeps the same two faces
// and proportions. Drivers keep empty hands in the cabin.
const uniforms={driver:12,baton:14,armed:16,military:18,transport:20}
const baseVariants=uniforms.baton
export function walkerGeometry(slot:number,m:Pick<Materials,'solid'>,distant=false) {
  const seed=slot<12?slot:12+slot%2
  const military=slot>=uniforms.military,baton=slot>=uniforms.baton&&slot<uniforms.armed
  const equipped=slot>=uniforms.baton&&slot<uniforms.transport
  const r=new Random(83+seed*127)
  const b=new Batch(m.solid)
  const skin=r.pick([0x734833,0xce946b,0x91533b,0xa57254,0xf3b48b,0xde926c,0x5b3729])
  const patrol=seed===12||seed===13
  const top=military?0x82845a:patrol?0x28445c:r.pick([0x30a3ac,0xd34732,0xf3ce72,0x235865,0xd44f72,0x364754,0x2a333f,0xfdf1cb,0x252d34,0xf9f5e9,0x529954])
  const bottom=military?0x4a533e:patrol?0x18232f:r.pick([0x313742,0x314763,0xd7c294,0x644f3e,0x2e3c50,0x273335,0x4d7b9e])
  const hair=r.pick([0x161617,0x442f20,0x6b3926,0xd3b077,0x4c2f19,0x191714])
  const narrow=seed%2===1, long=patrol||r.chance(.42)
  const w=narrow?.169:.199
  const shoe=!patrol&&seed%3!==1?sole:black
  const index:number[]=[]
  let propStart=0,propEnd=0
  function joint(id:number) {while(index.length<b.count) index.push(id)}
  function prop(x:number){
    if(!equipped)return
    propStart=b.count
    if(baton){
      b.tube([x,.914,-.059],[x,.258,-.093],.027,0x202832,8)
      b.tube([x,.756,-.068],[x,.728,-.07],.031,0xb4ada1,8)
    }else{
      b.box(x,.776,-.109,.055,.224,.066,0x242832)
      b.box(x,.759,-.144,.05,.18,.009,0x50575d)
    }
    propEnd=b.count
  }
  // At street distance a face spans only a handful of pixels. Keep the shared
  // rig, wardrobe and stride while reducing the head and footwear silhouettes.
  if(distant){
    b.loft([[.728,.16,.117],[.85,.17,.122]],bottom,6)
    b.loft([[.791,.19,.14],[1.01,narrow?.144:.178,.122],[1.37,w,.127],[1.464,.094,.086]],top,6)
    b.tube([0,1.404,0],[0,1.554,-.01],.064,skin,5,.064,false)
    b.loft([[1.49,.059,.073,0,-.035],[1.611,.098,.108],[1.735,.079,.094]],skin,6)
    b.loft([[1.608,.099,.082,0,.038],[1.695,.111,.123],[1.774,.075,.087]],patrol?bottom:hair,6)
    if(!patrol&&narrow)b.loft([[1.4,.104,.077,0,.068],[1.656,.118,.084,0,.058]],hair,6)
    if(military){
      b.loft([[1.631,.132,.14],[1.73,.131,.14],[1.802,.083,.095]],bottom,7)
      b.box(0,1.2,0,.35,.38,.31,0x30392d)
    }else if(patrol)b.box(0,1.689,-.115,.186,.022,.15,bottom)
    else if(!narrow&&r.chance(.33)){
      b.tube([0,1.68,0],[0,1.79,0],.111,top,6,.089)
      b.box(0,1.684,-.126,.168,.02,.152,top)
    }
    joint(0)
    for(const s of [-1,1]){
      const x=s*(w+.01),lx=.089*s
      b.tube([x-s*.035,1.407,0],[x+s*.03,1.236,.013],.088,top,5,.066)
      b.tube([x+s*.026,1.258,.012],[x+s*.042,1.096,.031],.054,skin,4,.043,false)
      joint(s)
      b.tube([x+s*.042,1.114,.031],[x+s*.02,.777,-.066],.046,skin,5,.039)
      if(s>0)prop(x+.021)
      joint(4*s)
      b.tube([lx,.85,0],[lx,.454,0],.095,bottom,5,.079)
      joint(s*2)
      b.tube([lx,.48,0],[lx,.065,.01],long?.078:.063,long?bottom:skin,5,long?.065:.037,false)
      b.box(lx,.066,-.053,.123,.115,.242,shoe)
      joint(3*s)
    }
  }else{
    b.loft([[.791,.191,.147],[.815,.192,.147],[.878,.178,.138],[.99,narrow?.137:.169,.118],[1.27,w,.123],[1.41,w,.111],[1.464,.086,.079]],top,9)
    b.tube([0,1.38,0],[0,1.56,-.01],.062,skin,7)
    b.loft([[1.494,.047,.062,0,-.036],[1.55,.079,.087,0,-.019],[1.67,.095,.115,0,.001],[1.753,.072,.082]],skin,10)
    b.sphere(0,1.711,.016,.102,.081,.119,hair,9)
    b.sphere(0,1.58,-.102,.019,.028,.023,skin,6)
    b.tube([-.025,1.548,-.099],[.025,1.548,-.099],.005,shade(skin,.42),5)
    for(const s of [-1,1]){
      b.sphere(s*.089,1.608,.004,.018,.036,.022,skin,6)
      if(patrol||seed%3!==0){
        b.sphere(s*.044,1.619,-.095,.046,.029,.02,black,8)
        b.tube([s*.086,1.627,-.094],[s*.098,1.628,.014],.006,black,4)
      }else{
        b.sphere(s*.038,1.617,-.103,.012,.01,.006,black,5)
        b.tube([s*.019,1.641,-.107],[s*.063,1.643,-.087],.007,hair,5)
      }
    }
    if(patrol||seed%3!==0)b.box(0,1.623,-.114,.023,.009,.007,black)
    if(!patrol){
      b.ring(0,1.446,0,.103,.011,shade(top,.73),[PI/2,0,0],9)
      if(seed%4===1)b.box(-.09,1.297,-.117,.073,.076,.023,shade(top,.77))
      if(seed%4===2)b.box(0,1.25,-.12,.246,.052,.012,0xe1e2be)
    }
    if(patrol){
      const gold=0xd3ae62
      if(military){
        b.loft([[1.636,.136,.146],[1.701,.14,.148],[1.779,.105,.115],[1.806,.046,.064]],bottom,12)
        b.loft([[1.64,.139,.149],[1.665,.139,.149]],0x262d24,12)
        b.box(0,1.706,-.144,.067,.027,.009,gold)
        for(const s of [-1,1]){
          b.box(s*.112,1.63,.024,.044,.116,.086,bottom)
          b.box(s*.115,1.045,-.156,.097,.102,.053,0x576345)
          b.box(s*.128,1.18,.152,.063,.24,.056,bottom)
        }
        b.box(0,1.206,0,w*1.91,.377,.307,0x30392d)
        for(const s of [-1,1]){
          b.box(0,1.278,s*.159,.222,.118,.011,0x1c211d)
          stencil(b.frame(0,1.278,s*.167,s===1?0:PI),'MP',.087)
        }
      }else{
        b.loft([[1.677,.11,.117],[1.709,.115,.119],[1.772,.089,.095],[1.794,.034,.042]],bottom,12)
        b.sphere(0,1.683,-.124,.091,.009,.089,bottom,8)
        b.sphere(0,1.727,-.112,.017,.022,.004,gold,7)
        b.box(0,1.196,0,w*1.86,.355,.25,0x1c2c3a)
        stencil(b.frame(0,1.292,.134),'POLICE',.052)
        b.box(-.082,1.28,-.134,.055,.068,.015,gold)
        b.box(.089,1.29,-.134,.091,.026,.014,0xdadabd)
      }
      b.loft([[.908,.186,.132],[.97,.182,.13]],black,10)
      b.box(0,.935,-.129,.082,.05,.018,gold)
      for(const s of [-1,1]){
        b.box(.182*s,.927,.008,.069,.12,.076,0x0e1820)
        b.box(.093*s,1.398,-.004,.107,.048,.194,bottom)
        b.box(.122*s,1.284,-.125,.02,.221,.012,black)
      }
    }
    else if(narrow)b.sphere(0,1.574,.077,.119,.19,.082,hair,8)
    else if (r.chance(.33)) {
      b.tube([0,1.68,0],[0,1.79,0],.111,top,9,.089)
      b.sphere(0,1.685,-.121,.093,.017,.085,top,7)
    }
    b.loft([[.728,.164,.094],[.811,.158,.117],[.891,.156,.108]],bottom,8)
    joint(0)
    for(const s of [-1,1]){
      const x=s*(w+.01)
      b.tube([x+s*.026,1.268,.012],[x+s*.042,1.104,.031],.055,skin,7,.041)
      joint(s)
      b.tube([x+s*.042,1.114,.031],[x+s*.02,.835,-.064],.044,skin,7,.032)
      b.sphere(x+s*.021,.822,-.066,.041,.069,.041,skin,6)
      if(s>0)prop(x+.021)
      joint(4*s)
      b.tube([x-s*.032,1.391,0],[x+s*.029,1.245,.011],.077,top,7,.066)
      b.sphere(x-s*.02,1.37,.007,.082,.075,.077,top,7)
      joint(s)
      const lx=.089*s
      b.tube([lx,.84,0],[lx,.466,0],.092,bottom,8,.075)
      joint(s*2)
      b.tube([lx,.48,0],[lx,.074,.01],long?.072:.055,long?bottom:skin,8,long?.064:.036)
      b.sphere(lx,.066,-.049,.066,.06,.129,shoe,8)
      joint(s*3)
    }
  }
  const geometry=b.geometry()
  // Resting skeletons share this mesh. The vest is wider than the shirt
  // and the two shoulder widths put the palm at different bind offsets.
  geometry.userData.chest=military?.19:.153
  geometry.userData.palmX=w+.031-.23
  geometry.userData.propStart=propStart
  geometry.userData.propEnd=propEnd
  geometry.setAttribute('limb',new T.Float32BufferAttribute(index,1))
  geometry.setAttribute('phase',new T.InstancedBufferAttribute(new Float32Array(48*4),4).setUsage(T.DynamicDrawUsage))
  return geometry
}
const gaitShader=`
attribute float limb;
attribute vec4 phase;
vec2 hinge(vec2 yz,float a,vec2 pivot){
  return mat2(cos(a),sin(a),-sin(a),cos(a))*(yz-pivot)+pivot;
}
vec3 poseWalker(vec3 p, float point) {
  float stride=sin(phase.x)*phase.y*sign(limb);
  float lift=max(0.,-cos(phase.x)*sign(limb)) * phase.y;
  // Negative seat weights signal the kerbside wave. A negative bend marks
  // the passenger, whose resting hands stay clear of the steering wheel.
  float seat=max(phase.z,0.);
  float wave=max(-phase.z,0.);
  float passenger=step(.5,-phase.w);
  // 2–3 raises the arms, 4–5 plays the wind-up, contact and recovery.
  float swing=clamp(phase.w-4.,0.,1.);
  float ready=smoothstep(0.,.39,swing)*(1.-smoothstep(.72,1.,swing));
  float strike=smoothstep(.43,.68,swing);
  float raise=phase.w>=4.?0.:clamp(phase.w-2.,0.,1.);
  float bend=phase.w>1.5?0.:mix(phase.w,-1.-phase.w,passenger);
  bool arm=abs(limb)>3.5 || (abs(limb)>.5 && abs(limb)<1.5);
  if(arm){
    if(abs(limb)>3.5)p.yz=hinge(p.yz,mix(.85,1.04,passenger)*seat+.38*phase.y,vec2(1.107,.031)*point);
    p.yz=hinge(p.yz,-stride*.55+mix(1.064,.32,passenger)*seat,vec2(1.39,0.)*point);
    if(ready>0.){
      float elbow=limb>0.?mix(1.16,.43,strike):.78;
      if(abs(limb)>3.5)p.yz=hinge(p.yz,elbow*ready,vec2(1.107,.031)*point);
      float shoulder=limb>0.?mix(1.65,1.04,strike):.37;
      p.yz=hinge(p.yz,shoulder*ready,vec2(1.39,0.)*point);
      p.xz=hinge(p.xz,-sign(limb)*.17*ready,vec2(.19*sign(limb),0.)*point);
    }
    if(raise>0.){
      if(abs(limb)>3.5)p.yz=hinge(p.yz,(limb>0.?.33:.67)*raise,vec2(1.107,.031)*point);
      p.yz=hinge(p.yz,(limb>0.?1.24:1.01)*raise+max(0.,phase.w-3.),vec2(1.39,0.)*point);
      p.xz=hinge(p.xz,-sign(limb)*.23*raise,vec2(.19*sign(limb),0.)*point);
    }
    if(limb>.5 && wave>0.){
      if(limb>3.5)p.xy=hinge(p.xy,.68*wave,vec2(.226,1.112)*point);
      p.xy=hinge(p.xy,2.12*wave,vec2(.165,1.39)*point);
    }
  }
  if(!arm && abs(limb)>1.5){
    if(abs(limb)>2.5)p.yz=hinge(p.yz,-lift*.81-.71*seat-1.12*bend,vec2(.46,0.)*point);
    p.yz=hinge(p.yz,stride*.53+lift*.27+seat*1.515+.58*bend,vec2(.84,0.)*point);
  }else{
    p.yz=hinge(p.yz,.079*seat-.61*bend-.066*phase.y-.11*ready*strike,vec2(.84,0.)*point);
  }
  p.y-=point*((.079*abs(sin(phase.x)))*phase.y+.133*bend);
  return p;
}
`
export class People {
  private falls=new CrowdFalls()
  private gunfire=new GunfireView()
  root=new T.Group()
  hero:PlayerMesh
  private ivo?:AthleteMesh
  meshes:T.InstancedMesh[]=[]
  private outfits=new Map<number,T.InstancedMesh>()
  private makeWalker:(slot:number,far:boolean)=>T.InstancedMesh
  private nearRadiusSq=0
  matrix=new T.Matrix4()
  scale=new T.Vector3()
  constructor(private m:Materials) {
    this.hero=new PlayerMesh(m)
    this.root.add(this.hero.root,this.gunfire.root)
    const mat=new T.MeshLambertMaterial({vertexColors:true})
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
    const setup:T.Material['onBeforeCompile']=shader=>{
      shader.vertexShader=gaitShader+'\n'+shader.vertexShader
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=poseWalker(objectNormal,0.);')
        .replace('#include <begin_vertex>','vec3 transformed=poseWalker(position,1.);')
    }
    mat.onBeforeCompile=depth.onBeforeCompile=setup
    this.makeWalker=(k,far)=>{
      const mesh=new T.InstancedMesh(walkerGeometry(k,m,far),mat,48)
      mesh.name=far?'Distant pedestrian':'Nearby pedestrian'
      mesh.count=0
      mesh.customDepthMaterial=depth
      mesh.frustumCulled=false
      mesh.castShadow=mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.meshes.push(mesh)
      this.root.add(mesh)
      return mesh
    }
    for(const far of [false,true])for(let k=0;k<baseVariants;k++)this.makeWalker(k,far)
  }
  // Keep the ordinary crowd layout and allocate uniform variants only
  // when an officer in that outfit is actually on screen.
  private walker(slot:number,far=false){
    if(slot<baseVariants)return this.meshes[slot+(far?baseVariants:0)]
    const key=slot*2+Number(far)
    let mesh=this.outfits.get(key)
    if(!mesh){
      mesh=this.makeWalker(slot,far)
      this.outfits.set(key,mesh)
    }
    return mesh
  }
  private footPosition=new T.Vector3()
  private motorist(c:Vehicle,seed:number,g:Game,departing=false,rider?:Passenger) {
    const m=this.walker(seed,!departing&&distSq(c,g.p)>this.nearRadiusSq)
    if(m.count>=48)return
    const displaced=departing?g.access?.departing:undefined
    const a=rider??displaced
    const seat=accessLayout(c.kind)
    const p=a??translate(c,c.h,-seat.seatZ,-seat.seatX)
    const stand=rider?1-rider.seat:displaced?.weight??0
    const stature=seed>=12?1:.92+(seed%19)*.008
    const width=seed>=12?1:.93+(seed%14)*.017
    const fit=Math.min(stature,(c.model.height-seat.seatY-.124)/.93)
    const scale=mix(c.kind==='cabrio'?stature:fit,stature,stand)
    let y=mix(c.y+c.bounce+seat.seatY-.84*scale,a?g.city.ground(a):0,stand)
    const crouch=Math.sin(stand*PI)
    if(a&&stand>0){
      // Mirror the shader's thigh and shin angles to keep the shoe above the street.
      const thigh=1.515*(1-stand)+.58*crouch
      const foot=thigh-.71*(1-stand)-1.12*crouch
      const bottom=.84-.38*cos(thigh)-.394*cos(foot)+.049*sin(foot)-.133*crouch
        -Math.hypot(.06*cos(foot),.129*sin(foot))
      y=max(y,g.city.ground(a)+.006-bottom*scale)
    }
    this.matrix.makeRotationY(-(a?.h??c.h)).scale(this.scale.set(width,scale,width)).setPosition(p.x,y,p.z)
    const i=m.count++
    m.setMatrixAt(i,this.matrix)
    m.geometry.getAttribute('phase').setXYZW(i,rider?.stride??0,rider?.walk??0,1-stand,rider?-1-crouch:crouch)
  }
  private passengers(g:Game,contacts:Contacts,q:QualityControl){
    const job=g.jobs.sunline,r=job.rider
    if(r){
      this.motorist(r.car,r.seed,g,false,r)
      if(r.seat<.48)contacts.add(r.x,g.city.ground(r),r.z,r.h,.96,.77)
    }
    if(!job.ready(g)||g.heat)return
    const {curb:p,seed,h}=job.waiting
    const d=distSq(g.p,p),y=g.city.ground(p)
    if(d>sq(q.settings.peopleFar)||!q.visible(p,y+1.06,1.31,5))return
    const mesh=this.walker(seed,d>this.nearRadiusSq)
    if(mesh.count>=48)return
    const facing=h-PI*.58,scale=.92+(seed%19)*.008,w=.93+(seed%14)*.017
    this.matrix.makeRotationY(-facing).scale(this.scale.set(w,scale,w)).setPosition(p.x,y,p.z)
    const i=mesh.count++
    mesh.setMatrixAt(i,this.matrix)
    const lift=smooth(-.74,.19,sin(g.time*1.78+seed))*(.925+.075*sin(g.time*8.62))
    mesh.geometry.getAttribute('phase').setXYZW(i,0,0,-lift,0)
    contacts.add(p.x,y,p.z,facing,.96,.77)
  }
  update(g:Game,contacts:Contacts,quality:QualityControl,outdoors=true,carPOV=false) {
    // The inexpensive seated silhouette has its head and arms welded to
    // the body. Use the articulated hands for an interior camera at any tier.
    this.hero.update(g,quality.cheap&&!carPOV)
    this.gunfire.update(this.hero,g)
    this.falls.begin()
    const rival=g.jobs.tide.rival
    if(this.ivo)this.ivo.root.visible=false
    if(rival&&outdoors){
      if(!this.ivo){
        this.ivo=new AthleteMesh(this.m,true)
        this.ivo.root.name='Ivo'
        this.root.add(this.ivo.root)
      }
      const h=rival.hero,actor=this.ivo
      actor.root.visible=distSq(h,g.hero)<sq(quality.cheap?42:84)
      if(actor.root.visible){
        actor.root.position.set(h.x,h.y,h.z)
        actor.root.rotation.y=-h.h
        for(const q of actor.limbs)q.foot.rotation.set(0,0,0)
        locomotionPose(actor,rival)
        actor.gesture(rival)
        for(const joint of actor.joints)joint.update()
        if(!h.swimming)contacts.add(h.x,g.city.ground(h),h.z,h.h,1.08,.83)
      }
    }
    if(!g.driving&&!g.hero.swimming&&!g.wheel.active&&(!g.access||g.access.seat<.49)){
      const spread=g.falls.active.get(g.hero)?.blend??0
      contacts.add(g.hero.x,g.city.ground(g.hero),g.hero.z,g.hero.h,1.08+spread*.5,.83+spread)
      for(const leg of this.hero.limbs){
        const foot=leg.foot.localToWorld(this.footPosition.set(0,-.084,-.05))
        const ground=g.city.ground(foot)
        const size=1-smooth(.025,.188,foot.y-ground)
        if(size>.03)contacts.add(foot.x,ground,foot.z,g.hero.h,.304*size,.514*size)
      }
    }
    this.nearRadiusSq=sq(quality.standby?24:quality.cheap?11:quality.settings.carNear*1.89)
    for(const m of this.meshes)m.count=0
    if(outdoors){
      this.passengers(g,contacts,quality)
      if(g.p.y>30&&distSq(g.p,roof)<sq(61)&&quality.visible(roof,roofY+1,28,5)){
        const round=g.hotel.round
        const beat=round?round.time/round.period:g.time/.72
        for(const [i,p] of guests.entries()){
          if(!quality.visible(p,roofY+1,1.51,2))continue
          const mesh=this.walker(p.seed,distSq(g.p,p)>this.nearRadiusSq)
          if(mesh.count>=48)continue
          const j=mesh.count++,phase=beat*PI+.41*p.seed
          const dance=i<6,twist=sin(phase)*(dance?.18:.05)
          const wave=dance?.57+.33*sin(phase*.5):smooth(.77,1,cos(phase*.29))
          const h=(.93+p.seed*.011)*(dance?1+.025*sin(phase*2):1)
          this.matrix.makeRotationY(-p.h+twist).scale(this.scale.set(1,h,1))
            .setPosition(p.x+twist*.32,roofY,p.z)
          mesh.setMatrixAt(j,this.matrix)
          mesh.geometry.getAttribute('phase').setXYZW(j,phase,dance?.23:0,-wave,0)
          contacts.add(p.x,roofY,p.z,p.h,1.02,.87)
        }
      }
      if(distSq(g.p,host)<sq(43)&&quality.visible(host,1.26,1.47,5)){
        const mesh=this.walker(9)
        if(mesh.count<48){
          const j=mesh.count++
          const wave=g.time-g.hotel.greeted<1.8?.93+.07*sin(g.time*8):0
          this.matrix.makeRotationY(PI*.5+.087*sin(g.time)).setPosition(host.x,lobbyY,host.z)
          mesh.setMatrixAt(j,this.matrix)
          mesh.geometry.getAttribute('phase').setXYZW(j,0,0,-wave,0)
        }
      }
      if(distSq(g.p,yard)<sq(quality.settings.peopleFar)&&quality.visible(yard,1.3,14,6)){
        for(const [k,p] of stalls.entries()){
          const mesh=this.walker(p.seed,distSq(g.p,p)>this.nearRadiusSq)
          if(mesh.count>=48)continue
          const wave=k===0&&g.time-g.pomelo.greeted<1.6||distSq(g.hero,p)<sq(5)&&sin(g.time*1.7+k)>.62
          const gesture=wave?.94+.06*sin(g.time*9):0
          const x=p.x+p.side*.19
          this.matrix.makeRotationY(p.yaw-PI).setPosition(x,.18,p.z)
          const j=mesh.count++
          mesh.setMatrixAt(j,this.matrix)
          mesh.geometry.getAttribute('phase').setXYZW(j,0,0,-gesture,0)
        }
      }
      for(const c of g.autos){
        if(c.driver===null)continue
        const far=c.kind==='cabrio'?min(44,quality.settings.peopleFar):quality.settings.carNear+2
        if(distSq(c,g.p)>sq(far)||!quality.visible(c,c.y+1.13,1.81,quality.cheap?0:8))continue
        this.motorist(c,c.driver,g)
      }
      const exit=g.access?.departing
      if(exit)this.motorist(g.access!.car,exit.seed,g,true)
    }
    // Retired actors have no live crowd or dispatch entry. Keep their
    // original appearance even after a change in the wanted level.
    if(outdoors)for(const {body,uniform,variant} of g.falls.bodies.values()){
      const a=body.actor,d2=distSq(a,g.p)
      if(d2>sq(quality.settings.peopleFar)||!quality.visible(a,a.y+.5,1.86,4))continue
      const slot=uniform?uniforms[uniform]+variant:variant
      this.falls.show(body,this.walker(slot).geometry,this.root)
      const {head}=body
      contacts.add((a.x+head.x)*.5,a.y,(a.z+head.z)*.5,Math.atan2(head.x-a.x,a.z-head.z),1.11,2.17)
      // Extend the contact shadow to outstretched limbs on the ground.
      if(d2<16**2)for(const p of body.nodes){
        if(p!==head&&p.radius>.12)continue
        const floor=g.city.ground(p)
        if(p.y-floor>p.radius+.043)continue
        const size=p.radius*4.1
        contacts.add(p.x,floor,p.z,0,size,size)
      }
    }
    if(outdoors)for(const a of g.crowd.people){
      const d2=distSq(a,g.p)
      if(d2>sq(quality.settings.peopleFar)||!quality.visible(a,a.y+.91,1.18,quality.cheap?0:12))continue
      const fall=g.falls.active.get(a)
      if(fall){
        this.falls.show(fall,this.meshes[a.seed%12].geometry,this.root)
        contacts.add(a.x,a.y,a.z,a.h,1.4,1.62)
        continue
      }
      const mesh=this.walker(a.seed%12,d2>this.nearRadiusSq)
      if(mesh.count>=48)continue
      const scale=.92+(a.seed%19)*.008, w=.93+(a.seed%14)*.017
      this.matrix.makeRotationY(-a.h).scale(this.scale.set(w,scale,w)).setPosition(a.x,a.y,a.z)
      const i=mesh.count++
      mesh.setMatrixAt(i,this.matrix)
      const phase=mesh.geometry.getAttribute('phase')
      phase.setXYZW(i,a.stride,clamp(a.speed*.63,0,1.24),0,0)
      contacts.add(a.x,a.y,a.z,a.h,.96,.77)
    }
    for(const unit of g.law.units){
      if(unit.car.service==='tank')continue
      const a=unit.officer,identity=unit.car.id%2
      if(!a){
        const driver=unit.car.service==='military'?uniforms.transport:uniforms.driver
        if(distSq(unit.car,g.p)<sq(quality.settings.carNear+2))this.motorist(unit.car,driver+identity,g)
        continue
      }
      if(!quality.visible(a,a.y+.91,1.18,12))continue
      const slot=identity+(unit.car.service==='military'?uniforms.military:g.heat===1?uniforms.baton:uniforms.armed)
      const fall=g.falls.active.get(a)
      if(fall){
        this.falls.show(fall,this.walker(slot).geometry,this.root)
        contacts.add(a.x,a.y,a.z,a.h,1.4,1.62)
        continue
      }
      const mesh=this.walker(slot,distSq(a,g.p)>this.nearRadiusSq)
      this.matrix.makeRotationY(-a.h).setPosition(a.x,a.y,a.z)
      const i=mesh.count++
      mesh.setMatrixAt(i,this.matrix)
      const warning=g.combat.warning
      const since=g.time-(a.attackEnd??-1)
      let raise=0
      if(warning?.officer===a)raise=warning.attack==='baton'
        ?4+.68*warning.elapsed/warning.duration:2+mix(a.intent==='watch'?.52:0,1,smooth(0,.18,warning.elapsed))
      else if(g.heat===1&&since<.32)raise=4.68+since
      else if(g.heat>=2&&since<.32)raise=3+.19*sin(PI*clamp(since/.15))-.48*smooth(.14,.32,since)
      else if(a.intent==='watch')raise=2.52
      mesh.geometry.getAttribute('phase').setXYZW(i,a.stride,clamp(a.speed*.52,0,1.35),0,raise)
      contacts.add(a.x,a.y,a.z,a.h,1.02,.81)
    }
    for(const m of this.meshes) {
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=true
      m.geometry.getAttribute('phase').needsUpdate=true
    }
  }
}
