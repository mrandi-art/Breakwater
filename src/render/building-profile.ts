import {cos,min,PI,sin} from '../core/math'
import type {Building} from '../world/city'
import {faceBasis} from '../world/districts'
import type {Family,Mass} from '../world/districts'
import {storeyY,villaRoof} from './facades'
import {Batch,shade,tint} from './mesh'
import type {Tint} from './mesh'

const ivory=0xfff3da,ink=0x263d46,verde=0x337575
const roofs=[0x823a29,0xa24f37,0x846456,0x993d2b,0x33535e]

/** A top and a skirt, with no faces hidden under a second box. */
function cap(s:Batch,x:number,y:number,z:number,w:number,h:number,d:number,c:Tint,top:Tint=c){
  const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5,mid=y+h/2
  s.panel(x,mid,b,w,h,c)
  s.quad([r,y,a],[l,y,a],[l,y+h,a],[r,y+h,a],c)
  s.quad([r,y,b],[r,y,a],[r,y+h,a],[r,y+h,b],c)
  s.quad([l,y,a],[l,y,b],[l,y+h,b],[l,y+h,a],c)
  s.plane(x,y+h,z,w,d,top)
}

/** Continue the ribbon glazing around the hotel's four corners. Each arc
 * starts at the end of a flat face and terminates on the next facade. */
function curved(wall:Batch,solid:Batch,glass:Batch,b:Building,m:Mass,panes:number){
  const r=m.radius,h=m.top-m.bottom
  for(let k=0;k<4;k++){
    const f=faceBasis(b,k,m),edge=f.w*.5
    for(const q of [wall,solid,glass])q.frame(f.x,0,f.z,f.yaw)
    wall.panel(0,m.bottom+h/2,0,f.w,h,shade(b.wall,.76),0,0,f.w/wall.uvScale,h/wall.uvScale,b.wall)
    solid.panel(0,m.top+.26,.1,f.w,.54,ivory)
    const center=solid.vertex(0,m.top+.53,-(k%2?m.d:m.w)*.5,0,1,0,b.trim)
    const top=(x:number,z:number)=>solid.vertex(x,m.top+.53,z,0,1,0,b.trim)
    let last=top(-edge,.1),next=top(edge,.1)
    solid.idx.push(center,last,next)
    for(let i=0;i<4;i++){
      const a=PI*i/8,c=a+PI/8
      const arc=(q:Batch,y:number,thickness:number,offset:number,color:Tint,u=0,v=0)=>{
        const len=r+offset,x=edge+len*sin(a),z=len*cos(a)-r
        const dx=edge+len*sin(c),dz=len*cos(c)-r
        q.quad([x,y,z],[dx,y,dz],[dx,y+thickness,dz],[x,y+thickness,z],color,u,v,u+.5,v+1)
      }
      arc(wall,m.bottom,h,0,b.wall)
      arc(solid,m.top-.01,.54,.1,ivory)
      last=next;next=top(edge+(r+.1)*sin(c),(r+.1)*cos(c)-r)
      solid.idx.push(center,last,next)
      for(let j=m.first;j<m.end;j++){
        const y=storeyY(j)
        arc(glass,y-.98,1.96,.032,panes,b.seed%307+k*19+10+i*.5,-2-j)
        arc(solid,y-1.18,.19,.147,b.trim)
      }
    }
  }
  wall.frame();solid.frame();glass.frame()
}

export function envelope(wall:Batch,s:Batch,glass:Batch,b:Building,m:Mass,style:Family,panes:number){
  if(m.radius){curved(wall,s,glass,b,m,panes);return}
  const {x,z,w,d,top,bottom}=m
  const primary=style==='needle'&&bottom?0x365363:style==='port-office'?0xa4bfbb:b.wall
  // Top and bottom are already closed by the crown, ground or terrace.
  const low=shade(primary,bottom?.8:.55)
  for(let k=0;k<4;k++){
    const f=faceBasis(b,k,m)
    wall.frame(f.x,0,f.z,f.yaw)
    wall.panel(0,(top+bottom)/2,0,f.w,top-bottom,low,0,0,f.w/wall.uvScale,(top-bottom)/wall.uvScale,primary)
  }
  wall.frame()
  if(b.style==='villa')return
  const setback=m.end!==b.storeys
  const edge=style==='foundry'||style==='northlight'?ink:style==='exchange'?0xd4b99a:ivory
  const margin=b.style==='brick'||b.style==='deco'?.17:.23
  s.box(x,top+.07,z,w+margin*2,.22,d+margin*2,edge)
  s.plane(x,top+.19,z,w-.45,d-.45,tint(b.trim,0x8c8579,.74))
  if(setback&&(b.style==='tower'||b.style==='resort')){
    // Three visible faces per parapet. The ends meet at mitred corners.
    for(let k=0;k<4;k++){
      const f=faceBasis(b,k,m),r=f.w*.5,l=-r,h=top+.85,y=top+.18
      s.frame(f.x,0,f.z,f.yaw)
      s.panel(0,(y+h)*.5,0,f.w,h-y,b.trim)
      s.quad([l,h,0],[r,h,0],[r-.21,h,-.21],[l+.21,h,-.21],edge)
      s.quad([r-.21,y,-.21],[l+.21,y,-.21],[l+.21,h,-.21],[r-.21,h,-.21],b.trim)
    }
    s.frame()
  }
}

/** A folded concrete sun screen. Its spine projects out over the shade
 * and reaches above the terrace, leaving a visible notch against the sky. */
export function flute(s:Batch,x:number,top:number,edge:number,trim:number){
  const l=x-.78,r=x+.78,h=top+1.36+edge*3.35
  const color=tint(trim,0x1b7878,.65)
  s.quad([l,4.4,.08],[x-.22,4.4,1.18],[x-.22,h,1.18],[l,h-.84,.08],ivory)
  s.panel(x,(h+4.4)/2,1.18,.44,h-4.4,color,0,0,1,1,trim)
  s.quad([x+.22,4.4,1.18],[r,4.4,.08],[r,h-.84,.08],[x+.22,h,1.18],ivory)
  s.quad([l,4.4,.08],[r,4.4,.08],[x+.22,4.4,1.18],[x-.22,4.4,1.18],ivory)
  s.quad([x-.22,h,1.18],[x+.22,h,1.18],[r,h-.84,.08],[l,h-.84,.08],ivory)
  s.quad([r,top,.08],[l,top,.08],[l,h-.84,.08],[r,h-.84,.08],ivory)
}

// An extruded clerestory with a glazed front and back. Successive ridges
// can form either the sawtooth sheds or the single curved market roof.
function monitor(s:Batch,span:number,y:number,depth:number,path:[number,number][],color:Tint){
  const z=depth*.5
  for(let i=1;i<path.length;i++){
    const [l,low]=path[i-1],[r,high]=path[i]
    const face=high<low&&r-l<span*.1
    s.quad([l,y+low,z],[r,y+high,z],[r,y+high,-z],[l,y+low,-z],face?0x234452:color)
    for(const dir of [-1,1]){
      const [a,b,h,k]=dir>0?[l,r,low,high]:[r,l,high,low]
      const front=dir*z
      s.quad([a,y,front],[b,y,front],[b,y+k,front],[a,y+h,front],ink,0,0,1,1,0x83b1b4)
      s.quad([a,y+h-.18,front+dir*.03],[b,y+k-.18,front+dir*.03],[b,y+k,front+dir*.03],[a,y+h,front+dir*.03],color)
    }
  }
  const left=path[0],right=path[path.length-1]
  s.quad([left[0],y,-z],[left[0],y,z],[left[0],y+left[1],z],[left[0],y+left[1],-z],color)
  s.quad([right[0],y,z],[right[0],y,-z],[right[0],y+right[1],-z],[right[0],y+right[1],z],color)
}

/** All roofs are part of the permanent block batches, including Economy.
 * Local X runs along the shop fronts. The occupied ground lot never grows. */
export function roof(s:Batch,b:Building,m:Mass,style:Family){
  const {top:h}=m,w=m.d,d=m.w,y=h+.18
  const accent=tint(b.trim,ink,.34),hand=b.seed%2?1:-1
  const tile=roofs[b.seed%roofs.length]
  if(b.style==='villa')villaRoof(s,b,tile)
  s.frame(m.x,0,m.z,b.face*PI*.5)
  switch(style){
    case 'gable':
      // Chimney set into one of the roof slopes.
      cap(s,w*.27*hand,h+.87,-d*.23,.88,2.45,1.14,shade(b.wall,.78),tile)
      break
    case 'courtyard':
      // A louvred belvedere over the shaded central bay.
      cap(s,0,h+1.24,0,w*.23,1.26,d*.36,accent)
      cap(s,0,h+2.5,0,w*.23+.55,.29,d*.36+.49,tile)
      break
    case 'picture-house':{
      const crown=min(9.6,w*.46)
      for(let i=0;i<3;i++){
        const length=crown*(1.55-i*.39)
        cap(s,0,y+i*1.07,d/2-1.22,length,1.07,2.7,i===1?accent:b.trim)
        s.panel(0,y+.93+i*1.07,d/2+.15,length,.17,ivory)
      }
      for(const dir of [-1,0,1])cap(s,dir*.67,y+2.38,d/2-.16,.43,2.28-Math.abs(dir)*.72,.66,ivory)
      break
    }
    case 'ocean-liner':
      cap(s,0,h+.52,0,w*.69,1.27,d*.59,shade(b.wall,.83),b.trim)
      for(const side of [-1,1]){
        const x=side*w*.114
        s.tube([x,h+1.78,0],[x,h+3.07,0],1.04,accent,8,.87,false)
        s.tube([x,h+3.07,0],[x,h+3.37,0],.87,ivory,8,.81)
      }
      break
    case 'needle':{
      const size=3+b.seed%4
      cap(s,0,y,0,w*.82,size,d*.69,0x284757,accent)
      cap(s,0,y+size,0,w*.83,.24,d*.7,ivory)
      const x=hand*w*.28
      cap(s,x,y+size,0,w*.19,2.36,d*.32,b.trim)
      s.tube([x,h+size+2.4,0],[x,h+size+10.4,0],.24,ivory,5,.062,false)
      break
    }
    case 'terraces':
      cap(s,hand*w*.1,y,0,w*.62,2.22,d*.64,b.trim)
      cap(s,hand*w*.1,y+2.22,0,w*.64,.26,d*.67,ivory)
      break
    case 'foundry':{
      const x=w*.259*hand,z=-d*.17
      for(const i of [-1,1])s.box(x+i*1.13,y+.85,z,.24,1.72,2.23,ink)
      s.tube([x,y+1.71,z],[x,y+4.7,z],1.93,0x754437,9,1.93,false)
      s.tube([x,y+4.7,z],[x,y+5.8,z],2.09,ink,9,.08)
      cap(s,-x,y,-d*.33,1.43,4.28,1.58,shade(b.wall,.62))
      cap(s,-x,y+4.28,-d*.33,1.72,.29,1.84,ink)
      break
    }
    case 'exchange':{
      const span=w*.72,path:[number,number][]=[]
      for(let j=0;j<=8;j++){
        const angle=PI*j/8
        path.push([-cos(angle)*span*.5,.48+sin(angle)*min(4.7,span*.23)])
      }
      monitor(s,span,y,d+.08,path,verde)
      for(const dir of [-1,1])cap(s,span*.52*dir,y,0,1.11,.96,d+.26,0xc7ac8c)
      break
    }
    case 'northlight':{
      const count=3+b.seed%2,pitch=w/count
      const profile:[number,number][]=[[-w/2,.32]]
      for(let i=0;i<count;i++){
        const end=(i+1)*pitch-w/2
        profile.push([end-1.06,3.19],[end,.32])
      }
      monitor(s,w,y,d,profile,0x49616a)
      break
    }
    case 'port-office':{
      const x=w*.18*hand,z=d*.22
      cap(s,x,y,z,w*.47,3.5,d*.46,0xede0b8)
      cap(s,x,y+3.5,z,w*.47+1.86,.44,d*.46+1.6,ink)
      for(const dir of [-1,1]){
        s.frame(m.x,0,m.z,b.face*PI*.5+(dir<0?PI:0))
        s.panel(dir*x,y+2.22,dir*z+d*.23+.02,w*.47-1.4,1.66,ink,0,0,1,1,0x77a9ac)
        s.panel(dir*x,y+.61,dir*z+d*.23+.02,w*.47,.52,0xe27c38)
      }
      s.frame(m.x,0,m.z,b.face*PI*.5)
      s.tube([x,y+3.8,z],[x,y+8.1,z],.148,ink,5,.064,false)
      s.box(x,y+6.65,z,2.1,.13,.135,ivory)
      break
    }
    case 'veranda':
      for(const dir of [-1,1])for(const side of [-1,1])
        s.box(dir*w*.349,y+1.28,side*d*.275,.41,2.56,.49,ivory)
      for(let i=-3;i<=3;i++)s.box(w*.116*i,y+2.58,0,.39,.33,d*.64,b.trim)
      for(const side of [-1,1])s.box(0,y+2.35,side*d*.275,w*.77,.26,.38,ivory)
      break
    case 'flutes':
      for(let i=-2;i<=2;i++){
        const rise=2.35+(2-Math.abs(i))*1.24
        cap(s,i*w*.166,y,0,w*.163,rise,d*(.69-.12*Math.abs(i)),i%2?ivory:accent)
      }
  }
  s.frame()
}
