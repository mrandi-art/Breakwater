import * as T from 'three'
import {abs,clamp,cos,distSq,inside,PI,Random,sin,sq,TAU} from '../core/math'
import type {Point,Rect} from '../core/math'
import type {Game} from '../sim/game'
import {BEACHPATH,CURB} from '../world/city'
import type {City} from '../world/city'
import {NORTH_SHORE,SOUTH_SHORE} from '../world/roads'
import {Grid} from '../world/spatial'
import {court} from '../world/court'
import {onTrack} from '../world/cut-through'
import {inYard} from '../world/pomelo'
import {airfieldFloor} from '../world/airfields'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {Batch,shade} from './mesh'
import type {Tint} from './mesh'

type Bed='lawn'|'oats'|'grate'
interface Plot extends Rect {kind:Bed;y:number;h:number;angle:number;tint:number}
const sizes={lawn:416,oats:208,grate:64}

// The painted lawn and its geometry use the same boundaries. Split around
// the paved promenade and sports court before scattering any plants.
export function grassAreas(city:City){
  const areas:Array<Rect & {y:number}>=[]
  for(const b of city.parks)for(const dx of [-1,1])for(const dz of [-1,1]){
    areas.push({x:b.x+dx*(b.w/4-1),z:b.z+dz*(b.d/4-1),w:b.w*.5-6.5,d:b.d*.5-6.5,y:CURB+.012})
  }
  const coast=(x0:number,x1:number,z0:number,z1:number)=>{
    areas.push({x:(x0+x1)*.5,z:(z0+z1)*.5,w:x1-x0,d:z1-z0,y:.131})
  }
  coast(-35,BEACHPATH-1.75,NORTH_SHORE,SOUTH_SHORE)
  coast(BEACHPATH+1.75,-13.5,NORTH_SHORE,court.z-court.d*.5)
  coast(BEACHPATH+1.75,-13.5,court.z+court.d*.5,SOUTH_SHORE)
  return areas
}
function available(p:Point){
  return !onTrack(p)&&!inYard(p)&&airfieldFloor(p)===undefined
}

export function planting(city:City){
  const r=new Random(659128),beds=new Grid<Plot>(18)
  const areas=grassAreas(city)
  // Two metre tufts share one draw. Keep the seed local to decoration,
  // independent of street traffic, tree generation and game randomness.
  for(const area of areas){
    const cols=Math.ceil(area.w/2.38),rows=Math.ceil(area.d/2.38)
    const w=area.w/cols,d=area.d/rows
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=area.x-area.w*.5+w*(i+.5),z=area.z-area.d*.5+d*(j+.5)
      if(!available({x,z})||!available({x:x-w/2,z:z-d/2})||!available({x:x+w/2,z:z+d/2})||
        !available({x:x+w/2,z:z-d/2})||!available({x:x-w/2,z:z+d/2}))continue
      const growth=.91+.23*sin(x*1.84+z*.345)+.17*cos(z*.96-x*.157)
      beds.add({x,z,w,d,y:area.y-.003,h:growth*r.range(.76,1.25),kind:'lawn',angle:r.int(0,3)*PI*.5,
        tint:r.pick([0xd1daac,0xc8d997,0xf8deb6,0xe1e7c5,0xfffaec])})
    }
  }
  // Discontinuous sea oats along the sand edge leave frequent bare openings.
  for(let z=NORTH_SHORE+2;z<SOUTH_SHORE-2;z+=r.range(.39,1.06)){
    const band=sin(z*.328)+.57*sin(z*.81)+.42*sin(z*.107)
    if(band<-.29)continue
    for(let i=0;i<(band>1?2:1);i++){
      const p={x:r.range(-34.73,-33.6)+i*.47,z:z+r.range(-.24,.24)}
      if(!available(p))continue
      const scale=r.range(.71,1.17)
      beds.add({...p,w:scale,d:scale,y:.124,h:r.range(.72,1.13),kind:'oats',angle:r.next()*TAU,
        tint:r.pick([0xe7cf91,0xe4d87b,0xf7f1d4,0xe6eea6])})
    }
  }
  for(const tree of city.trees){
    const {x,z}=tree
    if(city.surface(tree)==='concrete'&&city.ground(tree)===CURB&&!inside(tree,court,1)){
      const side=tree.kind==='palm'?1.39:1.55
      beds.add({x,z,w:side,d:side,y:CURB+.002,h:1,kind:'grate',angle:0,tint:0xffffff})
    }else if(city.surface(tree)==='grass'){
      for(let i=0;i<6;i++){
        const a=i*TAU/6+r.range(-.36,.36),size=r.range(.42,.68)
        const q={x:x+.67*cos(a),z:z+.67*sin(a)}
        if(!available(q)||inside(q,court,.54)||abs(q.x-BEACHPATH)<2.35)continue
        const area=areas.find(lawn=>inside(q,lawn,-.51))
        if(!area)continue
        beds.add({...q,w:size,d:size,y:area.y-.004,h:r.range(.39,.72),kind:'oats',angle:a,
          tint:r.pick([0x82b470,0xa4b561,0x91ad79])})
      }
    }
  }
  return beds
}

// Curved, folded blades with shaded bases. UV.x gives each vertex its bend
// weight. Split tips and golden seed heads are real triangles from any angle.
export function blades(tall:boolean){
  const b=new Batch(),r=new Random(tall?881:9725)
  const blade=(x:number,z:number,a:number,w:number,h:number,reach:number,colour:Tint,seed:boolean)=>{
    const dx=cos(a),dz=sin(a),tip=shade(colour,r.range(1.05,1.52)),root=shade(colour,.18)
    function vertex(t:number,cross:number,tint:Tint){
      const u=reach*t*t,v=cross*w
      const y=h*t*(1.23-.23*t)
      const nx=.29*dx+.41*dz*cross,nz=.29*dz-.41*dx*cross
      const scale=1/Math.sqrt(nx*nx+nz*nz+1)
      return b.vertex(x+dx*u+dz*v,y,z+dz*u-dx*v,nx*scale,scale,nz*scale,tint,t,0)
    }
    const j=vertex(0,-1,root)
    vertex(0,1,root)
    if(tall){
      vertex(.59,-.61,colour);vertex(.59,.61,colour);vertex(1,0,tip)
      b.idx.push(j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4)
    }else{
      vertex(1,0,tip)
      b.idx.push(j,j+1,j+2)
    }
    if(seed){
      const start=vertex(.79,0,0xa0763f)
      vertex(.925,-3.8,0xd5a563);vertex(.915,3.8,0xf4d794);vertex(1.06,0,0xfff1b9)
      b.idx.push(start,start+1,start+2,start+1,start+3,start+2)
    }
  }
  for(let k=0;k<(tall?5:48);k++){
    const x=r.range(-.438,.438),z=r.range(-.438,.438),a=r.next()*TAU
    const h=r.range(.064,.139)
    for(let j=0;j<(tall?16:5);j++){
      const seed=tall&&j===0,angle=a+2.39996*j
      const tone=r.pick(tall?[0x8caa42,0xbed075,0x8e9c4b,0xc5bd76]:[0x79a040,0x779632,0x99b240,0xb7bd51])
      const length=seed?r.range(.54,.83):tall?r.range(.18,.55):h*r.range(.56,1.16)
      const width=seed?.004:tall?r.range(.008,.018):r.range(.002,.0057)
      const reach=seed?.16:tall?r.range(.054,.344):r.range(.006,.04)
      blade(x+.027*cos(angle),z+.027*sin(angle),angle,width,length,reach,tone,seed)
    }
  }
  return b.geometry()
}

function bladeMaterial(m:Materials,step:T.Vector4,track:T.Vector3){
  const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  leaf.customProgramCacheKey=()=> 'Sea oats'
  leaf.onBeforeCompile=s=>{
    s.uniforms.plantTime=m.time
    s.uniforms.storm=m.wet
    s.uniforms.stepCentre={value:step}
    s.uniforms.track={value:track}
    s.vertexShader=`
      uniform float plantTime,storm;
      uniform vec4 stepCentre;
      uniform vec3 track;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(dot(origin.xz,vec2(.74,.27))-plantTime*2.4);
      float flick=sin(dot(origin.xz,vec2(3.6,-1.176))-plantTime*5.31);
      // Press down under a shoe or vehicle footprint. As the capsule moves
      // past the stems, bend the tips outwards and spring back into the wind.
      vec2 delta=origin.xz-stepCentre.xy;
      delta-=track.xy*clamp(dot(delta,track.xy),-track.z,track.z);
      float height=abs(stepCentre.z-instanceMatrix[3].y);
      float pressure=(1.-smoothstep(stepCentre.w*.36,stepCentre.w+.25,length(delta)))
        *(1.-smoothstep(.21,.78,height));
      float wind=(.28+.67*gust+.22*flick)*(.17+.31*storm);
      vec2 offset=(vec2(.96,.28)*wind+.79*delta*pressure/max(.17,length(delta)))*uv.x*position.y;
      vec2 xAxis=instanceMatrix[0].xz,zAxis=instanceMatrix[2].xz;
      transformed.x+=dot(offset,xAxis)/dot(xAxis,xAxis);
      transformed.z+=dot(offset,zAxis)/dot(zAxis,zAxis);
      transformed.y*=1.-.89*pressure-.095*abs(wind)*uv.x;
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `)
  }
  m.fireLights.receive(leaf)
  return leaf
}

export function treeGrate(){
  const b=new Batch(),r=new Random(9113)
  b.plane(0,.002,0,1,1,0x282522)
  for(const sign of [-1,1]){
    b.box(0,.006,sign*.479,1,.008,.042,0x5f6664,0x818581)
    b.box(sign*.479,.006,0,.042,.008,.918,0x5f6664,0x818581)
    for(const s of [-1,1]){
      b.tube([sign*.443,.006,s*.443],[sign*.443,.011,s*.443],.013,0x8a8172,6)
    }
  }
  for(let i=0;i<64;i++){
    const angle=i*TAU/64,dx=cos(angle),dz=sin(angle)
    const outer=.455/Math.max(abs(dx),abs(dz))
    const tooth=(a:number,d:number)=>[cos(a)*d,.009,sin(a)*d] as [number,number,number]
    const tone=shade(0x636b69,r.range(.76,1.15))
    b.quad(tooth(angle-.028,.298),tooth(angle+.028,.298),tooth(angle+.028,outer),tooth(angle-.028,outer),tone)
  }
  b.tube([0,.002,0],[0,.006,0],.297,0x4b3526,24)
  // Flat bands sit above the slots. Avoid hundreds of hidden torus faces.
  for(const radius of [.298,.411]){
    const point=(i:number,k:number)=>[cos(i*TAU/32)*(radius+k),.011,sin(i*TAU/32)*(radius+k)] as [number,number,number]
    for(let j=0;j<32;j++)b.quad(point(j,-.007),point(j+1,-.007),point(j+1,.007),point(j,.007),0x838179)
  }
  for(let i=0;i<26;i++){
    const a=i*2.4,d=r.range(.215,.28)
    b.plane(cos(a)*d,.008,sin(a)*d,r.range(.014,.062),r.range(.009,.026),r.pick([0x2e251e,0x80543c,0x604a2b]))
  }
  return b.geometry()
}

export class GroundCover{
  readonly root=new T.Group()
  private beds:Grid<Plot>
  private meshes:Record<Bed,T.InstancedMesh>
  private matrix=new T.Matrix4()
  private scale=new T.Vector3()
  private tint=new T.Color()
  private visible:Plot[]=[]
  private mobile=matchMedia('(pointer:coarse)').matches
  private step=new T.Vector4()
  private track=new T.Vector3()
  constructor(city:City,m:Materials){
    this.beds=planting(city)
    const plant=bladeMaterial(m,this.step,this.track)
    const instance=(kind:Bed,geo:T.BufferGeometry,material:T.Material)=>{
      const mesh=new T.InstancedMesh(geo,material,sizes[kind])
      mesh.frustumCulled=false
      mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,this.tint)
      mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
      mesh.count=0
      mesh.name=kind
      this.root.add(mesh)
      return mesh
    }
    this.meshes={lawn:instance('lawn',blades(false),plant),oats:instance('oats',blades(true),plant),grate:instance('grate',treeGrate(),m.detail)}
  }
  update(g:Game,q:QualityControl){
    const {p,ride}=g
    this.step.set(p.x,p.z,p.y,ride?ride.model.width*.5+.14:.35)
    this.track.set(sin(p.h),-cos(p.h),ride?(ride.model.length-ride.model.width)*.5:0)
    const {lawn,oats,grate}=this.meshes
    lawn.count=oats.count=grate.count=0
    const reach=q.cheap?14:q.level==='performance'?(this.mobile?18:23):q.level==='balanced'?36:46
    const close=reach*.51
    const beds=this.beds.query(p.x,p.z,reach*2,reach*2,this.visible)
    for(const b of beds){
      const d2=distSq(p,b),range=b.kind==='lawn'?close:reach
      if(d2>sq(range)||!q.visible(b,b.y+.29,1.89))continue
      const mesh=this.meshes[b.kind],i=mesh.count
      if(i>=mesh.instanceMatrix.count)continue
      const fade=b.kind==='grate'?1:clamp((1-d2/sq(range))*2.91,.005,1)
      const matrix=this.matrix.makeRotationY(b.angle)
      const swap=b.kind==='lawn'&&abs(matrix.elements[0])<.5
      matrix.scale(this.scale.set(swap?b.d:b.w,b.h*fade,swap?b.w:b.d)).setPosition(b.x,b.y,b.z)
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,this.tint.setHex(b.tint))
      mesh.count++
    }
    for(const mesh of [lawn,oats,grate]){
      mesh.visible=mesh.count>0
      if(mesh.visible)for(const a of [mesh.instanceMatrix,mesh.instanceColor!]){
        a.clearUpdateRanges()
        a.addUpdateRange(0,mesh.count*a.itemSize)
        a.needsUpdate=true
      }
    }
  }
}
