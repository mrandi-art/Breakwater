import {abs,clamp,cos,distSq,max,min,mix,sin,sq,translate} from '../../core/math'
import type {Pos} from '../../core/math'
import type {Game} from '../game'
import type {Vehicle} from '../vehicle'
import type {Actor} from './ragdoll'

export interface Sight extends Pos {pitch:number}
export type Surface='air'|'street'|'scenery'|'car'|'officer'|'pedestrian'|'player'
export interface Contact {
  point:Pos
  kind:Surface
  actor?:Actor
  car?:Vehicle
}

export function lerpPoint(a:Pos,b:Pos,t:number):Pos{
  return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)}
}

function slab(start:number,delta:number,low:number,high:number){
  if(abs(delta)<1e-8)return start<low||start>high?[2,-1]:[0,1]
  const a=(low-start)/delta,b=(high-start)/delta
  return a<b?[a,b]:[b,a]
}

/** Finite 3D segments. Treat windows beneath an overhang and space above
 * a low wall as clear. Vehicles use their own heading and height. */
function box(x:number,y:number,z:number,dx:number,dy:number,dz:number,
  w:number,d:number,bottom:number,top:number,round=false){
  const [lo,hi]=slab(y,dy,bottom,top)
  if(hi<0||lo>1)return Infinity
  let enter=max(0,lo),exit=min(1,hi)
  if(round){
    const a=dx*dx+dz*dz,b=x*dx+z*dz,c=x*x+z*z-w*w
    if(a<1e-10)return c<=0?enter:Infinity
    const det=b*b-a*c
    if(det<0)return Infinity
    const root=Math.sqrt(det)
    enter=max(enter,(-b-root)/a)
    exit=min(exit,(-b+root)/a)
  }else{
    const [x0,x1]=slab(x,dx,-w,w),[z0,z1]=slab(z,dz,-d,d)
    enter=max(enter,x0,z0)
    exit=min(exit,x1,z1)
  }
  return enter<=exit?enter:Infinity
}

export function carInterval(c:Vehicle,x:number,y:number,z:number,dx:number,dy:number,dz:number){
  // Reject distant segments before rotating into the car's local frame.
  // Use a conservative bound that still includes the ends of long limousines.
  const r=(c.model.length+c.model.width)*.5
  const cx=x-c.x,cz=z-c.z
  if(abs(cx+dx*.5)>abs(dx)*.5+r||abs(cz+dz*.5)>abs(dz)*.5+r)return Infinity
  const co=cos(c.h),sn=sin(c.h)
  return box(cx*co+cz*sn,y,cz*co-cx*sn,dx*co+dz*sn,dy,dz*co-dx*sn,
    c.model.width*.5,c.model.length*.5,c.y+.11,c.y+c.model.height)
}

export function trace(g:Game,from:Pos,to:Pos,source:Actor|Vehicle):Contact{
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
  const x=from.x,y=from.y,z=from.z
  let t=1,kind:Surface='air',actor:Actor|undefined,car:Vehicle|undefined
  const world=g.city.grid.query(x+dx*.5,z+dz*.5,abs(dx)+.04,abs(dz)+.04)
  for(const s of world){
    const f=box(x-s.x,y,z-s.z,dx,dy,dz,s.w*.5,s.d*.5,s.bottom??-4,s.top,s.round)
    if(f<t){t=f;kind='scenery'}
  }
  if(dy<0){
    const count=max(1,Math.ceil(Math.hypot(dx,dz)*.65))
    for(let k=1;k<=count;k++){
      let hi=k/count
      if(hi>t+1/count)break
      const p=lerpPoint(from,to,hi)
      if(p.y>g.city.ground(p))continue
      let lo=(k-1)/count
      for(let j=0;j<9;j++){
        const m=(hi+lo)*.5,q=lerpPoint(from,to,m)
        if(q.y>g.city.ground(q))lo=m
        else hi=m
      }
      if(hi<t){t=hi;kind='street'}
      break
    }
  }
  const midX=x+dx*.5,midZ=z+dz*.5
  for(const c of g.autos){
    if(c===source)continue
    const f=carInterval(c,x,y,z,dx,dy,dz)
    if(f<t){t=f;kind='car';car=c}
  }
  const person=(a:Actor,type:Surface)=>{
    if(a===source||abs(a.x-midX)>abs(dx)*.5+1.4||abs(a.z-midZ)>abs(dz)*.5+1.4)return
    const fall=g.falls.active.get(a)
    if(fall&&(source!==g.hero||fall.fatal))return
    // During a survivable knockdown a low shot can still connect. Test
    // the fallen pose so a shot through the space above it passes by.
    if(fall&&fall.mode!=='stumble'&&fall.rise<.5){
      let f=Infinity
      for(const p of fall.nodes){
        const r=p.radius+.028
        f=min(f,box(x-p.x,y,z-p.z,dx,dy,dz,r,r,p.y-r,p.y+r,true))
      }
      const [l,r]=fall.sides
      const cx=(l.hip.x+r.hip.x+l.shoulder.x+r.shoulder.x)*.25
      const cy=(l.hip.y+r.hip.y+l.shoulder.y+r.shoulder.y)*.25
      const cz=(l.hip.z+r.hip.z+l.shoulder.z+r.shoulder.z)*.25
      f=min(f,box(x-cx,y,z-cz,dx,dy,dz,.245,.245,cy-.2,cy+.2,true))
      if(f<t){t=f;kind=type;actor=a;car=undefined}
      return
    }
    const radius=type==='officer'?.34:.296
    const f=box(x-a.x,y,z-a.z,dx,dy,dz,radius,radius,a.y+.04,a.y+1.79,true)
    if(f<t){t=f;kind=type;actor=a;car=undefined}
  }
  if(!g.ride)person(g.hero,'player')
  for(const u of g.law.units)if(u.officer)person(u.officer,'officer')
  for(const w of g.crowd.people)person(w,'pedestrian')
  return {point:lerpPoint(from,to,t),kind,actor,car}
}

export function pulseStart(a:Actor):Pos{
  return {...translate(a,a.h,.49,.165),y:a.y+1.37}
}

export function playerTrace(g:Game,yaw:number,sight?:Sight):Contact{
  const h=g.hero,origin:Pos=sight??{x:h.x,y:h.y+1.38,z:h.z}
  const pitch=clamp(sight?.pitch??0,-.6,1.24)
  const end={...translate(origin,yaw,56*cos(pitch)),y:origin.y-56*sin(pitch)}
  // The lens can see around a corner before the player's hand clears it.
  // Find the centre of the reticle first, then test the whole reach.
  const focus=trace(g,origin,end,h)
  const chest={x:h.x,y:h.y+1.38,z:h.z},hand=pulseStart(h)
  const near=trace(g,chest,hand,h)
  if(near.kind!=='air')return near
  if(distSq(h,focus.point)<sq(.64))return focus
  const hit=trace(g,hand,lerpPoint(hand,focus.point,1.0001),h)
  return hit.kind==='air'?focus:hit
}
