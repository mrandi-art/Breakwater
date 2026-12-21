import {family} from '../world/districts'
import type {Family,Mass} from '../world/districts'
import {shopPlan} from './storefronts'
import { abs, cos, min, PI, Random, round, sin } from '../core/math'
import type { Building } from '../world/city'
import { Batch, shade, tint } from './mesh'
import { bayX, facadePlan, overhang, porch, storeyY } from './facades'
import type { Facade } from './facades'
import { rosette } from './planters'

const ivory=0xfff4de,iron=0x313c42
const shutters=[0x337672,0x566878,0x406557,0x73554b,0x43888c]

export function house(body:Batch,wood:Batch,trim:Batch,b:Building,p:Facade){
  const color=shutters[b.seed%shutters.length]
  const {h}=b
  const compact=body.panelBoxes
  body.panel(0,.335,.083,b.d,.359,shade(b.wall,.6))
  if(family(b)==='gable'){
    body.panel(0,h+1.19,.595,1.97,.76,color)
    body.panel(0,h+1.19,.609,1.73,.56,iron)
    for(let i=0;i<4;i++)body.panel(0,h+.99+.135*i,.622,1.73,.057,ivory)
    if(!compact)for(const s of [-1,1]){
      const x=s*(b.d/2+.55)
      trim.tube([x,h+.283,.577],[0,h+2.81,.577],.093,color,4)
    }
  }
  // Keep the original stair footprint. A continuous landing connects the
  // top step to the door, even on the reduced mesh.
  overhang(body,0,.33,3.24,.43,1.47,0xbca88e)
  for(let j=0;j<3;j++)overhang(body,0,.46-j*.1,3.22,.19,1.72+j*.31,j===0?ivory:0xbeaf95)
  wood.box(0,1.701,.133,1.48,2.35,.228,0x8c5a39)
  body.panel(0,2.25,.251,.925,.616,color)
  body.panel(0,2.25,.267,.786,.499,0x2f4549)
  body.panel(0,2.25,.276,.038,.505,ivory)
  trim.box(.568,1.44,.29,.059,.225,.088,0xd8af6b)
  overhang(body,0,3.092,3.73,.187,1.58,color)
  body.panel(0,3.113,1.59,3.78,.069,ivory)
  for(const s of [-1,1]){
    body.box(s*.819,1.69,.163,.133,2.48,.223,ivory)
    body.box(s*1.38,1.746,1.376,.164,2.52,.169,ivory)
    body.box(s*1.38,.812,1.376,.31,.532,.317,color)
    if(!compact){
      body.box(s*1.38,2.878,1.376,.293,.134,.256,ivory)
      trim.tube([s*1.38,2.452,1.376],[s*.832,3.025,1.376],.044,ivory,4)
    }
  }
  for(let j=0;j<b.storeys;j++)for(let i=0;i<p.bays;i++){
    if(porch(p,0,j,i))continue
    const x=bayX(p,i),y=storeyY(j),w=p.width
    if(family(b)==='courtyard'){
      // A hinged sunshade on a pair of stays.
      const edge=y+.227,top=y+.924
      body.quad([x-w*.54,edge,.752],[x+w*.54,edge,.752],[x+w*.54,top,.15],[x-w*.54,top,.15],color)
      body.panel(x,edge,.76,w*1.08,.083,color)
      if(!compact)for(const s of [-1,1])trim.tube([x+s*w*.47,y-.139,.09],[x+s*w*.47,edge,.72],.018,iron,4)
    }else{
      const width=min(.455,p.pitch*.13)
      for(const s of [-1,1]){
        const dx=x+s*(w*.5+width*.5+.084)
        body.panel(dx,y,.14,width,p.height,color)
        if(!compact){
          body.panel(dx,y,.15,width-.079,p.height-.132,shade(color,.56))
          for(let m=0;m<9;m++)body.panel(dx,y+(m-4)*.17,.157,width-.095,.104,color)
        }
      }
    }
  }
}

export function brickwork(body:Batch,trim:Batch,b:Building,p:Facade){
  const {d,h,seed}=b
  const compact=body.panelBoxes
  const stone=seed%2?0xd4b99a:0x9a8266
  // Stepped cornice and lintel band, following the same bay rhythm as the windows.
  overhang(body,0,h-.11,d+.49,.271,.419,iron)
  body.panel(0,h-.45,.198,d,.119,stone)
  for(let i=0;i<p.bays;i++){
    const x=bayX(p,i)
    body.panel(x,h-.284,.251,p.pitch*.47,.142,stone)
    if(i>0&&i%3===0){
      body.box(x-p.pitch*.5,(h+3.97)*.5,.063,.289,h-4.12,.21,shade(b.wall,.48))
    }
  }
  if(b.storeys<3||family(b)==='exchange')return
  const center=(seed%2?-1:1)*(p.run/2-1.52*p.pitch)
  const w=min(6.5,p.pitch*1.82)
  const rail=shade(iron,.72),gauge=compact?.11:.066
  for(let level=1;level<b.storeys;level++){
    const y=storeyY(level)-1.21
    overhang(body,center,y,w,.121,1.278,iron)
    trim.panel(center,y+.982,1.262,w,gauge,rail)
    trim.panel(center,y+.224,1.262,w,gauge*.82,rail)
    const uprights=compact?8:23
    for(let i=0;i<=uprights;i++){
      trim.panel(center+(i/uprights-.5)*(w-.06),y+.542,1.247,compact?gauge:i%4?.044:gauge,.957,rail)
    }
    if(!compact)for(const s of [-1,1]){
      const x=center+s*(w*.5-.032)
      trim.box(x,y+.982,.695,.075,.076,1.18,iron)
      trim.box(x,y+.536,.234,.057,.939,.056,iron)
      trim.tube([x,y-.531,.063],[x,y,1.18],.043,iron,4)
    }
    if(level===b.storeys-1)continue
    const run=(level%2?1:-1)*(w-1.85)
    // Two stair stringers and a handrail. Front tread edges still read
    // as individual steps in the low-detail version.
    for(const offset of [0,.91]){
      trim.tube([center-run/2,y+offset,.982],[center+run/2,y+3.26+offset,.982],.057,iron,4,.057,false)
    }
    if(!compact)trim.tube([center-run/2,y,.291],[center+run/2,y+3.26,.291],.053,iron,4,.053,false)
    for(let i=1;i<15;i++){
      const x=center+run*(i/15-.5),sy=y+3.26*i/15
      trim.panel(x,sy,1.001,abs(run)/15+.026,gauge,rail)
      if(!compact){
        const half=abs(run)/30+.017
        trim.quad([x-half,sy,.281],[x+half,sy,.281],[x+half,sy,1.018],[x-half,sy,1.018],iron)
        if(i%3===0)trim.panel(x,sy+.46,.982,.048,.92,iron)
      }
    }
  }
}

// Seven-segment numerals in painted loading-bay panels. Kept in the
// existing opaque batch, including on blocks without a shop sign atlas.
const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
function bayNumber(body:Batch,x:number,n:number){
  body.panel(x,2.84,.196,1.048,1.388,iron)
  const mask=digits[n]
  const segs=[[0,2.5,1],[1,1.25,0],[1,-1.25,0],[0,-2.5,1],[-1,-1.25,0],[-1,1.25,0],[0,0,1]]
  for(const [i,[dx,dy,across]] of segs.entries()){
    if(mask&(1<<i))body.panel(x+dx*.21,2.84+dy*.194,.213,across?.428:.109,across?.096:.417,0xf0c669)
  }
}

export function warehouse(body:Batch,trim:Batch,b:Building,r:Random){
  const width=b.d
  const alert=0xe5a935
  const compact=body.panelBoxes
  for(const dir of [-1,1]){
    const x=dir*width*.245,w=width*.33
    body.box(x,2.1,.1,w+.18,4,.24,0x42474a)
    const shutter=r.pick([0x697681,0x586368,0x8b9189])
    body.panel(x,2.1,.281,w,3.81,shade(shutter,.72),0,0,1,1,shutter)
    for(let j=0;j<12;j++){
      body.panel(x,.318+j*.313,.291,w,.041,0x3e484b)
      if(!compact)body.panel(x,.35+j*.313,.296,w,.023,0xa1aba6)
    }
    overhang(body,x,4.31,w+.874,.191,1.164,iron)
    body.panel(x,4.306,1.17,w+.736,.063,0x9aaba6)
    for(const s of [-1,1]){
      const post=x+s*(w*.5+.116)
      body.panel(post,1.32,.304,.238,2.32,iron)
      for(let j=0;j<5;j++){
        const y=.198+j*.43
        body.quad([post-.115,y,.312],[post+.115,y+.132,.312],[post+.115,y+.332,.312],[post-.115,y+.2,.312],alert)
      }
      if(!compact)trim.tube([post,3.629,.136],[post,4.26,1.04],.049,iron,4)
    }
    if(b.seed%2===0){
      for(let i=-2;i<=2;i++){
        body.panel(x+i*.993,2.916,.316,.894,.48,0x343e43)
        body.panel(x+i*.993,2.916,.32,.8,.387,0x1c353c,0,0,1,1,0x8aadaf)
      }
    }
    bayNumber(body,x+dir*(w*.5+1.021),(b.id*2+(dir+1)/2)%9+1)
  }
  body.box(0,1.537,.129,1.625,2.766,.185,iron)
  body.panel(0,1.507,.24,1.475,2.628,0x456670)
  body.panel(0,2.04,.25,.917,.58,0x21383d)
  trim.panel(.414,1.287,.265,.325,.077,ivory)
  overhang(body,0,3.05,1.94,.114,.599,0x43504f)
  body.panel(0,5.1,.066,width-1.39,.064,iron)
}

/** The hotels share their floor heights but have different rail patterns,
 * fascia colours and privacy screens between rooms. */
export function gallery(body:Batch,trim:Batch,b:Building,p:Facade,j:number,span:number){
  const y=storeyY(j)-1.47,w=span-1.45
  const compact=body.panelBoxes
  const painted=b.seed%3===1||b.style==='resort'&&b.seed%2===1
  const rail=painted?0xebede0:0x343538
  const screen=painted?tint(b.trim,0x245458,.49):ivory
  overhang(body,0,y,w,.187,1.46,ivory)
  body.panel(0,y-.019,1.476,w,.073,b.trim)
  trim.panel(0,y+1.141,1.413,w-.15,.08,rail)
  if(painted){
    body.panel(0,y+.334,1.394,w-.17,.472,shade(screen,.47),0,0,1,1,screen)
    for(const h of [.61,.844])trim.panel(0,y+h,1.41,w-.156,compact?.093:.051,rail)
  }else{
    trim.panel(0,y+.231,1.393,w-.17,compact?.084:.048,rail)
    const count=round(w/(compact?.426:.247))
    for(let i=0;i<=count;i++)trim.panel((i/count-.5)*(w-.166),y+.679,1.377,compact?.079:.037,.943,rail)
  }
  for(let i=0;i<=p.bays;i++){
    const x=(i/p.bays-.5)*(w-.22)
    const partition=i===0||i===p.bays||painted&&i%3===0
    if(partition){
      const height=painted?1.07:.98
      if(compact)body.panel(x,y+.597,1.402,.167,height,ivory)
      else body.box(x,y+.597,.717,.158,height,1.382,ivory)
    }else trim.panel(x,y+.607,1.404,.075,1.092,rail)
  }
  if(compact)return
  for(const s of [-1,1])trim.box(s*(w/2-.1),y+1.146,.717,.082,.074,1.383,rail)
  if(j>4)return
  const r=new Random(b.seed+j*894)
  for(let i=0;i<p.bays;i++){
    if(!r.chance(.215))continue
    const x=bayX(p,i)
    const pot=r.pick([0xc56f54,0xe4c89a,0x356362])
    body.box(x,y+.336,1.04,1.337,.461,.419,shade(pot,.6),pot)
    body.box(x,y+.574,1.04,1.382,.065,.471,pot)
    for(const dx of [-.403,0,.403]){
      rosette(body,r,x+dx,y+.597,1.04,r.range(.68,.96),7,dx===0)
    }
  }
}

/** Alley faces are opaque service bays. These marks stay flush with the
 * original wall, leaving the service path and the display budget intact. */
export function serviceDoors(s:Batch,b:Building,w:number){
  const loading=b.style==='brick'
  const x=(b.seed%2?-1:1)*w*.22,width=loading?4.1:1.64
  s.panel(0,3.71,.063,w,.27,shade(b.trim,.52))
  s.panel(x,1.62,.066,width+.19,2.96,iron)
  s.panel(x,1.57,.076,width,2.82,tint(b.wall,iron,.81))
  if(loading){
    for(let i=1;i<7;i++)s.panel(x,.275+i*.38,.089,width,.044,iron)
  }else{
    s.panel(x,2.32,.088,width*.63,.43,0x1c3942)
    s.panel(x+.51,1.34,.092,.27,.063,ivory)
  }
  s.panel(-x,2.93,.058,w*.24,.69,iron)
  for(let i=-1;i<=1;i++)s.panel(-x,2.93+i*.18,.067,w*.24,.081,shade(b.wall,.61))
}

function arch(s:Batch,x:number,y:number,w:number,rise:number,z:number,c:number,soffit=false){
  const n=s.panelBoxes?6:10
  for(let j=0;j<n;j++){
    const u=PI*j/n,v=u+PI/n
    const l=x-w*.5*cos(u),r=x-w*.5*cos(v),a=y+rise*sin(u),b=y+rise*sin(v)
    s.quad([l,a,z],[r,b,z],[r,b+.18,z],[l,a+.18,z],c)
    if(soffit&&!s.panelBoxes)s.quad([l,a,0],[r,b,0],[r,b,z],[l,a,z],shade(c,.66))
  }
}

/** Street ornaments run across a lintel or around a window. No additional
 * ground-level posts, doorway solids or new textures are needed. */
export function streetIdentity(body:Batch,trim:Batch,b:Building,design:Family){
  const {h,d:w}=b,compact=body.panelBoxes
  const brass=0xe3ae61,marine=0x245f62
  if(b.style==='villa'){
    if(design==='courtyard'){
      const p=facadePlan(b,w)
      for(let i=0;i<p.bays;i++){
        const x=bayX(p,i)
        arch(body,x,3.12,p.pitch*.88,.63,.302,ivory,true)
        for(const s of [-1,1]){
          const post=x+s*p.pitch*.44
          body.box(post,1.68,.146,.176,3.04,.3,ivory)
          body.box(post,.407,.15,.259,.491,.32,marine)
          body.box(post,3.085,.15,.269,.158,.32,ivory)
        }
      }
    }else{
      // Braced cedar truss above the porch and a light tie at the ridge.
      const y=h+.33
      body.panel(0,y,.594,w+.81,.163,ivory)
      for(const dir of [-1,1]){
        trim.tube([0,y+1.69,.61],[dir*2.38,y,.61],.078,iron,4,.078,false)
        trim.tube([dir*1.1,y,.61],[dir*1.1,y+.91,.61],.071,iron,4,.071,false)
      }
    }
    return
  }
  if(b.style==='dock'){
    if(design==='port-office'){
      overhang(body,0,6.32,w*.58,.28,1.94,iron)
      for(let i=-3;i<=3;i++)body.box(w*i*.076,5.18,.17,.21,1.96,.38,ivory)
    }else{
      const count=3+b.seed%2
      for(let i=0;i<count;i++){
        const x=w*((i+.5)/count-.5)
        for(const dir of [-1,1]){
          const dx=x+dir*.56
          body.quad([dx-.39,6.14,.162],[dx+.39,6.54,.162],[dx+.39,6.85,.162],[dx-.39,6.45,.162],brass)
        }
      }
    }
    return
  }
  const {door,bay,bays,width}=shopPlan(b,w)
  switch(design){
    case 'picture-house':
      overhang(body,door,4.223,bay*1.46,.454,2.49,iron)
      for(const s of [-1,1]){
        body.panel(door,4.221+s*.161,2.505,bay*1.46,.055,brass)
        for(let i=0;i<3;i++){
          const x=s*(w*.5-.94-i*.274)
          body.box(x,h*.5+2.16,.237,.176,h-3.29-i*.55,.51,ivory)
        }
      }
      // A line of bulbs around the projecting marquee.
      if(!compact)for(let i=-7;i<=7;i++)trim.panel(door+i*bay*.089,4.22,2.516,.083,.083,ivory)
      break
    case 'ocean-liner':
      for(const y of [4.12,4.35])body.panel(0,y,.327,w-.29,.095,marine)
      for(const dir of [-1,1])for(let i=0;i<3;i++){
        const x=dir*(w*.5-.98-.73*i)
        body.tube([x,4.12,.342],[x,4.12,.41],.193,brass,compact?6:10)
        trim.panel(x,4.12,.425,.194,.177,marine)
      }
      break
    case 'exchange':
      for(let i=0;i<bays;i++){
        const x=(i+.5)*bay-width/2
        arch(body,x,3.99,bay-.1,.67,.429,0xe3c5a2)
        body.panel(x,4.72,.449,.295,.372,ivory)
      }
      break
    case 'foundry':
      for(let i=0;i<=bays;i+=2){
        const x=i*bay-width/2
        body.box(x,4.38,.224,.445,.86,.41,iron)
        if(!compact)for(const s of [-1,1])trim.panel(x,4.38+s*.21,.445,.132,.132,brass)
      }
      break
    case 'needle':
      overhang(body,door,4.32,bay*1.71,.22,2.83,0x26435b)
      for(const s of [-1,1]){
        const x=door+s*bay*.82
        body.box(x,4.92,.35,.153,1.77,.68,ivory)
        if(!compact)trim.tube([x,5.67,.36],[x,4.38,2.54],.052,iron,5,.052,false)
      }
      break
    case 'terraces':
      for(let i=0;i<bays;i++){
        const x=(i+.5)*bay-width/2
        overhang(body,x,4.19,bay-.2,.25,i%2?1.27:1.94,0x9f7051)
      }
      break
    case 'veranda':
      for(let i=0;i<bays;i++){
        const x=(i+.5)*bay-width/2
        arch(body,x,4.04,bay,.75,.49,ivory)
        body.panel(x,4.84,.505,.32,.264,marine)
      }
      break
    case 'flutes':
      for(let i=0;i<=bays;i+=2){
        const x=bay*i-width/2
        for(const dx of [-.16,0,.16])body.box(x+dx,4.56,.316,.112,1.54-abs(dx)*3,.62,brass)
      }
  }
}

/** Roof trim streams into the same two batches as window details. Keep
 * structural outlines permanent and equipment below the highest crown. */
export function rooftopDetail(body:Batch,trim:Batch,b:Building,m:Mass,design:Family){
  const w=m.d,d=m.w,h=m.top,hand=b.seed%2?1:-1
  for(const q of [body,trim])q.frame(m.x,0,m.z,b.face*PI/2)
  if(design==='port-office'){
    for(let i=-3;i<=3;i++)body.panel(w*(.18*hand+.059*i),h+2.4,d*.45+.04,.144,1.78,iron)
  }
  if(design==='exchange'||design==='northlight'){
    const count=design==='exchange'?9:12
    for(let j=0;j<count;j++){
      const u=(j+.5)/count
      const top=design==='exchange'?.48+Math.sqrt(1-(2*u-1)**2)*min(4.7,w*.72*.23):
        .32+2.87*min(1,((u*(3+b.seed%2))%1)*1.07)
      body.panel((u-.5)*w*(design==='exchange'?.72:1),h+.18+top*.5,d/2+.09,.118,top,iron)
    }
  }
  if(design==='courtyard'){
    for(let i=0;i<3;i++)trim.panel(0,h+2.05+i*.16,d*.18+.03,w*.19,.091,iron)
  }
  if(body.panelBoxes)return
  if(design==='picture-house'||design==='foundry'||design==='terraces'||design==='port-office'){
    const x=-w*.263*hand,z=-d*.186
    body.box(x,h+.99,z,3.8,1.62,3.1,0xabaaa3)
    body.box(x,h+1.91,z,3.86,.22,3.14,0x565c5e)
    for(const dir of [-1,1]){
      trim.tube([x+dir*.79,h+2,z],[x+dir*.79,h+2.14,z],.708,iron,9)
      for(let i=-2;i<=2;i++)trim.panel(x+dir*.85,h+1+i*.159,z+1.57,1.3,.082,iron)
    }
  }
  if(design==='foundry'){
    const x=w*.259*hand,z=-d*.17
    for(const y of [2,4.5])trim.tube([x,h+y,z],[x,h+y+.139,z],1.96,iron,9,1.96,false)
  }
  if(design==='veranda'){
    for(const side of [-1,1]){
      const x=side*w*.23
      body.box(x,h+.52,d*.4,4.39,.69,.88,0xb17857)
      const r=new Random(b.seed+side)
      for(let i=-1;i<=1;i++)rosette(body,r,x+i*1.33,h+.85,d*.4,1.42,7,true)
    }
  }
}
