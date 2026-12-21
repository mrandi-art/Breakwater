import {abs,clamp,cos,dist,distSq,max,PI,sin,translate} from '../core/math'
import type {Point,Pose} from '../core/math'
import {pearlPosts} from './pearl'
import {deck,walk} from './pier'
import {WEST_SHORE,NORTH_SHORE,SOUTH_SHORE} from './roads'
import {circleVsSolid,traceBox} from './spatial'
import type {Hit,Solid} from './spatial'
import {waterHeight} from './tides'

/** The return points lie just past the break. A rider can pass Lido Pier
 * on the ocean side, with space between its end and the buoy line. */
export const surfLimits={west:WEST_SHORE-117,east:WEST_SHORE-1.48,north:NORTH_SHORE-42,south:SOUTH_SHORE+42}
export const boardDocks=pearlPosts.map((p,i)=>({
  id:i,x:WEST_SHORE-3.5,z:p.z+1.84,h:-PI/2,post:p.number,name:p.name,colour:p.colour,trim:p.trim
}))
export type Dock=typeof boardDocks[number]
export const surfRails:Solid[]=[deck,walk].map(rect=>({...rect,type:'wall',top:3}))
export const floats:Point[]=[]
const {west,east,north,south}=surfLimits
for(let z=north;z<south;z+=32)floats.push({x:west,z})
for(let x=west;x<east;x+=24)for(const z of [north,south]){
  if(!floats.some(p=>distSq(p,{x,z})<100))floats.push({x,z})
}

export function wallContact(p:Point):Hit|null{
  if(p.x>east)return {nx:-1,nz:0,depth:p.x-east}
  if(p.x<west)return {nx:1,nz:0,depth:west-p.x}
  if(p.z<north)return {nx:0,nz:1,depth:north-p.z}
  if(p.z>south)return {nx:0,nz:-1,depth:p.z-south}
  for(const r of surfRails){
    const hit=circleVsSolid(p,1.39,r)
    if(hit&&hit.depth>1e-7)return hit
  }
  return null
}

export function boardSurface(p:Pose,time:number,rain:number){
  const center=waterHeight(p,time,rain)
  const bow=waterHeight(translate(p,p.h,.886),time,rain)
  const tail=waterHeight(translate(p,p.h,-.886),time,rain)
  const port=waterHeight(translate(p,p.h,0,-.368),time,rain)
  const star=waterHeight(translate(p,p.h,0,.368),time,rain)
  return {y:center+.142,pitch:clamp(Math.atan((bow-tail)/1.772),-.29,.29),
    roll:clamp(Math.atan((star-port)/.736),-.33,.33)}
}

/** Lean towards the open water near an edge. Only the normal component
 * bounces. A glancing collision preserves speed along the tangent. */
export function deflect(v:{vx:number;vz:number},hit:Hit){
  const along=v.vx*hit.nx+v.vz*hit.nz
  if(along>=0)return 0
  v.vx-=along*hit.nx*1.31
  v.vz-=along*hit.nz*1.31
  return -along
}

export function edgeWarning(p:Pose){
  const dx=sin(p.h),dz=-cos(p.h)
  if(dx<-.16&&p.x<west+31)return 'Buoy line'
  if(dx>.16&&p.x>east-23)return 'Shallows'
  if(dz<-.16&&p.z<north+31||dz>.16&&p.z>south-31)return 'Buoy line'
  if(abs(p.z-deck.z)<48)for(const s of surfRails){
    if(circleVsSolid(translate(p,p.h,6),7,s))return 'Lido Pier'
  }
  return ''
}

/** With a centred stick, round the end of a buoy line instead of sitting
 * nose-first against it. A steering input always takes over. */
export function coastAssist(b:Pose,speed:number){
  const range=4+1.31*speed,x=sin(b.h),z=-cos(b.h)
  let risk=0,bias=0
  function consider(nx:number,nz:number,metres:number){
    const facing=-x*nx-z*nz
    if(facing<.0001||metres>range*max(.41,facing))return
    const urgency=(1-metres/range)*.65+facing
    if(urgency<=risk)return
    const side=nz*x-nx*z
    // At a corner, prefer open water to the nearest tangent.
    const over=cos(b.h)*((east+west)*.5-b.x)+x*((north+south)*.5-b.z)
    const turn=abs(side)<.14?over:side
    risk=urgency
    bias=(turn<0?-1:1)*clamp(facing*2.78,.27,1)
  }
  consider(1,0,b.x-west)
  consider(-1,0,east-b.x)
  consider(0,1,b.z-north)
  consider(0,-1,south-b.z)
  if(abs(b.z-deck.z)<range+36)for(const r of surfRails){
    const h=circleVsSolid(b,range+1.39,r)
    if(h)consider(h.nx,h.nz,range-h.depth)
  }
  return bias
}

/** Route between flags around the outside corners of Lido Pier. Never
 * divert a person in open water onto the street network. */
const escape=6
const northTurn=deck.z-deck.d*.5-escape,southTurn=deck.z+deck.d*.5+escape
const seaTurn=deck.x-deck.w*.5-escape,inshore=deck.x+deck.w*.5+escape
const turns=[northTurn,southTurn].flatMap(z=>[{x:seaTurn,z},{x:inshore,z}])
export function waterRoute(from:Point,to:Point){
  const start={x:from.x,z:from.z}
  const clear=(a:Point,b:Point)=>surfRails.every(r=>traceBox(a,b,r,1.38)>=1)
  if(clear(start,to))return [start,to]
  const nodes=[start,to,...turns]
  const score=nodes.map(()=>Infinity),parent=nodes.map(()=>-1),done=new Set<number>()
  score[0]=0
  for(;;){
    let k=-1
    for(let i=0;i<nodes.length;i++)if(!done.has(i)&&score[i]<(k<0?Infinity:score[k]))k=i
    if(k===1||k===-1)break
    done.add(k)
    for(let j=1;j<nodes.length;j++){
      if(done.has(j))continue
      const cost=score[k]+dist(nodes[k],nodes[j])
      if(cost<score[j]&&clear(nodes[k],nodes[j])){
        parent[j]=k
        score[j]=cost
      }
    }
  }
  if(parent[1]===-1)return [start,to]
  const path:Point[]=[]
  for(let i=1;i>=0;i=parent[i])path.unshift(nodes[i])
  return path
}
