import {abs,clamp,floor,max,min,mix} from '../core/math'
import type {Point,Pos,Rect} from '../core/math'
import type {City} from './city'
import {beachLevel} from './sand'
import {traceBox} from './spatial'
import type {Solid} from './spatial'

export interface Post extends Point {
  number:number
  name:string
  colour:number
  trim:number
  roof:number
}

const post=(number:number,z:number,name:string,colour:number,trim:number,roof:number):Post=>
  ({x:-50,z,number,name,colour,trim,roof})
export const pearlPosts=[
  post(1,-466,'North Point',0x3cbeba,0x184457,0xefb448),
  post(2,-321,'Tern Bay',0xf6bd50,0x256761,0x3ab5ab),
  post(3,-112,'Lido',0x3886b2,0x16384e,0xf38d5b),
  post(4,6,'Salt Gardens',0xd8678c,0x18445b,0x5ac3ca),
  post(5,100,'Pearl Beach',0xeb6451,0x195064,0x43c1b3),
  post(6,237,'Conch Cove',0x3eb7ae,0x30495c,0xf79b55),
  post(7,402,'Rose Rocks',0xf08b5c,0x553952,0xf4c856),
  post(8,563,'South Point',0x73baca,0x16495f,0xdeb763)
]
export {beachLevel}
export const steps=11,rise=.166,tread=.415
export const deckLevel=beachLevel+steps*rise
export const platform:Rect={x:0,z:0,w:7.08,d:6.58}
export const hut:Rect={x:.69,z:-.821,w:4.01,d:3.415}
export const canopy={left:-3.09,right:3.245,reach:2.271,slope:.119,top:deckLevel+3.14}
export const canopyY=(x:number)=>canopy.top-canopy.slope*x
export const stairway:Rect={x:platform.w/2+steps*tread/2,z:2.041,w:steps*tread,d:2.086}
export const stairEnd=platform.w/2+steps*tread
export const treadX=(k:number)=>stairEnd-(k+.5)*tread
export const treadY=(k:number)=>beachLevel+(k+1)*rise
export const lookout=(p:Post)=>({x:p.x-2.49,z:p.z,y:deckLevel})
export const entrance=(p:Post)=>({x:p.x+stairEnd+.73,z:p.z+stairway.z})

export function postAt(p:Point){
  if(p.x<pearlPosts[0].x-platform.w*.5||p.x>pearlPosts[0].x+stairEnd)return
  for(const a of pearlPosts)if(abs(p.z-a.z)<=platform.d*.5)return a
}

/** Deck and steps are solid all the way down. Their closed storage bays
 * cannot be entered from the side. Sample the same tread on foot and in
 * the foot solver, camera, falls and standing contact shadows. */
export function postFloor(p:Point){
  const post=postAt(p)
  if(!post)return
  const x=p.x-post.x,z=p.z-post.z
  if(x<=platform.w*.5)return deckLevel
  if(abs(z-stairway.z)>stairway.d*.5)return
  return treadY(clamp(floor((stairEnd-x)/tread),0,steps-1))
}

export function barriers(post:Post){
  const out:Solid[]=[]
  const add=(x:number,z:number,w:number,d:number,top:number,type:Solid['type']='rail',bottom?:number)=>{
    out.push({x:x+post.x,z:z+post.z,w,d,top,type,bottom})
  }
  add(0,0,platform.w,platform.d,deckLevel,'wall')
  add(hut.x,hut.z,hut.w,hut.d,deckLevel+3.162,'wall',deckLevel-.06)
  for(const d of [-1,1])add(-2.81,hut.z+d*1.97,.135,.135,deckLevel+3.28,'prop',deckLevel)
  const half=platform.w*.5,side=platform.d*.5
  const height=deckLevel+1.028
  for(const d of [-1,1])add(0,d*(side-.064),platform.w,.128,height)
  add(-half+.064,0,.128,platform.d,height)
  const rail=stairway.z-stairway.d*.5
  add(half-.064,(rail-side)*.5,.128,rail+side,height)
  for(let k=0;k<steps;k++){
    const x=treadX(k),y=treadY(k)
    out.push({x:post.x+x,z:post.z+stairway.z,w:tread,d:stairway.d,top:y,type:'prop',riser:true})
    for(const d of [-1,1])add(x,stairway.z+d*stairway.d*.5,tread,.125,y+1.02)
  }
  for(const d of [-1,1])add(stairEnd+.128,stairway.z+d*.777,.18,.18,1.09,'bollard')
  return out
}

/** Limit a camera boom where it would pass through the pitched canopy.
 * Shear the two endpoints into roof coordinates so the ceiling is flat. */
export function clipCanopy(a:Pos,b:Pos,r:number){
  if(min(a.x,b.x)>-46+r||max(a.x,b.x)<-54-r||max(a.y,b.y)<deckLevel+2.42-r)return 1
  const {left,right,reach}=canopy
  for(const p of pearlPosts){
    const z=p.z+hut.z
    if(min(a.z,b.z)>z+reach+r||max(a.z,b.z)<z-reach-r)continue
    const h0=a.y-canopyY(a.x-p.x),h1=b.y-canopyY(b.x-p.x)
    const low=-.273-r,high=.061+r
    if(max(h0,h1)<low||min(h0,h1)>high)continue
    const t=h0<low?(low-h0)/(h1-h0):h0>high?(high-h0)/(h1-h0):0
    const start={x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)}
    const slab={x:p.x+(left+right)*.5,z,w:right-left+.165,d:2*reach+.079}
    const k=mix(t,1,traceBox(start,b,slab,r))
    const height=mix(h0,h1,k)
    if(height>=low-1e-5&&height<=high+1e-5)return k
  }
  return 1
}

export function installPosts(city:City){
  for(const p of pearlPosts)for(const s of barriers(p))city.solid(s)
}
