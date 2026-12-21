import * as T from 'three'
import {cos,distSq,mix,PI,sin,sq,TAU} from '../core/math'
import type {Point,Pos} from '../core/math'
import {chairs,cooler,hasCooler,hasSecondChair,parasol,picnics,variations} from '../world/leisure'
import type {Picnic} from '../world/leisure'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {Batch,shade} from './mesh'
import type {Tint,XYZ} from './mesh'

const schemes=[
  [0x14a9bf,0x165766,0xf69040],[0xfc5639,0xba3b3b,0x37afad],
  [0xffbd37,0xc26729,0x256ba9],[0x3175c1,0x213859,0xff9145],
  [0x23bc85,0x205b46,0xeec045],[0xe45289,0x932f63,0x7cdacc]
]
const wood=0xd19c61,white=0xfff7de,steel=0xbfc7c5,black=0x252c36

/** A folded fan of individual panels. Shared ribs dip at the rim while
 * the free edge hangs in shallow scallops between them. */
function umbrella(b:Batch,theme:number,near:boolean){
  const {top,radius,rim}=parasol
  const [cloth,hem]=schemes[theme],n=10
  b.tube([0,-.064,0],[0,top+.051,0],.042,wood,near?8:4,.032,near)
  if(near){
    for(const dy of [.092,1.268,rim-.102])b.tube([0,dy,0],[0,dy+.084,0],.051,steel,6)
    b.sphere(0,top+.034,0,.092,.055,.092,hem,9)
  }
  const point=(i:number,t:number,r:number,drop=0):XYZ=>{
    const a=TAU*(i+t)/n
    const width=radius*r*(1-.026*sin(PI*t))
    const height=mix(top,rim,(.53+.47*r)*r)-.032*r*sin(PI*t)
    return [sin(a)*width,height-drop,cos(a)*width]
  }
  function fabric(a:XYZ,f:XYZ,c:XYZ,d:XYZ,tint:Tint){
    b.quad(a,f,c,d,tint)
    if(near)b.quad(d,c,f,a,shade(tint,.764))
  }
  for(let i=0;i<n;i++){
    const c=i%2?white:cloth
    if(!near){
      // Mark the alternating panels for the per-instance colour.
      const colour=i%2?white:0xffffff
      const a=point(i,0,1),f=point(i,1,1)
      b.quad(point(i,0,.009),a,f,point(i,1,.009),colour,i%2?0:2,0,i%2?0:2,0)
      b.quad(point(i,0,1,.116),point(i,1,1,.116),f,a,colour,i%2?0:2,0,i%2?0:2,0)
      continue
    }
    for(let j=0;j<3;j++){
      const a=j/3,f=(j+1)/3
      const stops=[.019,.42,.784,.944,1]
      for(let k=1;k<stops.length;k++){
        const x=stops[k-1],y=stops[k]
        fabric(point(i,a,x),point(i,a,y),point(i,f,y),point(i,f,x),k===4?shade(c,.917):c)
      }
      const scallop=(u:number)=>.081+.096*sin(PI*u)
      const at=(u:number,d=0)=>point(i,u,1,scallop(u)-d)
      fabric(at(a,.026),at(f,.026),point(i,f,1),point(i,a,1),c)
      fabric(at(a),at(f),at(f,.026),at(a,.026),i%2?cloth:white)
    }
    const rib=point(i,0,.5,.014)
    b.tube([0,rim-.063,0],rib,.014,steel,4,.014,false)
    b.tube(rib,point(i,0,1,.016),.012,white,4,.012,false)
  }
}

function chair(b:Batch,seat:Point,theme:number,second:boolean){
  const [base,edge,accent]=schemes[theme],cloth=second?accent:base
  b.frame(seat.x,0,seat.z)
  for(const d of [-1,1]){
    const z=.341*d
    b.tube([-.68,-.018,z],[.446,.427,z],.026,steel,5)
    b.tube([.58,-.012,z],[-.712,.36,z],.026,steel,5)
    b.tube([.581,.06,z],[.948,.848,z],.019,wood,5)
    for(const x of [-.682,.582])b.box(x,.034,z,.118,.077,.073,edge)
    b.box(.122,.51,z,.611,.063,.094,wood)
    b.box(-.096,.397,z,.04,.211,.044,steel)
    b.tube([.117,.244,z],[.117,.244,z+d*.054],.044,edge,6)
  }
  // Double-sided woven sling between the side rails.
  const sections=[[ -.864,.381],[-.47,.346],[.079,.34],[.414,.372],[.631,.597],[.993,.968]]
  for(let j=1;j<sections.length;j++){
    const [x,y]=sections[j-1],[x1,y1]=sections[j]
    for(const d of [-1,1])b.tube([x,y,d*.331],[x1,y1,d*.331],.026,white,6,.026,false)
    for(let i=0;i<11;i++){
      const z=.322-.644*i/11,z1=z-.644/11
      const c=i===0||i===10?edge:i%2?cloth:white
      b.quad([x,y,z],[x1,y1,z],[x1,y1,z1],[x,y,z1],c)
      b.quad([x,y,z1],[x1,y1,z1],[x1,y1,z],[x,y,z],shade(c,.78))
    }
  }
  for(const i of [0,3,5]){
    const [x,y]=sections[i]
    b.tube([x,y-.014,-.353],[x,y-.014,.353],.026,steel,6)
  }
  b.tube([.806,.876,-.288],[.806,.876,.288],.084,cloth,10)
  for(const d of [-1,1])b.tube([.806,.876,d*.263],[.806,.876,d*.226],.086,white,10)
  b.frame()
}

function accessories(b:Batch,theme:number){
  const [cloth,edge,accent]=schemes[theme]
  if(hasCooler(theme)){
    b.frame(cooler.x,0,cooler.z)
    b.box(0,.164,0,.421,.34,.596,accent)
    b.box(0,.337,0,.457,.074,.623,white)
    b.box(-.221,.27,0,.041,.088,.113,black)
    for(const d of [-1,1])b.box(-.016,.212,d*.313,.187,.061,.043,steel)
    b.tube([0,.376,.094],[0,.506,.094],.041,cloth,7)
    b.tube([0,.503,.094],[0,.511,.094],.042,steel,7)
  }
  if(!hasSecondChair(theme)){
    b.frame(-.151,.026,.873,.04)
    b.plane(0,0,0,2.009,.864,accent)
    for(const side of [-1,1]){
      b.plane(0,.003,side*.391,1.938,.031,edge)
      for(const x of [.744,.794,.889])b.plane(side*x,.005,0,x===.889?.079:.026,.862,white)
      for(let k=0;k<17;k++)b.plane(side*1.026,.001,k*.05-.4,.067,.017,white)
    }
    b.sphere(.696,.064,0,.177,.091,.29,white,8)
  }
  // A pair of sandals pointing in slightly different directions.
  for(const d of [-1,1]){
    b.frame(-1.172+d*.039,.031,d*.117,-.047+d*.162)
    b.sphere(0,0,0,.157,.024,.064,edge,7)
    for(const k of [-1,1])b.tube([.029,.009,.053*k],[-.092,.04,0],.012,accent,4)
  }
  b.frame()
}

export function picnicMesh(theme:number,near:boolean){
  const b=new Batch()
  umbrella(b,theme,near)
  if(near){
    chair(b,chairs[0],theme,false)
    if(hasSecondChair(theme))chair(b,chairs[1],theme,true)
    accessories(b,theme)
  }else{
    const pair=hasSecondChair(theme)
    // Three broad bands stand in for fine stripes smaller than a pixel.
    // Preserve the open X legs, changing back angle and towel at distance.
    for(let seat=0;seat<(pair?2:1);seat++){
      const {x,z}=chairs[seat]
      b.frame(x,0,z)
      for(const side of [-1,1]){
        const z=.32*side
        b.quad([-.72,0,z],[-.59,0,z],[.47,.38,z],[.34,.38,z],steel)
        b.quad([.49,0,z],[.62,0,z],[-.61,.38,z],[-.74,.38,z],steel)
      }
      for(let i=0;i<3;i++){
        const a=.34-.68*i/3,c=a-.68/3
        const tint=i===1?0:seat+2
        const colour=tint?0xffffff:white
        b.quad([-.866,.377,a],[.402,.36,a],[.402,.36,c],[-.866,.377,c],colour,tint,0,tint,0)
        b.quad([.402,.36,a],[.99,.968,a],[.99,.968,c],[.402,.36,c],colour,tint,0,tint,0)
      }
      b.frame()
    }
    if(!pair)b.quad([-1.156,.026,1.305],[.854,.026,1.305],[.854,.026,.441],[-1.156,.026,.441],0xffffff,3,0,3,0)
  }
  return b.geometry()
}

/** Thin the cloth directly in front of the character when a high camera
 * swings above it. A gradual screen-door edge keeps the view legible.
 * The canopy still receives and casts full shadows. */
function nearCloth(m:Materials,focus:T.Vector3){
  const cloth=m.solid.clone()
  cloth.onBeforeCompile=s=>{
    s.uniforms.shadeFocus={value:focus}
    s.fragmentShader='uniform vec3 shadeFocus;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec3 axis=(viewMatrix*vec4(shadeFocus,1.)).xyz;
      float reach=dot(axis,axis);
      if(reach>0.4 && reach<324.){
        float t=-dot(vViewPosition,axis)/reach;
        if(t>0. && t<1.04){
          float r=length(vViewPosition+t*axis);
          float fade=(1.-smoothstep(.14+.63*t,.27+.97*t,r))*(1.-smoothstep(.93,1.04,t));
          if(fade>0. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))<fade)discard;
        }
      }
    `)
  }
  return cloth
}

function remoteCloth(){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // Tint the striped panels only. All distant seats share two draws,
  // one for each silhouette, regardless of colour or number of spots.
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 accent;\n'+s.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      if(uv.x<1.5)vColor.rgb=color.rgb;
      else if(uv.x>2.5)vColor.rgb=accent;
    `)
  }
  return m
}

export function picnicPose(p:Picnic){
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(0,p.angle,p.incline,'ZYX'))
    .setPosition(p.x,p.y,p.z)
}

export class Loungers {
  root=new T.Group()
  private groups:T.InstancedMesh[]=[]
  private focus=new T.Vector3()
  private transforms=picnics.map(picnicPose)
  private colours=schemes.map(([color])=>new T.Color(color))
  private accents=schemes.map(([,,accent])=>new T.Color(accent))
  constructor(m:Materials){
    this.root.name='Shore seating'
    const close=nearCloth(m,this.focus),far=remoteCloth()
    for(let i=0;i<variations+2;i++){
      const near=i<variations
      const mesh=new T.InstancedMesh(picnicMesh(near?i:i-variations,near),near?close:far,picnics.length)
      mesh.name=near?'Seating '+i:'Distant parasols'
      mesh.frustumCulled=false
      mesh.castShadow=near
      mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if(!near){
        const accent=new T.InstancedBufferAttribute(new Float32Array(3*picnics.length),3)
        mesh.geometry.setAttribute('accent',accent.setUsage(T.DynamicDrawUsage))
        mesh.setColorAt(0,this.colours[0])
        mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
      }
      mesh.count=0
      this.groups.push(mesh)
      this.root.add(mesh)
    }
  }
  update(hero:Pos,q:QualityControl){
    this.focus.set(hero.x,hero.y+1.072,hero.z)
    const near=sq(q.cheap?18:56),far=sq(q.cheap?134:241)
    for(const m of this.groups)m.count=0
    for(const p of picnics){
      const d2=distSq(hero,p)
      if(d2>far||!q.visible(p,p.y+1.15,2.734,q.cheap?0:17))continue
      const m=this.groups[d2<near?p.theme:variations+Number(!hasSecondChair(p.theme))]
      m.setMatrixAt(m.count,this.transforms[p.id])
      if(m.instanceColor){
        m.setColorAt(m.count,this.colours[p.theme])
        const c=this.accents[p.theme]
        m.geometry.attributes.accent.setXYZ(m.count,c.r,c.g,c.b)
      }
      m.count++
    }
    for(const m of this.groups){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor){
        m.instanceColor.needsUpdate=true
        m.geometry.attributes.accent.needsUpdate=true
      }
    }
  }
}
