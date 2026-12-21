import {family} from '../world/districts'
import { floor, hypot, max, min, round } from '../core/math'
import type { Building } from '../world/city'
import { Batch, shade } from './mesh'
import type { Tint } from './mesh'

const ivory=0xfff4de

/** The permanent glass, its room coordinates, and the streamed frames
 * need the same pitch and centre, including on the short return faces. */
export function facadePlan(b:Building,span:number){
  const {style}=b
  const tower=style==='tower',resort=style==='resort',villa=style==='villa',dock=style==='dock'
  const ribbon=style==='deco'&&family(b)==='ocean-liner'||tower||resort||dock
  const run=span-(ribbon?1.4:1.8)
  let bays=max(3,round(run/(villa?4.7:dock?3.5:3.75)))
  if(villa)bays=run<18?3:5 // centred porch
  if(resort||tower)bays=2*round(run/7.5) // two panes between structural piers
  const pitch=run/bays
  const height=tower?2.67:resort?2.36:dock?1.31:villa?1.69:1.96
  const width=pitch*(ribbon?1:villa?.54:style==='deco'?.73:.63)
  return {bays,run,pitch,ribbon,width,height}
}
export type Facade=ReturnType<typeof facadePlan>
export const bayX=(p:Facade,i:number)=>(i+.5-p.bays/2)*p.pitch
export const storeyY=(j:number)=>j===0?2.36:5.89+(j-1)*3.26
export const porch=(p:Facade,k:number,j:number,i:number)=>k===0&&j===0&&i===floor(p.bays/2)

/** Negative V marks upper rooms in the shared building glass material.
 * One UV unit is one physical bay. The integer part supplies a stable
 * room number without duplicating vertices for a long band of windows. */
export function windowPane(glass:Batch,b:Building,p:Facade,k:number,j:number,i:number,color:Tint){
  const count=p.ribbon?p.bays:1
  const x=p.ribbon?0:bayX(p,i),y=b.style==='dock'?5.1:storeyY(j)
  const u=(b.seed%307)+k*19+i
  const v=-2-j-(b.style==='tower'||b.style==='dock'?32:0)
  glass.panel(x,y,.032,p.width*count,p.height,shade(color,.6),u,v,u+count,v+1,shade(color,1.32))
}

/** Solid soffits meet the four roof planes. The previous single-sided
 * roof was open underneath when the viewer stood on the pavement. */
export function villaRoof(solid:Batch,b:Building,color:number){
  const {x,z,w,d,h}=b
  const e=w/2+.57,t=d/2+.54
  const gable=family(b)==='gable'
  const base=h+.279,rise=gable?2.54:1.6
  const cut=gable?0:min(3.57,w*.263)
  const ridge=e-cut,top=base+rise
  solid.box(x,h-.045,z,w+.29,.245,d+.29,ivory)
  solid.box(x,base-.112,z,2*e,.224,2*t,shade(color,.52),color)
  for(const s of [-1,1]){
    const a=x+s*e,tip=x+s*ridge
    solid.quad([x-s*e,base,z+s*t],[a,base,z+s*t],[tip,top,z],[x-s*ridge,top,z],color)
    const len=hypot(rise,cut),nx=s*rise/len,ny=cut/len
    const face=cut?color:b.wall
    const first=solid.vertex(a,base,z+s*t,nx,ny,0,face)
    solid.vertex(a,base,z-s*t,nx,ny,0,face)
    solid.vertex(tip,top,z,nx,ny,0,face)
    solid.idx.push(first,first+1,first+2)
  }
  solid.box(x,top-.014,z,ridge*2+.085,.133,.265,shade(color,.8))
}

// Even the reduced mesh needs the bottom and ends of a projecting sign.
// A single plane leaves the lettering floating when seen along the street.
export function overhang(b:Batch,x:number,y:number,w:number,h:number,d:number,color:Tint){
  const l=x-w*.5,r=x+w*.5,lo=y-h*.5,hi=y+h*.5
  b.panel(x,y,d,w,h,color)
  b.quad([l,lo,0],[r,lo,0],[r,lo,d],[l,lo,d],shade(color,.64))
  b.quad([l,lo,0],[l,lo,d],[l,hi,d],[l,hi,0],color)
  b.quad([r,lo,d],[r,lo,0],[r,hi,0],[r,hi,d],color)
  if(!b.panelBoxes)b.plane(x,hi,d*.5,w,d,color)
}
