import * as T from 'three'
import {clamp,PI} from '../../core/math'
import type {AirSupport} from '../../sim/action/air-support'
import type {Materials} from '../materials'
import {Batch} from '../mesh'
import {stencil} from './insignia'

const navy=0x1c3348,white=0xebece4,blue=0x257398,gold=0xf1bb5a,black=0x111a22,glass=0x234655

/** Sunport coast patrol. The fuselage, skids and tail share one draw.
 * Both rotors have independent pivots driven by simulation time. */
function hull(m:Pick<Materials,'matte'|'detail'>,craft:T.Group){
  const b=new Batch(m.detail)
  b.loft([[-.82,.61,1.33,0,-.24],[-.65,.86,1.8,0,-.3],[-.29,1.04,2.28,0,-.26],
    [.24,1.05,2.16,0,-.19],[.81,.88,1.65,0,.01],[1.02,.52,1.14,0,.18]],white,20,.8)
  b.loft([[-.84,.61,1.33,0,-.24],[-.657,.88,1.84,0,-.30],[-.38,1.034,2.23,0,-.28]],navy,20,.8)
  b.loft([[-.38,1.036,2.235,0,-.28],[-.312,1.054,2.29,0,-.26]],gold,20,.8)
  b.loft([[-.31,1.058,2.3,0,-.26],[-.17,1.062,2.262,0,-.25]],blue,20,.8)
  b.loft([[.79,.82,1.56,0,.22],[1.04,.72,1.31,0,.36],[1.31,.47,.96,0,.5]],navy,16,.7)
  // Wraparound canopy with a split centre post and side observation panes.
  b.loft([[-.134,.82,.87,0,-1.61],[.17,.963,1.04,0,-1.42],[.61,.882,.95,0,-1.13],
    [.8,.708,.625,0,-.999]],glass,20,.66)
  b.tube([0,-.17,-2.487],[0,.193,-2.463],.034,navy)
  b.tube([0,.193,-2.463],[0,.634,-2.075],.034,navy)
  b.tube([0,.634,-2.075],[0,.798,-1.62],.034,navy)
  b.tube([0,.12,1.15],[0,.62,6.82],.46,white,12,.122)
  b.tube([0,.355,3.72],[0,.62,6.84],.323,navy,12,.129)
  b.tube([0,.52,5.54],[0,.541,5.78],.212,gold,12,.193)
  b.loft([[-.03,.059,.32,0,6.44],[.62,.103,.55,0,6.39],[1.95,.071,.276,0,6.93]],navy,8,.53)
  b.loft([[1.82,.078,.324,0,6.85],[1.99,.077,.298,0,6.94]],gold,8,.55)
  b.box(0,.534,5.39,2.57,.076,.49,blue)
  b.tube([-.24,.8,6.61],[.22,.8,6.61],.122,black)
  for(const s of [-1,1]){
    b.loft([[-.119,.079,.887,s*1.001,.248],[.255,.09,.903,s*1.001,.24],
      [.683,.081,.78,s*.876,.251]],glass,12,.42)
    b.tube([s*1.066,.034,.23],[s*.964,.693,.23],.052,white,6)
    b.tube([s*1.034,-.158,-.669],[s*.945,.784,-.584],.05,navy,6)
    b.box(s*1.013,-.177,.315,.12,.39,1.84,navy)
    stencil(b.frame(s*1.084,-.167,.315,s*PI/2),'POLICE',.269)
    b.tube([s*.508,1.066,-.55],[s*.47,1.07,1.46],.201,blue,10,.225)
    b.tube([s*.508,1.066,-.559],[s*.508,1.066,-.569],.156,black)
    b.tube([s*.47,1.07,1.449],[s*.47,1.07,1.59],.197,black,10,.182)
    for(const z of [-.99,.77])b.tube([s*.53,-.49,z],[s*1.086,-1.244,z+.144],.063,navy,8)
    b.tube([s*1.086,-1.26,-1.64],[s*1.086,-1.26,1.654],.073,black,8)
    b.tube([s*1.086,-1.26,-1.64],[s*1.086,-1.066,-1.99],.073,black,8)
    b.box(s*1.24,.562,5.392,.119,.274,.525,white)
  }
  b.tube([0,1.21,0],[0,1.76,0],.143,black,10)
  b.tube([0,1.64,0],[0,1.793,0],.29,navy,10,.237)
  b.sphere(0,-.79,-1.27,.256,.233,.243,black,12)
  b.finish(craft,{name:'Sunport police helicopter'})
  const lamps=new Batch(m.matte)
  lamps.sphere(-1.243,.711,5.395,.079,.074,.08,0xff372c)
  lamps.sphere(1.243,.711,5.395,.079,.074,.08,0x35ffc3)
  lamps.sphere(0,2.018,6.935,.081,.059,.074,0xff5938)
  lamps.finish(craft,{name:'Navigation lamps',cast:false,receive:false})
}

function rotor(m:Pick<Materials,'matte'|'detail'>,tail:boolean){
  const pivot=new T.Group(),b=new Batch(m.detail)
  const radius=tail?.87:5.54,width=tail?.089:.246
  for(let i=0;i<(tail?2:4);i++){
    b.frame(0,0,0,i*(tail?PI:PI/2))
    b.box(0,0,radius*.49,width,.042,radius*.90,black)
    b.box(0,0,radius*.964,width,.042,radius*.054,tail?white:gold)
  }
  b.finish(pivot,{name:tail?'Tail rotor':'Main rotor',cast:false})
  if(tail)pivot.position.set(.25,.8,6.61)
  else pivot.position.set(0,1.714,0)
  return pivot
}

const shaftGeometry=new T.CylinderGeometry(.032,1,1,32,1,true)
const discGeometry=new T.CircleGeometry(1,48)
function lightMaterial(pool:boolean){
  return new T.ShaderMaterial({
    uniforms:{power:{value:0}},transparent:true,blending:T.AdditiveBlending,
    side:pool?T.FrontSide:T.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 viewPosition,viewNormal,axis;
      varying vec2 vUv;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        viewPosition=p.xyz;
        viewNormal=normalMatrix*normal;
        axis=normalize(modelViewMatrix[1].xyz);
        vUv=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float power;
      varying vec3 viewPosition,viewNormal,axis;
      varying vec2 vUv;
      void main(){
        float alpha;
        ${pool?`
        float radius=length(vUv-.5)*2.;
        alpha=(1.-smoothstep(.17,1.,radius))*.061;
        `:`
        vec3 ray=normalize(viewPosition);
        float across=length(cross(ray,axis));
        float edge=abs(dot(normalize(viewNormal),ray))/max(.115,across);
        float scatter=mix(.21,1.,smoothstep(.08,.36,across));
        alpha=smoothstep(.0,.93,edge)*(.039+.121*pow(vUv.y,3.))*smoothstep(.0,.16,vUv.y)*scatter;
        `}
        gl_FragColor=vec4(vec3(.82,.91,1.)*alpha,power);
        #include <colorspace_fragment>
      }`
  })
}

/** Independent of the weather system. The existing dusk blend drives the
 * lamp, a tapered translucent shaft and the moving light on the street. */
export class HelicopterView {
  readonly root=new T.Group()
  readonly craft=new T.Group()
  private main:T.Group
  private tail:T.Group
  private light=new T.Group()
  private shaft=new T.Mesh(shaftGeometry,lightMaterial(false))
  private pool=new T.Mesh(discGeometry,lightMaterial(true))
  private end=new T.Vector3()
  private glow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{power:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 xy;
      void main(){
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*3.9;
        p.z+=.25;
        xy=position.xy*2.;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float power;
      varying vec2 xy;
      void main(){
        float d=dot(xy,xy);
        float glow=.56*exp(-6.*d)+.88*exp(-48.*d)+.26*exp(-40.*abs(xy.y)-3.*abs(xy.x));
        gl_FragColor=vec4(.84,.94,1.,glow*power);
      }`
  }))
  private lamp=new T.Mesh(new T.SphereGeometry(.171,10,7),new T.MeshBasicMaterial({color:0xeaffff,toneMapped:false}))
  private dir=new T.Vector3()
  private along=new T.Vector3()
  private right=new T.Vector3()
  constructor(m:Pick<Materials,'matte'|'detail'>){
    hull(m,this.craft)
    this.main=rotor(m,false)
    this.tail=rotor(m,true)
    this.craft.add(this.main,this.tail)
    this.shaft.name='Searchlight beam'
    this.pool.name='Searchlight pool'
    this.shaft.renderOrder=6
    this.shaft.matrixAutoUpdate=false
    this.pool.renderOrder=3
    this.light.name='Night searchlight'
    this.glow.renderOrder=7
    this.light.add(this.shaft,this.pool,this.lamp,this.glow)
    this.root.name='Air support'
    this.root.add(this.craft,this.light)
  }
  update(air:AirSupport,night:number){
    this.craft.position.set(air.x,air.y,air.z)
    this.craft.rotation.set(air.pitch,-air.h,air.bank,'YXZ')
    this.main.rotation.y=air.age*22.65
    this.tail.rotation.set(air.age*68.6,0,-PI/2)
    this.light.visible=night>.01
    if(!this.light.visible)return
    const start=this.craft.localToWorld(this.lamp.position.set(0,-.926,-1.387))
    this.glow.position.copy(start)
    this.glow.material.uniforms.power.value=night
    const end=this.end.copy(air.light)
    this.dir.subVectors(end,start)
    const length=this.dir.length()
    if(length<.1){this.light.visible=false;return}
    // Shear the cone so its lower rim meets the horizontal pool,
    // including when looking back up the beam from the street.
    const radius=clamp(.073*length,1.5,4.5)
    const depth=radius*clamp(length/Math.max(.1,-this.dir.y),1,2.12)
    const yaw=Math.atan2(this.dir.x,this.dir.z)
    this.right.set(Math.cos(yaw)*radius,0,-Math.sin(yaw)*radius)
    this.along.set(Math.sin(yaw)*depth,0,Math.cos(yaw)*depth)
    this.shaft.position.lerpVectors(start,end,.5)
    this.shaft.matrix.makeBasis(this.right,this.dir.negate(),this.along).setPosition(this.shaft.position)
    this.shaft.matrixWorldNeedsUpdate=true
    this.shaft.material.uniforms.power.value=night
    this.pool.visible=!air.blocked
    this.pool.position.copy(end)
    this.pool.rotation.set(-PI/2,yaw,0,'YXZ')
    this.pool.scale.set(radius,depth,1)
    this.pool.material.uniforms.power.value=night
  }
}
