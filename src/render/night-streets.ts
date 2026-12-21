import * as T from 'three'
import {abs,clamp,cos,floor,min,sin,smooth} from '../core/math'
import type {Point} from '../core/math'
import type {City} from '../world/city'
import {AVES,EAST} from '../world/roads'
import type {StreetLamp} from '../world/street'
import {atOrla,entryWidth,orlaId} from '../world/orla'
import {shopPlan} from './storefronts'

export type Tone=readonly [number,number,number]
const pier:Tone=[1,.55,.21],bridge:Tone=[.62,.846,1],city:Tone=[.897,.86,.745]
const strip:Tone=[1,.691,.376],villa:Tone=[1,.486,.215]

export function lampTone(lamp:StreetLamp){
  if(lamp.style==='park')return pier
  if(lamp.style==='bridge')return bridge
  if(lamp.x<20)return strip
  return lamp.x>=AVES[EAST]-12?city:villa
}

// Recessed lights use the very same lintel width, canopy depth and door
// offset as the two small light strips in storefronts.ts.
interface Entrance extends Point {
  tone:Tone
  face:number
  span:number
}
const lobby:Tone=[.248,.864,1],recordShop:Tone=[1,.216,.374],cafe:Tone=[1,.59,.279]
const entries=new WeakMap<City,Entrance[]>()
export function entranceLights(city:City){
  const known=entries.get(city)
  if(known)return known
  const list:Entrance[]=[]
  for(const b of city.buildings){
    if(b.style==='villa'||b.style==='dock')continue
    if(b.id===orlaId){
      list.push({...atOrla(0,.283),tone:cafe,face:b.face,span:entryWidth/2})
      continue
    }
    const {door,bay,canopy,shop}=shopPlan(b,b.d)
    const tone=shop.type==='hotel'||shop.type==='surf'?lobby:
      shop.type==='music'||shop.type==='gelato'?recordShop:cafe
    const x=b.x+b.face*(b.w*.5+(canopy?2.16:1.61)*.56)
    const z=b.z-b.face*door
    list.push({x,z,tone,face:b.face,span:min(bay-.07,5.21)*.337})
  }
  entries.set(city,list)
  return list
}

/** A static, linear-light map, with one sample every two metres in the
 * same space as the baked light field. Each fixture aims a little past its
 * arm. A longer pool along the street leaves gaps between successive lights.
 * Alpha carries the brighter part directly beneath the fixture. */
export function streetLighting(city:City,disabled?:ReadonlySet<StreetLamp>,reuse?:T.DataTexture|null){
  const n=672,bytes=reuse?reuse.image.data as Uint8Array:new Uint8Array(n*n*4)
  if(reuse)bytes.fill(0)
  function light(p:Point,rx:number,rz:number,tone:Tone,gain:number,core:boolean){
    const u=(p.x+144)*.5-.5,v=(p.z+634)*.5-.5
    const left=Math.max(0,floor(u-rx*.5)),right=min(n-1,Math.ceil(u+rx*.5))
    const top=Math.max(0,floor(v-rz*.5)),bottom=min(n-1,Math.ceil(v+rz*.5))
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const dx=2*(i-u)/rx,dz=2*(j-v)/rz,r2=dx*dx+dz*dz
      if(r2>=1)continue
      const power=gain*(1-smooth(.14,1,r2))/(1+5.26*r2)
      const k=(i+n*j)*4
      for(let c=0;c<3;c++)bytes[k+c]=Math.round(min(255,bytes[k+c]+power*tone[c]*255))
      if(core)bytes[k+3]=Math.round(clamp(bytes[k+3]/255+power*power)*255)
    }
  }
  for(const lamp of city.furniture.lights){
    if(disabled?.has(lamp))continue
    const h=lamp.height,s=sin(lamp.h),c=cos(lamp.h)
    const p={x:lamp.bulb.x+s*h*.174,z:lamp.bulb.z-c*h*.174}
    const across=h*1.81,along=h*2.38
    const gain=lamp.style==='park'?.73:lamp.x<20?.91:lamp.x>=AVES[EAST]-12?.776:.642
    light(p,abs(s)>.5?across:along,abs(s)>.5?along:across,lampTone(lamp),gain,true)
  }
  for(const p of entranceLights(city)){
    const beach=p.x<40
    light({x:p.x+p.face*1.81,z:p.z},beach?10.5:7.8,5.64,p.tone,beach?.79:.428,false)
  }
  const map=reuse??new T.DataTexture(bytes,n,n)
  map.name='Street and shop lighting'
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export const streetShader=`
  if(nightLight>.001){
    vec4 street=texture2D(streetField,uvGround);
    float baked=1.-lighting.b;
    vec3 warm=vec3(.66,.404,.219)*baked*baked;
    vec3 poolLight=street.rgb*(1.72+.44*street.a);
    vec3 gleam=street.rgb*roadWet*(.012+.027*street.a);
    outgoingLight+=nightLight*(diffuseColor.rgb*(warm+poolLight)+gleam);
  }`
