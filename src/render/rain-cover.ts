import * as T from 'three'
import {abs,clamp,max} from '../core/math'
import type {Point,Rect} from '../core/math'
import type {City} from '../world/city'
import {onSand,parasol,picnics} from '../world/leisure'
import {canopy,canopyY,hut,pearlPosts} from '../world/pearl'
import {marlin} from '../world/marlin'
import {DECK_Y,shops} from '../world/pier'
import {floorPlan,shop} from '../world/sunstop'
import {awning,orlaId} from '../world/orla'
import {shopPlan} from './storefronts'

interface Roof extends Rect {top:number}

// Use the same building lots and protected entrances as the city. Model the
// envelope of a row of fabric shades, including the small gaps between bays.
function roofs(city:City){
  const result:Roof[]=[
    {...floorPlan,x:32.7,w:19.04,d:23.56,top:4.94},
    {...shop.pump,w:8.72,d:17.88,top:5.11},
    {...marlin.building,top:marlin.building.h+.22},
    {x:204.83,z:99,w:1.89,d:marlin.building.d+.3,top:5.12},
  ]
  // Split the sloped lookout roof into narrow bands. The open staircase
  // and seaward edge of the deck should still get wet.
  const bands=8,w=(canopy.right-canopy.left+.166)/bands
  for(const p of pearlPosts)for(let i=0;i<bands;i++){
    const start=canopy.left-.083+i*w
    result.push({x:p.x+start+w*.5,z:p.z+hut.z,w,d:canopy.reach*2+.079,top:canopyY(start)+.06})
  }
  for(const p of picnics){
    const top=p.y+parasol.top
    const {x,z}=onSand(p,0,0,parasol.rim)
    // A short stack of chords leaves the corners open to rain.
    for(const k of [-2,-1,0,1,2]){
      const d=parasol.radius*.381
      const w=2*Math.sqrt(parasol.radius**2-((abs(k)+.34)*d)**2)
      result.push({x,z:z+k*d,w,d,top:top-.204*abs(k)})
    }
  }
  for(const p of shops){
    result.push({...p,w:p.w+.49,d:p.d+.38,top:DECK_Y+4.07})
    result.push({...p,z:p.z+p.front*(p.d/2+.49),d:1.51,top:DECK_Y+3.43})
  }
  for(const b of city.buildings){
    if(b.id===orlaId){
      // R8 cover stores quarter metres. Keep the tower height from wrapping.
      result.push({...b,top:Math.min(255/4,b.h)},{...awning,top:awning.high})
      continue
    }
    const {x,z,w,d,face,style,block}=b
    const front=x+face*w*.5
    if(style==='villa'){
      result.push({x:front+face*.79,z,w:1.58,d:3.73,top:3.21})
    }else if(style==='dock'){
      for(const side of [-1,1])for(const end of [-1,1]){
        result.push({x:x+side*(w*.5+.59),z:z+end*d*.245,w:1.18,d:d*.33+.88,top:4.43})
      }
    }else{
      const {width,canopy,shop,door,bay}=shopPlan(b,d)
      const shade=canopy?(shop.type==='hotel'?1.49:1.06):shop.type==='surf'?1.42:2.28
      const entrance=canopy?2.16:1.61
      const top=canopy?3.36:3.8
      result.push({x:front+face*shade/2,z,w:shade,d:width,top})
      result.push({x:front+face*entrance/2,z:z-face*door,w:entrance,d:bay,top:3.75})
      for(const end of [-1,1]){
        const edge=z+end*d/2
        if(abs(edge-block.z)<block.d*.5-10)continue
        const depth=max(shade,entrance)
        result.push({x,z:edge+end*depth/2,w:w-1.48,d:depth,top})
      }
    }
  }
  return result
}

// A local, nearest-filtered roof height field in quarter metres. Snap the
// window to a 16 m grid, with hysteresis to avoid repeated uploads at a boundary.
export const coverSize=96
const scale=4,side=coverSize*scale
export class RainCover {
  private data=new Uint8Array(side*side)
  private list:Roof[]
  readonly texture=new T.DataTexture(this.data,side,side,T.RedFormat)
  readonly center=new T.Vector2(Infinity,Infinity)
  constructor(city:City){
    this.list=roofs(city)
    this.texture.name='Shelter heights'
  }
  heightAt(p:Point){
    const i=Math.floor((p.x-this.center.x)*scale+side/2)
    const j=Math.floor((p.z-this.center.y)*scale+side/2)
    if(i<0||i>=side||j<0||j>=side)return 0
    return this.data[i+j*side]/scale
  }
  update(p:Point){
    if(abs(p.x-this.center.x)<14&&abs(p.z-this.center.y)<14)return
    const x=Math.round(p.x/16)*16,z=Math.round(p.z/16)*16
    this.center.set(x,z)
    this.data.fill(0)
    for(const r of this.list){
      const dx=r.x-x,dz=r.z-z
      if(abs(dx)>coverSize/2+r.w/2||abs(dz)>coverSize/2+r.d/2)continue
      const i=Math.floor(clamp((dx-r.w/2)*scale+side/2,0,side))
      const j=Math.ceil(clamp((dx+r.w/2)*scale+side/2,0,side))
      const k=Math.floor(clamp((dz-r.d/2)*scale+side/2,0,side))
      const l=Math.ceil(clamp((dz+r.d/2)*scale+side/2,0,side))
      const h=Math.ceil(r.top*scale)
      for(let a=k;a<l;a++)for(let b=a*side+i;b<a*side+j;b++){
        this.data[b]=max(this.data[b],h)
      }
    }
    this.texture.needsUpdate=true
  }
}
