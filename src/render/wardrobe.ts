import {abs,clamp,cos,max,min,mix,PI,sign,sin,smooth,sq,TAU} from '../core/math'
import {Batch,shade} from './mesh'
import type {PlayerPaint} from './player-head'
import {surface} from './surface-grid'
import {Hand} from './hands'
import {JointSkin} from './joint-skin'
import {Shirt} from './shirt'
import type {Mesh} from 'three'
import {raceKit} from './ivo'

const skin=0xa66947,white=0xffffff
type Section=[number,number,number,number?]
const core:Section[]=[
  [278,157,100],[324,181,109,-3],[379,190,114,-8],[431,194,115,-8],
  [467,199,110,-4],[498,191,103,0],[520,182,94,1],[539,165,82,2],
  [550,142,77,2],[560,107,72,2],[576,86,69,2],[597,72,67,0],
  [624,67,66,-4],[649,66,67,-8],[679,71,77,-10],[694,66,76,-13]
]
const knit:Section[]=[
  [-81,197,158],[-77,199,159],[-69,201,159],[-65,197,155],[-55,194,151],
  [-26,196,151],[14,184,141],[53,180,133],[61,184,136],[83,182,135],
  [127,170,127],[162,169,127],[209,178,132],[243,186,135],[274,195,137]
]
function projection(y:number,x:number,d:number){
  let i=1
  while(i<core.length-1&&core[i][0]<y)i++
  const [ay,aw,ad,az=0]=core[i-1],[by,bw,bd,bz=0]=core[i]
  const f=clamp((y-ay)/(by-ay))
  const cover=Math.sqrt(max(0,1-sq(x/mix(aw,bw,f))))
  return cover*mix(ad,bd,f)+d*mix(az,bz,f)
}
// Left and right shoulder straps are continuous with the side panels.
// The top edge of each ring traces both armholes and both necklines.
function contour(u:number,d:number){
  if(u<.3125){
    const f=u/.3125,x=91*sin(1.34*f)/sin(1.34)
    const y=mix(d===1?473:403,575,.71*f**2.63+.29*f**7)
    return {x,y,z:projection(y,x,d)+3*(1-f),band:1-smooth(.29,.322,u)}
  }
  if(u<=.5625){
    const f=(u-.3125)/.25
    return {x:91+69*f,y:575-27*f,z:2*d,band:0}
  }
  const f=(u-.5625)/.4375
  return {x:160+40*sin(f*PI*.5),y:548-222*f**1.42,
    z:88*sin(PI*Math.sqrt(f))+2*d*(1-f),band:smooth(.561,.61,u)}
}

const neckSides=48,shirtSides=80
export const shirtFit=(mesh:Mesh)=>new Shirt(mesh,core.length*(neckSides+1),shirtSides,knit.length-1)

export function upperBody(m:PlayerPaint){
  const b=new Batch(m.wardrobe??m.solid)
  // Neck and upper chest. The darkening at the jaw follows the profile.
  surface(b,neckSides,core.length-1,(i,j)=>{
    const a=TAU*i/neckSides,s=sin(a),c=cos(a),[h,w,r,z=0]=core[j]
    const collar=smooth(496,538,h)*smooth(585,548,h)
    const tendon=cos(s*11)*smooth(530,588,h)*smooth(671,603,h)
    const tone=.96+collar*sin(s*8)*.047+tendon*.07-.37*smooth(575,644,h)-.19*smooth(430,282,h)
    // Recess only skin covered by the straps. Otherwise the two curved
    // surfaces can cross between vertices when viewed along a shoulder.
    const inside=smooth(73,94,abs(w*s))*smooth(177,151,abs(w*s))*smooth(443,534,h)
    return [w*s,h-16*inside,(r+1.61*tendon-11*inside)*c+z,962,965,shade(skin,tone)]
  },false,true)

  const rows=knit.length-1
  const steps=[.115,.224,.341,.45,.553,.653,.744,.828,.884,.921,.951,.97,.991,1]
  const sides=shirtSides,end=rows+steps.length
  const first=b.count
  surface(b,sides,end,(i,j)=>{
    const a=TAU*(i/sides-.25),s=sin(a),c=cos(a),d=c<0?-1:1
    const u=Math.asin(min(abs(s),1))*2/PI
    const t=j>rows?steps[j-rows-1]:0
    const [level,rx,rz]=knit[min(j,rows)]
    const edge=contour(u,d)
    const y=mix(level,edge.y,1-(1-t)**1.52)
    const ra=sin(9*a+y*.011)+.63*sin(17*a-y*.022)+.64*sin(a*12+y*.041)
    const diagonal=sin(y*.067+2.6*c+sin(4*a))*(1.5+1.25*sin(a*4+y*.016))*smooth(269,-56,y)
    const fold=ra*(2.21+.7*cos(y*.013))+diagonal
    const wave=8*sin(a*3+.63)*smooth(168,-85,y)
    const room=7*smooth(47,-49,y)
    const x=mix((rx+room+fold)*s,sign(s)*edge.x,t)
    const drape=(rz+room+fold)*abs(c)-6*d
    let z=mix(drape,edge.z,t)+(.09+abs(c))*(54+18*abs(s))*t*(1-t)
    if(t&&u<.744)z=max(z,projection(y,x,d)+6.2*(1-t))
    const binding=edge.band*max(0,t-.91)/.09
    z+=5*smooth(.36,.535,u)*smooth(.697,.578,u)*sin(t*PI)+1.95*binding*sin((t-.92)*PI/.08)
    if(abs(c)<1e-5)z=0
    const fade=j===0?.62:j===1?.96:j===3?.76:j===end?.73:j===end-1?1:j===end-3?.8:.995
    const colour=shade(white,mix(fade,1,t>.912?1-edge.band:0)*(.93+.012*fold+.017*sin(15*a+y*.009)))
    return [x,y+wave,d*z,7+1010*i/sides,466-(y+81)*.678,colour]
  },false,true)

  // Average the normals where the front and back meet on the shoulders.
  for(const d of [-1,1])for(let j=7;j<=11;j++){
    const one=(first+end*(sides+1)+20+j*d)*3
    const two=(first+end*(sides+1)+60-j*d)*3
    for(const k of [one,two]){
      b.norm[k]=d*.364;b.norm[k+1]=.931395;b.norm[k+2]=0
    }
  }
  // Hip fabric continues under the shirt and the separate moving thighs.
  surface(b,20,6,(i,j)=>{
    const a=TAU*i/20
    const [h,w,r,z]=[[-169,126,106,10],[-128,170,116,10],[-65,171,119,0],[-31,165,115,0],[26,159,113,0],[94,145,104,0],[166,145,106,0]][j]
    return [w*sin(a),h,z+r*cos(a),19+i*47,672-min(j,3)*49,shade(white,j===0?.54:j>=4?.42:.81)]
  },false,true)
  return b
}

function plain(b:Batch,from:number){
  for(let i=from;i<b.count;i++){b.uv[i*2]=.93;b.uv[i*2+1]=.056}
}

function timepiece(f:Batch,s:number){
  const c=-.234,brass=0xc8974e
  const start=f.count
  f.loft([[-.251,.033,.036],[-.249,.035,.037],[-.219,.036,.038],[-.217,.034,.036]],0x1f2325,16)
  for(const y of [-.247,-.221])f.tube([0,y,0],[0,y+.002,0],.037,0x42382c,16,.037,false)
  f.tube([s*.029,c,0],[s*.041,c,0],.024,brass,20,.0227)
  f.tube([s*.041,c,0],[s*.042,c,0],.021,0x362e26,20)
  f.tube([s*.037,c,.02],[s*.037,c,.026],.003,brass,7)
  plain(f,start)
  const center=f.count
  f.vertex(s*.0424,c,0,s,0,0,white,64/1024,64/1024)
  for(let j=0;j<24;j++){
    const a=TAU*j/24,y=cos(a),z=sin(a)
    f.vertex(s*.0424,c+y*.0204,s*z*.0204,s,0,0,white,(64+z*54)/1024,(64+y*54)/1024)
    f.idx.push(center,center+1+j,center+1+(j+1)%24)
  }
}

const shoulder:Section[]=[
  [-222,48,55],[-194,53,60,-2],[-165,57,64,-3],[-136,58,65,-2],
  [-111,60,66],[-90,61,67],[-74,64,69],[-44,72,73],[-12,77,75],[15,74,71],
  [38,65,62],[53,49,49],[64,30,30],[69,8,9]
]
const forearm:Section[]=[
  [-251,29,32],[-220,31,34],[-192,34,37],[-154,39,41,-2],[-114,45,47,-3],
  [-78,49,51,-2]
]
export function arm(m:PlayerPaint,s:number,racing=false){
  const color=racing?raceKit.skin:skin
  const b=new Batch(m.wardrobe??m.solid)
  const ink=s<0&&!racing
  const n=racing?12:18
  surface(b,n,shoulder.length-1,(i,j)=>{
    const a=TAU*(i/n+.25),c=cos(a),sn=sin(a)
    const [y,w,r,z=0]=shoulder[j]
    const deltoid=4*smooth(-132,-36,y)*smooth(65,13,y)
    const bicep=sin((y+253)/156*PI)*smooth(-260,-213,y)*smooth(-76,-128,y)
    const tone=.98-.15*smooth(.11,-.87,s*sn)*smooth(-168,0,y)-.113*smooth(-249,-298,y)+.031*cos(3*a-y*.012)
    return [w*sn+deltoid*s,y,r*c+z-3.1*bicep,ink?152+444*i/n:958,
      ink?clamp(909+(-y-76)*1.03,907,1010):973,shade(color,tone)]
  },false,true)
  const f=new Batch(m.wardrobe??m.solid)
  surface(f,n,forearm.length-1,(i,j)=>{
    const a=TAU*(i/n+.25),c=cos(a),sn=sin(a),[y,w,r,z=0]=forearm[j]
    const tone=.937+.044*s*sn+.026*cos(2*a+y*.017)-.098*smooth(-21,19,y)
    return [w*sn,y,r*c+z,965,962,shade(color,tone)]
  },false,true)
  const top=b.count-1-n
  for(let k=1;k<n-1;k++){
    b.idx.push(top,top+k,top+k+1)
    f.idx.push(0,k+1,k)
  }
  const elbow=new JointSkin(b,n,0,f.count-n-1,.0445,color)
  if(s<0)timepiece(f,s)
  const hand=new Hand(f,s,color)
  plain(f,hand.start)
  return {b,f,hand,elbow}
}

const trousers:Section[]=[
  [-378,94,98],[-375,97,101],[-369,96,101],[-361,96,101],[-356,93,97],
  [-324,91,99],[-279,94,102],[-205,92,106],[-141,91,111],[-91,89,112],
  [-67,88,113],[-38,84,106],[9,74,94]
]
function cargo(b:Batch,s:number){
  const offset=s===1?512:0
  const begin=b.count
  const sides=20
  surface(b,sides,trousers.length-1,(i,j)=>{
    const a=TAU*(i/sides-s*.25),sn=sin(a),c=cos(a)
    const [y,w,r]=trousers[j]
    const crease=(sin(5*a-y*.019)*2.2+cos(9*a+y*.01)*1.63+cos(y*.093+sn*5)*1.7)
    const cloth=shade(white,(j===0?.52:j===3?.76:.9+.029*crease)*(.98-.46*smooth(-119,-67,y)))
    const x=sign(sn)*Math.pow(abs(sn),.87)*(w+crease)
    const z=sign(c)*Math.pow(abs(c),.87)*(r+crease)
    return [x,y+5*sin(a*3)*smooth(-245,-378,y),z,offset+18+i*476/sides,876-(y+378)*.974,cloth]
  },false,true)
  // Turned lower edge and the interior visible at the knee.
  for(let i=1;i<sides-1;i++)b.idx.push(begin,begin+i+1,begin+i)
  // Each bellows pocket follows the thigh's curve. Fold the flap back over
  // its pleated front and press both ends under a small snap.
  const pouch=(flap:boolean)=>{
    const rows=flap?
      [[-231,12,.48],[-228,26,.91],[-224,27,1.2],[-221,26,.93],[-193,22,1],[-182,21,.82],[-177,3,.67],[-175,-7,.5]]:
      [[-336,-15,.49],[-333,7,.66],[-328,15,.86],[-321,15,1.06],[-306,17,.91],[-266,18,.91],[-225,16,.77],[-189,13,.55]]
    surface(b,14,rows.length-1,(i,j)=>{
      const t=(i-7)/7,z=-s*t*(flap?68:66)+5
      const [h,puff,k]=rows[j]
      const fold=flap?0:5.3*sin(12*t)*smooth(.41,.24,abs(t))
      const edge=smooth(.79,1,abs(t))
      const x=92-27*t*t+puff-24*edge+fold
      return [s*x,h+(flap?8*t*t:-4*t*t),z,offset+238+75*t,706-(h+218),
        shade(white,k*(1-.27*edge+.043*fold))]
    })
  }
  pouch(false);pouch(true)
  const metal=b.count
  for(const d of [-1,1]){
    const z=.005+d*.039
    b.tube([s*.103,-.211,z],[s*.112,-.211,z],.0068,0x484635,8,.0059)
    b.tube([s*.112,-.211,z],[s*.113,-.211,z],.0047,0xa29269,7)
  }
  plain(b,metal)
  // Two stitched welts over the back pockets.
  surface(b,12,4,(i,j)=>{
    const t=i/6-1
    return [61*t,[-156,-153,-148,-124,-119][j]+s*4*t,109.5-23*t*t+[0,8,9,9,-5][j],
      offset+364+57*t,666-9*j,shade(white,[.52,.88,1,.93,.63][j])]
  })
}

export function leg(m:PlayerPaint,s:number,racing=false){
  const color=racing?raceKit.skin:skin,n=racing?12:16
  const b=new Batch(m.wardrobe??m.solid),c=new Batch(m.wardrobe??m.solid)
  surface(b,n,1,(i,j)=>{
    const a=TAU*(i/n+.25)
    return [sin(a)*(69+j*6),-349+26*j,cos(a)*(75+4*j),966,957,shade(color,.91)]
  },false,true)
  if(racing){
    const start=b.count
    b.loft([[-.39,.089,.095],[-.369,.094,.096],[-.338,.089,.092],[-.213,.09,.108],[-.076,.086,.108],[.013,.073,.087]],raceKit.shorts,16,.88)
    b.loft([[-.373,.096,.099],[-.348,.095,.099]],0xf38b2f,12)
    b.box(s*.088,-.18,0,.016,.218,.05,0x21465b)
    plain(b,start)
  }else cargo(b,s)
  const calf=[
    [-398,39,42,0],[-349,35,41,0],[-328,35,40,0],[-300,37,42,3],
    [-253,42,49,11],[-211,50,57,16],[-178,56,64,18],[-143,58,67,17],[-113,60,65,15],[-84,59,62,10]
  ]
  surface(c,n,calf.length-1,(i,j)=>{
    const a=TAU*(i/n+.25),sn=sin(a)
    const [y,w,r,z]=calf[j]
    const k=.96+.06*sn*s+.03*cos(a*3+.43)
    return [w*sn,y,z+cos(a)*r,949,966,shade(color,k)]
  },false,true)
  const knee=new JointSkin(b,n,0,c.count-n-1,.062,color)
  surface(c,16,4,(i,j)=>{
    const a=i*TAU/16
    const [y,r]=[[-389,44],[-365,43],[-332,43],[-312,43],[-308,41]][j]
    return [r*sin(a),y,r*cos(a)*1.07,622+i*13,1005-(y+389)*1.13]
  },false,true)
  return {b,c,knee,foot:trainer(m,s,racing)}
}

const vamp=[
  [-198,7,-50],[-195,23,-38],[-186,40,-26],[-172,48,-20],[-156,54,-17],
  [-137,57,-12],[-118,58,-5],[-100,58,4],[-82,57,14],[-64,56,24],
  [-48,53,34],[-29,52,42],[1,53,38],[27,52,36],[44,49,38],
  [61,43,41],[70,33,35],[74,18,24],[75,6,3]
]
function trainer(m:PlayerPaint,s:number,racing:boolean){
  const b=new Batch(m.wardrobe??m.solid)
  const accent=racing?0xd35434:0x206567,trim=0xdf824d
  const pale=0xe4e1d8,ink=0x23363a
  // The lowest section matches the analytical footprint used by soleHeight.
  b.loft([[-.095,.054,.134,0,-.061],[-.092,.058,.14,0,-.061],[-.085,.059,.141,0,-.061]],ink,20,.71)
  b.loft([[-.086,.059,.14,0,-.061],[-.082,.061,.143,0,-.061],[-.063,.061,.143,0,-.061],
    [-.055,.0605,.142,0,-.061],[-.051,.059,.141,0,-.061]],pale,20,.71)
  b.loft([[-.063,.0618,.1436,0,-.061],[-.06,.0618,.1436,0,-.061]],0xb4aa93,20,.71)
  plain(b,0)
  const width=16
  surface(b,width,vamp.length-1,(i,j)=>{
    const a=PI*(i/width-.5),[z,w,h]=vamp[j]
    const sn=sin(a),u=abs(sn)
    const side=sn*s>0,sidewall=u>.8
    const toe=j<4
    const material=toe?pale:j>=15?accent:sidewall?side&&j>=8&&j<=10?accent:0xd2d3ca:0xf5f2e9
    const y=-57+(h+57)*Math.pow(max(0,cos(a)),.65)
    return [w*sn,y,z,958,960,shade(material,.98-.13*u)]
  },true)
  // Laces follow the rounded tongue, clearing the leather on each side.
  const first=b.count
  for(let j=5;j<=10;j++){
    const [z,w,h]=vamp[j]
    for(const d of [-1,1]){
      const x=w*.531*d
      const y=-55+(h+57)*.89
      b.tube([x*.001,(y-2)*.001,z*.001],[x*.001,(y+1.5)*.001,z*.001],.005,0x908a7e,7)
      b.tube([x*.001,(y+2)*.001,z*.001],[0,(h+3)*.001,(z+(j%2?3:-3))*.001],.0027,j===5?0xd9d0ba:0xfefdf5,5)
    }
  }
  b.box(0,.035,-.048,.033,.006,.016,accent)
  b.box(0,.038,-.047,.017,.002,.004,trim)
  b.box(0,-.004,.074,.032,.054,.007,accent)
  b.box(0,.02,.077,.018,.047,.006,trim)
  for(let j=0;j<2;j++)b.box(0,.027-j*.007,.0804,.014,.002,.0009,pale)
  plain(b,first)
  return b
}
