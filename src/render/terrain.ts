import * as T from 'three'
import { floor, min, Random } from '../core/math'
import { AVES, BRIDGES, CHANNEL_E, CHANNEL_W, crossing, EAST, EAST_SHORE, HALF, NORTH_SHORE, SOUTH_SHORE, STS } from '../world/roads'
import { BEACHPATH, CURB } from '../world/city'
import {beachXs,sandHeight} from '../world/sand'
import type { City } from '../world/city'
import type { Materials } from './materials'
import {makeCourt} from './court'
import { Batch } from './mesh'

const W = 0xffffff
export function makeTerrain(city:City, materials:Materials, track:T.Texture|null=null) {
  const root=new T.Group()
  const asphalt=new Batch(materials.road)
  const sidewalk=new Batch(materials.pavement)
  const edge=new Batch(materials.concrete)
  const grass=new Batch(materials.grass)
  const sand=new Batch(materials.sand)
  const tiles=new Map<number,{markings:Batch;signs:Batch}>()
  const citySigns=new Batch(materials.solid)
  const weathered=new Batch(materials.metal)
  const planks=new Batch(materials.planks)
  const n=STS[0]-HALF,s=STS.at(-1)!+HALF
  const e=AVES.at(-1)!+HALF
  edge.uvScale=2.4
  const slab=(x0:number,z0:number,x1:number,z1:number,top=CURB,curb=true)=>{
    const x=(x1+x0)/2,z=(z1+z0)/2,w=x1-x0,d=z1-z0
    edge.box(x,top-.83,z,w,1.64,d,0xada9a2,0xecece8)
    sidewalk.plane(x,top,z,w,d,W,5.4)
    if(!curb)return
    for(const k of [-1,1]) {
      edge.plane(x+k*(w-.33)*.5,top+.004,z,.33,d,W,1.25)
      edge.plane(x,top+.004,z+k*(d-.33)*.5,w-.66,.33,W,1.25)
    }
  }
  // Island-sized triangles crossed the camera's near plane, writing a
  // slanted depth surface through lane paint, contact decals and even tyres
  // on some rasterizers. Use short road sections and shared junction squares.
  for(const node of city.roads.nodes)asphalt.plane(node.x,0,node.z,HALF*2,HALF*2,W,2.79)
  // Junctions have no preferred axis. Elsewhere interpolate signed lateral
  // distance and distance to either end of the strip, across mesh sections.
  const strip:number[]=new Array(asphalt.count*3).fill(0)
  for(const road of city.roads.roads){
    const length=road.len-HALF*2
    const pieces=Math.ceil(length/24)
    const span=length/pieces
    for(let i=0;i<pieces;i++){
      const offset=(i+.5)*span-length*.5
      if(road.vertical)asphalt.plane(road.x,0,road.z+offset,HALF*2,span,W,2.79)
      else asphalt.plane(road.x+offset,0,road.z,span,HALF*2,W,2.79)
      for(let v=asphalt.count-4;v<asphalt.count;v++){
        const dx=asphalt.pos[v*3]-road.x,dz=asphalt.pos[v*3+2]-road.z
        const along=road.vertical?dz:dx
        strip.push(road.vertical?dx:dz,length*.5+along,length*.5-along)
      }
    }
  }
  for(const b of city.blocks) {
    slab(b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2)
    if(b.park) {
      for(const dx of [-1,1])for(const dz of [-1,1]) {
        grass.plane(b.x+dx*(b.w/4-1),CURB+.012,b.z+dz*(b.d/4-1),b.w*.5-6.5,b.d*.5-6.5,W,2.79)
      }
    }
  }
  slab(-13.5,n,-HALF,s)
  const z=(NORTH_SHORE+SOUTH_SHORE)*.5, length=SOUTH_SHORE-NORTH_SHORE
  for(const mid of [(-35-13.5)/2])grass.plane(mid,.131,z,21.5,length,W,4)
  sidewalk.plane(BEACHPATH,CURB,z,3.5,length,0xe9d7c6,4)
  for(let i=1;i<beachXs.length;i++) {
    const x0=beachXs[i-1],x1=beachXs[i]
    const y0=sandHeight(x0),y1=sandHeight(x1)
    // Kilometre-long triangles can win the depth test through shallow
    // foam at grazing angles. Short spans keep the wet band watertight.
    for(let b=NORTH_SHORE;b<SOUTH_SHORE;b+=112){
      const a=min(SOUTH_SHORE,b+112)
      sand.quad([x0,y0,a],[x1,y1,a],[x1,y1,b],[x0,y0,b],W,x0/3.879,-a/3.879,x1/3.879,-b/3.879)
    }
  }
  for(const [left,right] of [[-13.5,CHANNEL_W],[CHANNEL_E,EAST_SHORE]]) {
    slab(left,NORTH_SHORE,right,n)
    slab(left,s,right,SOUTH_SHORE)
  }
  slab(e,n,EAST_SHORE,s)
  let last=n
  for(const j of BRIDGES) {
    const z=STS[j]
    const rails=new Batch(materials.solid)
    const width=CHANNEL_E-CHANNEL_W
    const x=(CHANNEL_W+CHANNEL_E)/2
    slab(AVES[EAST-1]+HALF,last,CHANNEL_W,z-HALF)
    slab(CHANNEL_E,last,AVES[EAST]-HALF,z-HALF)
    last=z+HALF
    edge.box(x,-.42,z,width,.83,HALF*2+4,0xb8b3a6)
    for(const dir of [-1,1]) {
      const rz=z+dir*(HALF+1.4)
      edge.box(x,0,z+dir*(HALF+1),width,CURB*2,2,0xece1d7)
      edge.box(x,.3,rz,width+6,.45,.5,0xece2d6)
      rails.box(x,.97,rz,width+6,.1,.12,0x45606a)
      rails.box(x,1.21,rz,width+6,.12,.15,0x3a5255)
      for(let rx=CHANNEL_W-3;rx<CHANNEL_E+3;rx+=3.8)rails.box(rx,.84,rz,.12,.8,.12,0x374858)
    }
    rails.finish(root,{cast:false,name:'Guardrails'})
  }
  slab(AVES[EAST-1]+HALF,last,CHANNEL_W,s)
  slab(CHANNEL_E,last,AVES[EAST]-HALF,s)
  const rng=new Random(357515)
  const yellow=0xf7bd32,white=0xf4f1e8
  // Markings are slightly above the tarmac, with polygon offset for long sightlines.
  for(const r of city.roads.roads) {
    const key=floor(r.x/128)*256+floor(r.z/128)
    if(!tiles.has(key))tiles.set(key,{markings:new Batch(materials.lines),signs:new Batch(materials.solid)})
    const {markings,signs}=tiles.get(key)!
    const L=r.len
    const q=L*.5
    for(const m of [markings,signs,weathered])m.frame(r.x,0,r.z,-r.h)
    const l=q-(r.a.signal?crossing.bar+.55:9)
    const t=q-(r.b.signal?crossing.bar+.55:9)
    for(const dir of [-1,1]) {
      markings.plane(dir*.167,.004,(l-t)*.5,.129,l+t,yellow,2.7)
      for(let dz=-t+1;dz<l-2;dz+=8.7) {
        markings.plane(dir*4.78,.004,dz,.112,2.24,white,2.64)
        if(r.vertical || r.bridge) signs.plane(dir*.27,.017,dz,.105,.125,0xefaf2b)
      }
      const node=dir===-1?r.b:r.a
      if(node.signal) {
        for(let k=0;k<14;k++)markings.plane(k*1.05-6.825,.005,dir*(q-crossing.center),.59,crossing.width,white,2.38)
      }
      if(node.signal || node.roads.length===3)markings.plane(-dir*3.68,.006,dir*(q-(node.signal?crossing.bar:9)),6.83,node.signal?crossing.thickness:.35,white,2.38)
      if(!r.bridge) {
        markings.plane(dir*7.8,.005,0,.22,L-16,0x5c5552,1.6)
        markings.plane(dir*7.12,.005,dir*(q-10.7),1.7,.095,0xd1cabb,2.4)
        for(let k=0;k<2;k++) {
          const dz=(q-16)*(k===1?-1:1)
          signs.plane(dir*7.63,.011,dz,.54,.95,0x322e2d)
          for(let t=0;t<7;t++)signs.plane(dir*7.63,.014,dz+(t-3)*.131,.46,.043,0x615d58)
        }
      }
    }
    if(!r.bridge) {
      const dz=rng.range(-q+17,q-17)
      const x=rng.pick([-1.1,1.06,3.92,-4.05])
      signs.tube([x,.004,dz],[x,.016,dz],.359,0x383838,10)
      signs.tube([x,.016,dz],[x,.02,dz],.324,0x53504e,10)
      for(let i=-2;i<3;i++)signs.plane(x,.021,dz+i*.09,.41,.023,0x393938)
    }
  }
  for (const j of [3,6,9]) {
    const z=STS[j]
    for (const dir of [-1,1]) {
      const x=j===6?-27:-20
      citySigns.box(x,.19,z+dir*.12,4,.08,.15,0xc9ba99)
    }
  }
  asphalt.finish(root,{cast:false,name:'Asphalt'})!.geometry.setAttribute('strip',new T.Float32BufferAttribute(strip,3))
  sidewalk.finish(root,{cast:false,name:'Sidewalks'})
  edge.finish(root,{cast:false,name:'Kerbs'})
  grass.finish(root,{cast:false,name:'Grass'})
  sand.finish(root,{cast:false,name:'Beach'})
  citySigns.finish(root,{cast:false,name:'Path markings'})
  for(const {markings,signs} of tiles.values()){
    markings.finish(root,{cast:false,name:'Road paint'})
    signs.finish(root,{cast:false,name:'Infrastructure'})
  }
  weathered.finish(root)
  planks.finish(root)
  makeCourt(root,materials,track)
  root.children.forEach(child=>{
    if(!(child instanceof T.Mesh))return
    child.geometry.computeBoundingSphere()
    child.renderOrder=child.name==='Asphalt'?13:child.name==='Sidewalks'?11:child.name==='Kerbs'?12:9
  })
  return root
}
