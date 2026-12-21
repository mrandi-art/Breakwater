import * as T from 'three'
import {PI,abs,angle,bearing,cos,dist,distSq,max,round,sin} from '../core/math'
import type {Point} from '../core/math'
import type {Game} from '../sim/game'
import {bibMat,cutGates,cutJumps,dividers,drums,easyLine,fastLine,startArch,detour} from '../world/cut-through'
import type {CutGate} from '../world/cut-through'
import {Batch,canvasTexture} from './mesh'
import type {QualityControl} from './quality'

const navy=0x0d273b,blue=0x196582,bluegrey=0x304552,steel=0x889a9c,paint=0xe05c3e
const mint=0x55e0bb,amber=0xffb539,cream=0xfff1cb,timber=0xb16840,white=0xffffff
const sides=[-1,1],mid={x:142,z:427}
function signs(){
  return canvasTexture(1024,1024,c=>{
    c.fillStyle='#10293b';c.fillRect(0,0,1024,1024)
    c.textAlign='center';c.textBaseline='middle'
    function text(label:string,x:number,y:number,size:number,w:number,colour:string){
      c.font='italic 700 '+size+'px "Barlow Condensed"'
      c.fillStyle=colour
      c.fillText(label,x,y,w)
    }
    const ivory='#fff1cb',gold='#ffb539',foam='#55e0bb',ink='#10293b'
    text('CUT',312,94,175,252,gold)
    text('THROUGH',665,94,175,504,ivory)
    for(const s of sides)for(let i=0;i<3;i++){
      c.beginPath();c.lineWidth=18;c.strokeStyle=i===1?gold:ivory
      const x=s<0?31+i*48:993-i*48
      c.moveTo(x,43);c.lineTo(x-s*22,99);c.lineTo(x,155);c.stroke()
    }
    c.fillStyle=gold;c.fillRect(0,202,1024,194)
    text('FINISH',502,287,179,534,ink)
    c.fillStyle=ink
    for(const x of [0,832])for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      if((i+j)%2)c.fillRect(x+i*48,203+j*48,48,48)
    }
    for(const [i,label] of ['FAST  /  VAULT','EASY  /  RUN'].entries()){
      c.fillStyle=i?foam:gold;c.fillRect(512*i,402,512,106)
      text(label,256+i*512,449,91,472,ink)
    }
    for(let i=0;i<8;i++){
      const x=i%4*256,y=Math.floor(i/4)*256+512
      c.fillStyle=i===7?foam:gold
      c.fillRect(x+8,y+8,240,240)
      text(String(i===7?2:i+1),x+121,y+116,242,212,ink)
    }
  })
}
// A single ribbon at each fork, with mitred corners and arrows pointing
// along the running line. The bypass sits just below the central lane.
function track(b:Batch,line:Point[],easy:boolean){
  const y=easy?.175:.185,colour=easy?mint:amber
  const row=line.map((p,i)=>{
    const enter=i?bearing(line[i-1],p):bearing(p,line[1])
    const exit=line[i+1]?bearing(p,line[i+1]):enter
    const half=angle(exit-enter)*.5,h=enter+half
    const k=1/max(.56,cos(half)),dx=cos(h)*k,dz=sin(h)*k
    return (r:number,dy:number):[number,number,number]=>[p.x+r*dx,y+dy,p.z+r*dz]
  })
  b.frame()
  for(let i=1;i<line.length;i++){
    const a=row[i-1],z=row[i]
    const stripe=(l:number,r:number,colour:number,dy:number)=>{
      b.quad(a(l,dy),a(r,dy),z(r,dy),z(l,dy),colour)
    }
    stripe(-2.2,2.2,easy?0x256661:0x3d5363,0)
    for(const s of sides){
      stripe(2*s-.111,2*s+.111,colour,.003)
      stripe(1.72*s-.029,1.72*s+.029,cream,.004)
    }
    const p=line[i-1],q=line[i],length=dist(p,q)
    b.frame(p.x,y+.006,p.z,-bearing(p,q))
    const n=max(1,round(length/5.4))
    for(let j=0;j<n;j++){
      const t=-length*(j+.5)/n
      for(const s of sides){
        const l=s<0?-.57:0,r=s<0?0:.57
        const left=t+abs(l)*.75,right=t+abs(r)*.75
        b.quad([l,0,left],[r,0,right],[r,0,right-.19],[l,0,left-.19],colour)
      }
    }
    b.frame()
  }
}

function checkIn(root:T.Group){
  const map=canvasTexture(864,492,c=>{
    const ink='#10293b',cream='#fff1cb',gold='#ffb539',foam='#55e0bb'
    c.fillStyle=ink;c.fillRect(0,0,864,492)
    c.strokeStyle=foam;c.lineWidth=9;c.strokeRect(12,12,840,468)
    c.fillStyle=gold
    for(let i=0;i<2;i++)for(let j=0;j<18;j++)for(let k=0;k<2;k++){
      c.fillRect(36+j*44,36+22*((j+k)%2)+i*368,22,22)
    }
    c.textAlign='center';c.textBaseline='middle'
    c.font='italic 700 64px "Barlow Condensed"';c.fillStyle=foam
    c.fillText('C U T    T H R O U G H',363,153,559)
    c.font='italic 900 158px "Barlow Condensed"';c.fillStyle=cream
    c.fillText('CHECK IN',356,292,554)
    // Facing the park from Dean Road, the starting blocks are on the right.
    for(const x of [674,742]){
      c.beginPath();c.strokeStyle=gold;c.lineWidth=29
      c.moveTo(x,163);c.lineTo(x+52,246);c.lineTo(x,329);c.stroke()
    }
  })
  const {x,z,w,d}=bibMat
  const b=new Batch(new T.MeshBasicMaterial({map}))
  b.frame(x,.198,z,PI).plane(0,0,0,w,d,white)
  b.finish(root,{name:'Cut Through · check-in mat',cast:false,receive:false})
}

function arch(b:Batch,art:Batch,glow:Batch,g:CutGate){
  const finish=g.number===8,colour=finish?amber:paint
  for(const v of [b,glow])v.frame(g.x,.17,g.z,-g.h)
  for(const s of sides){
    const x=s*g.width/2
    b.box(x,.23,0,.58,.46,.56,navy)
    for(const t of sides)b.tube([x,0,.16*t],[x,5.1,.16*t],.089,bluegrey)
    for(let i=0;i<8;i++){
      const z=i%2?.161:-.161
      b.tube([x,.3+i*.47,z],[x,.77+i*.47,-z],.044,steel,5)
    }
    b.box(x,1.68,0,.291,2.22,.482,colour)
    for(let i=0;i<4;i++)glow.box(x,1+i*.397,0,.305,.133,.493,cream)
    b.tube([x,2.64,0],[x-s*1.32,3.92,0],.068,steel)
    glow.box(x,5.052,0,.234,.172,.466,amber)
  }
  b.box(0,4.11,0,g.width+.36,1.493,.406,navy)
  for(const s of sides){
    glow.box(0,4.11+s*.756,0,g.width+.45,.072,.475,colour)
    art.frame(g.x,.17,g.z,-g.h+(s<0?PI:0)).panel(0,4.11,.214,g.width+.21,1.39,white,
      .001,finish?1-395/1024:1-198/1024,.999,finish?1-204/1024:.999)
  }
  if(finish){
    for(let i=0;i<18;i++)for(let j=0;j<3;j++)
      b.plane((i-8.5)*.41,.033,(j-1)*.41,.41,.41,(i+j)%2?cream:navy)
  }else{
    b.plane(0,.032,-2.3,6.8,.22,cream)
    for(let i=-4;i<=4;i++)b.plane(i*.767,.032,-2.01,.147,.39,colour)
  }
}
function flag(b:Batch,art:Batch,glow:Batch,g:CutGate){
  const colour=g===detour?mint:amber
  for(const o of [b,glow,art])o.frame(g.x,.17,g.z,-g.h)
  b.plane(0,.038,0,g.width,.122,cream)
  for(const s of sides){
    const x=s*g.width/2
    b.tube([x,0,0],[x,.28,0],.217,navy,9,.176)
    b.tube([x,.24,0],[x,3.09,0],.066,steel,7)
    b.tube([x,.31,0],[x,1.84,0],.112,navy)
    glow.tube([x,.54,0],[x,1.37,0],.119,colour)
    glow.sphere(x,3.097,0,.098,.098,.098,cream)
    const u=x-s*.337
    b.box(u,2.56,0,.844,.844,.083,navy)
    const i=g===detour?7:g.number-1,l=i%4*.25,v=Math.floor(i/4)*.25+.5
    art.panel(u,2.56,.049,.821,.821,white,l,1-v-.25,l+.25,1-v)
    b.box(u,2.56,-.045,.72,.72,.02,colour)
    if(g.number===2){
      b.box(x-s*.82,1.846,0,1.88,.456,.138,navy)
      const a=g===detour?.5:0
      art.panel(x-s*.82,1.846,.074,1.82,.387,white,a,1-506/1024,a+.499,1-403/1024)
    }
  }
}
function obstacles(b:Batch,light:Batch){
  for(const [i,p] of cutJumps.entries()){
    const h=[PI,PI,PI,PI,PI/2,0,0][i],w=max(p.w,p.d),y=p.top-.17
    for(const part of [b,light])part.frame(p.x,.17,p.z,-h)
    if(p.style==='bars'){
      b.tube([-w/2,y-.059,0],[w/2,y-.059,0],.061,amber,10)
      for(const t of [-.5,0,.5]){
        const x=(w-.21)*t
        b.tube([x,0,0],[x,.044,0],.164,navy,9)
        b.tube([x,0,0],[x,y-.057,0],.06,blue)
        b.tube([x,.36,0],[x,.55,0],.067,cream)
        b.tube([x-.184,y-.06,0],[x+.184,y-.06,0],.063,navy)
      }
    }else{
      b.box(0,y*.5,0,w,y,.405,blue)
      b.box(0,y-.064,0,w,.128,.452,amber)
      for(let j=-3;j<=3;j++)b.box(j*w/7,y*.42,0,w*.14,y*.63,.414,bluegrey)
      for(const s of sides)for(let j=0;j<3;j++){
        const x=s*(w*.5-.16-j*.361)
        b.tube([x-.11,.11,.222],[x+.11,y-.22,.222],.069,cream,6)
      }
    }
    for(let j=-6;j<=6;j++){
      light.plane(j*.28,.046,1.31,.157,1.12,amber)
    }
  }
  for(const [i,p] of dividers.entries()){
    b.frame(p.x,.17,p.z,i<2?PI*.5:PI)
    const w=max(p.w,p.d),d=Math.min(p.w,p.d),h=p.top-.17
    b.box(0,h/2,0,w,h,d,i<2?blue:timber)
    const n=round(w/.445)
    for(let j=0;j<n;j++)b.box((j-(n-1)*.5)*w/n,h*.5,0,w/n-.042,h-.16,d+.055,i<2?bluegrey:j%3?0xcc8856:0xd79964)
    for(const s of sides){
      b.box(0,h*.5+s*(h*.5-.095),0,w,.166,d+.104,navy)
      b.box(s*(w*.5-.121),h/2,0,.162,h,d+.127,navy)
    }
    for(let j=0;j<(i<2?4:2);j++)b.box(w*((j+.5)/(i<2?4:2)-.5),h/2,0,.084,h,d+.108,i<2?paint:amber)
    if(i>=2){
      b.box(0,h*.55,d/2+.091,1.974,.984,.076,navy)
      const s=i===2?-1:1
      for(const x of [-.456,.134])for(const side of sides)
        b.tube([x,h*.55+side*.32,d/2+.143],[x+s*.36,h*.55,d/2+.143],.085,amber,6)
    }
  }
  for(const p of drums){
    b.frame(p.x,.17,p.z)
    b.tube([0,0,0],[0,1.352,0],.593,paint,15)
    for(const y of [.07,.42,.954,1.3])b.tube([0,y-.044,0],[0,y+.044,0],.613,y===.07||y===1.3?navy:cream,15)
    b.tube([.211,1.351,.188],[.211,1.382,.188],.067,steel,8)
  }
}

export class CutCourse {
  readonly root=new T.Group()
  private gates=new T.Group()
  private beam=new T.MeshBasicMaterial({color:0xffce5a,transparent:true,depthWrite:false})
  private main?:T.Mesh
  private alternate?:T.Mesh
  private body=new T.MeshLambertMaterial({vertexColors:true})
  private build(){
    const b=new Batch(this.body)
    const lights=new Batch(new T.MeshBasicMaterial({vertexColors:true}))
    const art=new Batch(new T.MeshBasicMaterial({map:signs(),toneMapped:false}))
    track(b,easyLine,true)
    track(b,fastLine,false)
    obstacles(b,lights)
    checkIn(this.root)
    arch(b,art,lights,startArch)
    for(const g of [detour,...cutGates]){
      if(g.number===8)arch(b,art,lights,g)
      else flag(b,art,lights,g)
    }
    this.body.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance *= diffuseColor.rgb;')
    }
    const flat={cast:false,receive:false}
    b.finish(this.root,{name:'Mariner’s End running park'})
    lights.finish(this.root,{...flat,name:'Takeoff stripes'})
    art.finish(this.root,{...flat,name:'Course panels'})
    const fence=new Batch(this.beam)
    fence.plane(0,.048,0,1,.856,white)
    for(const s of sides)fence.box(s*.5,1.52,0,.036,2.86,.29,white)
    this.main=fence.finish(this.gates,{...flat,name:'Active gate'})
    const mintGlow=this.beam.clone()
    mintGlow.color.setHex(mint)
    fence.material=mintGlow
    this.alternate=fence.finish(this.gates,{...flat,name:'Open bypass'})
    this.root.add(this.gates)
  }
  update(g:Game,q:QualityControl,night:number,outdoors:boolean){
    this.root.visible=outdoors&&distSq(g.p,mid)<(q.cheap?155:224)**2&&q.visible(mid,2.5,51,12)
    if(!this.root.visible)return
    if(!this.root.children.length)this.build()
    this.body.emissive.setRGB(.36*night,.39*night,.48*night)
    const job=g.jobs.cut
    this.gates.visible=job.active
    if(!job.active||!this.main||!this.alternate)return
    const light=(m:T.Mesh,p:CutGate)=>{
      m.position.set(p.x,.176,p.z)
      m.rotation.y=-p.h
      m.scale.x=p.width
      const material=m.material as T.MeshBasicMaterial
      material.opacity=.36+.22*sin(g.time*5.21)
    }
    light(this.main,job.gate)
    this.alternate.visible=job.next===1
    if(this.alternate.visible)light(this.alternate,detour)
  }
}
