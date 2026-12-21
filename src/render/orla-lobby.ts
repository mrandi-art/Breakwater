import * as T from 'three'
import {abs,cos,PI,sin,TAU} from '../core/math'
import {ceiling,door,lobbyY,planters,settees,tables,trolley} from '../world/orla'
import {Batch,shade} from './mesh'
import type {Tint,XYZ} from './mesh'
import {berry,brass,bright,coral,deep,ink,ivory,jade,oak,rosette,sign,terrazzo,turquoise} from './orla-art'
const sides=[-1,1]
const flat={cast:false,receive:false}

function panelling(b:Batch,lights:Batch){
  b.box(0,2.81,-15.993,26,5.47,.08,oak)
  for(let i=-14;i<=14;i++){
    const x=i*.88
    b.panel(x,2.81,-15.939,.85,5.45,0x582d26,0xae6b38)
    b.panel(x+.41,2.81,-15.93,.023,5.45,brass)
  }
  for(const s of sides){
    for(const a of [b,lights])a.frame(s*12.981,0,-8,-s*PI/2)
    for(let i=0;i<8;i++){
      const x=(i-3.5)*2
      b.panel(x,2.799,.04,2,5.45,jade,deep)
      b.box(x+.952,2.799,.053,.082,5.46,.123,brass)
      b.panel(x,2.61,.06,1.684,3.74,0x1f4f50,0x357274)
      rosette(b,x,2.364,.075,.706,0x448885)
      for(const k of sides){
        b.panel(x+k*.838,2.61,.073,.029,3.74,brass)
        b.panel(x,2.61+k*1.87,.074,1.701,.031,brass)
      }
      if(i%2){
        b.box(x,2.77,.19,.49,1.57,.24,brass)
        lights.box(x,2.77,.33,.334,1.38,.198,bright)
        for(const d of sides)b.box(x,2.77+d*.54,.343,.357,.065,.215,brass)
      }
    }
    for(const y of [.28,4.91,5.19])b.box(0,y,.117,16,.177,.173,brass)
    b.frame();lights.frame()
  }
  b.box(0,ceiling-.011,-8,26,.07,16,0xe5cfa1)
  for(let i=-6;i<=6;i++){
    const x=i*2.04
    b.box(x,5.43,-8,.115,.198,16,oak)
    if(abs(i)%2)for(const z of [-2,-7,-12]){
      lights.tube([x,5.29,z],[x,5.34,z],.107,bright,8)
    }
  }
  for(const x of [-8.56,0,8.56]){
    const z=x===0?-6.62:-5.97,r=x===0?1.72:.99
    for(const s of sides)b.tube([x+s*.67*r,5.48,z],[x+s*.67*r,4.42,z],.019,brass,5)
    for(const j of [0,1,2]){
      const y=4.65-j*.231,radius=r*(1-j*.205)
      b.tube([x,y,z],[x,y+.142,z],radius,brass,32)
      lights.tube([x,y-.13,z],[x,y,z],radius*.986,bright,32)
      for(let i=0;i<12;i++){
        const a=i*PI/6,dx=sin(a)*radius,dz=cos(a)*radius
        b.tube([x+dx,y-.167,z+dz],[x+dx,y+.11,z+dz],.026,brass,5)
      }
    }
    b.tube([x,4.0,z],[x,4.07,z],r*.48,deep,24)
    lights.tube([x,3.97,z],[x,4.012,z],r*.4,ivory,24)
  }
}

function reception(b:Batch,l:Batch,art:Batch){
  b.box(0,2.83,-15.835,8.99,5.23,.25,deep)
  for(let i=-18;i<=18;i++){
    const x=i*.235
    b.box(x,2.862,-15.68,.122,4.75,.136,jade,0x31757b)
  }
  b.box(0,2.97,-15.53,5.79,4.7,.225,deep)
  for(const s of sides){
    b.box(s*2.87,2.97,-15.392,.062,4.73,.087,brass)
    l.box(s*3.64,3.31,-15.432,.137,3.27,.122,bright)
    b.box(s*3.11,.75,-14.25,.66,1.28,3.68,oak)
    b.box(s*3.11,1.344,-14.25,.704,.106,3.73,ivory)
  }
  rosette(l,0,3.34,-15.395,1.62,bright)
  sign(art,1,0,2.784,-15.391,5.25,.794)
  b.box(0,.735,-11.985,6.78,1.13,1.079,deep,jade)
  for(let i=-27;i<=27;i++){
    const x=i*.122
    b.box(x,.755,-11.423,.073,.937,.068,0x784127,0xb46a36)
  }
  for(const y of [.298,1.18])b.box(0,y,-11.363,6.81,.046,.07,brass)
  b.box(0,1.31,-11.98,6.91,.133,1.15,ivory)
  sign(art,2,0,.737,-11.361,3.42,.573)
  // Brass desk lamps, check-in screen, key rack, bell and ledgers.
  for(const s of sides){
    const x=s*2.65
    b.tube([x,1.376,-12],[x,1.422,-12],.213,brass,12)
    b.tube([x,1.38,-12],[x,2.025,-12],.039,brass,8)
    l.tube([x,1.858,-12],[x,2.18,-12],.33,ivory,14,.241)
    b.tube([x,2.174,-12],[x,2.21,-12],.245,brass,14)
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      const u=s*(1.548+j*.305),y=1.52+.182*k
      b.box(u,y,-15.289,.29,.169,.23,oak)
      b.box(u,y,-15.162,.145,.04,.024,brass)
    }
  }
  b.box(.55,1.422,-12,.45,.089,.28,ink)
  b.box(.55,1.594,-12,.133,.316,.105,ink)
  b.box(.55,1.777,-12,.833,.46,.085,ink)
  b.box(.55,1.77,-11.95,.169,.05,.009,brass)
  for(let i=0;i<3;i++)b.box(-1.62,1.431+.086*i,-11.94,.544,.082,.38,i===1?berry:jade)
  b.tube([1.42,1.382,-11.66],[1.42,1.437,-11.66],.149,ink,12)
  b.sphere(1.42,1.457,-11.66,.134,.086,.134,brass)
  b.sphere(1.42,1.555,-11.66,.034,.021,.034,bright,6)
}

export function liftFace(b:Batch,l:Batch,art:Batch,x:number,z:number,y=0){
  // Recessed paired doors and an illuminated brass surround.
  b.frame(x,y,z);l.frame(x,y,z)
  b.box(0,2.365,0,4.35,4.42,.21,deep)
  for(const s of sides){
    b.box(s*.72,1.862,.129,1.414,3.42,.103,0x886142,0xe3ba76)
    b.box(s*1.59,1.9,.224,.269,3.58,.25,brass)
    b.box(s*.097,1.877,.2,.032,3.426,.056,bright)
    b.box(s*.969,1.862,.188,.035,3.39,.045,bright)
    l.box(s*1.838,2.321,.148,.068,4.124,.068,bright)
    b.box(s*1.557,3.78,.167,.379,.348,.294,brass)
  }
  b.box(0,3.619,.201,2.99,.175,.215,brass)
  b.box(-1.586,1.468,.392,.225,.45,.086,ink)
  l.sphere(-1.587,1.456,.452,.067,.067,.038,turquoise,8)
  b.box(0,.212,.22,3.18,.083,.471,brass)
  sign(art,3,x,y+4.053,z+.249,3.048,.58)
  b.frame();l.frame()
}

export function sofa(b:Batch,x:number,y:number,z:number,facing:number,width:number,paint:Tint){
  b.frame(x,y,z,facing)
  b.box(0,.29,0,width-.143,.23,1.033,brass)
  b.box(0,.485,0,width,.29,1.124,shade(paint,.71))
  b.box(0,.84,-.431,width,.65,.288,paint)
  const pitch=(width-.28)/4
  for(let i=0;i<4;i++){
    const k=pitch*(i-1.5)
    b.box(k,.68,.096,pitch-.011,.161,.883,paint,shade(paint,1.25))
    b.box(k,.964,-.303,pitch-.013,.44,.225,paint,shade(paint,1.27))
    b.sphere(k,.977,-.182,.029,.03,.026,brass,5)
  }
  for(const s of sides){
    b.box(s*(width*.5-.091),.78,0,.196,.346,1.096,paint)
    b.sphere(s*(width*.5-.5),.981,-.076,.247,.232,.115,s<0?coral:ivory,6,[.14,s*.31,.24])
  }
  b.frame()
}
export function palm(b:Batch,x:number,y:number,z:number,h:number){
  b.frame(x,y,z)
  b.tube([0,.18,0],[0,.283,0],.412,deep,12)
  b.tube([0,.28,0],[0,.91,0],.411,jade,12,.533)
  b.tube([0,.861,0],[0,.936,0],.542,brass,12)
  b.tube([0,.931,0],[0,.941,0],.472,0x392637,12)
  for(let i=0;i<15;i++){
    const a=i*2.4,k=.382+(i%7)*.097
    const dx=sin(a),dz=cos(a),height=(h-1.01)*(1.22-k*.71)
    const p=(r:number,d:number,up:number):XYZ=>[dx*r*k+d*dz,.935+up*height,dz*r*k-d*dx]
    const tint=i%2?0x468e5b:0x24654e
    const frond=(t:number,side:number)=>{
      const w=sin(PI*t)
      return p(.061+t*t,side*w*.126,1.46*t-.55*t**3-.066*w*abs(side))
    }
    for(let j=0;j<6;j++){
      const t=j/6,u=t+.1662
      for(const side of sides){
        const a=frond(t,0),c=frond(u,side),d=frond(u,0),e=frond(t,side)
        b.quad(a,e,c,d,shade(tint,.47))
        b.quad(d,c,e,a,shade(tint,1+.22*side))
      }
    }
    if(i%5===0){
      const end=p(.312,0,1.16)
      b.tube(p(.03,0,0),end,.016,jade,5)
      b.sphere(...end,.06,.202,.061,coral,5,[dx*.58,0,dz*.58])
    }
  }
  b.frame()
}

function baggageCart(b:Batch){
  b.frame(trolley.z-door.z,0,door.x-trolley.x)
  b.box(0,.422,0,1.83,.123,.85,brass)
  b.box(0,.493,0,1.77,.053,.788,berry)
  for(const s of sides){
    for(const k of sides)b.tube([s*.678,.296,k*.349],[s*.678,.296,k*.252],.11,ink,9)
    b.tube([s*.812,.49,0],[s*.812,1.84,0],.045,brass,8)
    b.tube([s*.812,1.84,0],[s*.477,2.065,0],.046,brass,8)
    const x=s*.375,h=s<0?.94:.633
    b.box(x,.52+h/2,0,.659,h,.523,s<0?0x992d2b:0x27766a)
    for(const k of sides)b.box(x+k*.202,.52+h/2,0,.05,h+.018,.55,0xd9a16b)
    b.box(x,.64+h,0,.27,.052,.06,ink)
    for(const k of sides)b.box(x+.106*k,.58+h,0,.029,.139,.05,brass)
  }
  b.tube([-.495,2.065,0],[.495,2.065,0],.046,brass,8)
  b.sphere(0,2.176,0,.09,.103,.093,brass)
  b.frame()
}

function lounge(b:Batch){
  baggageCart(b)
  for(const s of settees){
    const side=s.depth>s.width
    sofa(b,s.u,0,s.v,side?(s.u<0?PI/2:-PI/2):PI,side?s.depth:s.width,side?berry:jade)
  }
  for(const p of tables){
    const x=p.z-door.z,z=door.x-p.x
    b.tube([x,.181,z],[x,.24,z],.53,brass,14)
    b.tube([x,.223,z],[x,.643,z],.32,oak,12)
    b.tube([x,.594,z],[x,.662,z],.81,brass,24)
    b.tube([x,.662,z],[x,.713,z],.79,ivory,24)
    b.box(x+.161,.75,z+.175,.412,.066,.281,deep)
    b.box(x+.161,.777,z+.174,.12,.016,.213,brass)
    b.sphere(x-.23,.903,z-.12,.136,.201,.136,coral)
    for(const k of [-1,0,1]){
      b.tube([x-.23,.94,z-.12],[x-.23+k*.122,1.29,z-.12],.01,jade,4)
      b.sphere(x-.23+k*.122,1.29,z-.12,.081,.069,.082,k?bright:ivory,6)
    }
  }
  for(const p of planters)palm(b,p.z-door.z,0,door.x-p.x,2.83)
}

function sunDial(b:Batch,l:Batch,art:Batch,group:T.Group,paint:T.Material){
  const x=-8.56,y=2.859,z=-15.52
  b.frame(x,y,z);l.frame(x,y,z)
  b.box(0,-.281,-.197,4.41,4.52,.352,deep)
  b.tube([0,0,-.117],[0,0,.04],1.886,brass,48)
  b.tube([0,0,.041],[0,0,.061],1.796,jade,48)
  for(let i=0;i<60;i++){
    const a=i*TAU/60
    const p=(r:number):XYZ=>[sin(a)*r,cos(a)*r,.081]
    if(i%5===0){
      l.tube(p(1.444),p(1.704),.046,bright,6)
      b.tube(p(.32),p(1.24),.091,0x3a9790,5,.026)
    }else b.tube(p(1.594),p(1.7),.022,ivory,5)
  }
  l.sphere(0,0,.223,.153,.153,.093,bright,10)
  sign(art,4,x,.691,z+.036,3.52,.525)
  const hands=[0,1,2].map(i=>{
    const a=new Batch(paint)
    if(i===2){
      // A single orbiting sun completes a turn every game day.
      a.sphere(0,1.813,.177,.138,.138,.068,coral,9)
    }else{
      a.box(0,i?.534:.344,.131+i*.05,i?.062:.109,i?1.59:1.06,.036,i?ivory:bright)
      a.sphere(0,i?1.321:.856,.128+i*.05,.077,.077,.038,brass)
    }
    const mesh=a.finish(group,{...flat,name:'Sun Dial'})!
    mesh.position.set(x,y,z)
    return mesh
  })
  return (hours:number,ring:number)=>{
    hands[0].rotation.z=-hours*PI/6
    hands[1].rotation.z=-hours*TAU
    hands[2].rotation.z=-hours*PI/12+PI
    hands[2].scale.setScalar(1+.047*ring)
  }
}

export function lobbyScene(group:T.Group,paint:T.Material,glow:T.Material,signs:T.Material){
  const b=new Batch(paint),l=new Batch(glow),art=new Batch(signs)
  const floor=new Batch(new T.MeshBasicMaterial({map:terrazzo()}))
  floor.plane(0,lobbyY,-8,26,16,0xffffff)
  floor.finish(group,{...flat,name:'Orla · terrazzo'})
  panelling(b,l)
  reception(b,l,art)
  liftFace(b,l,art,8.56,-15.852)
  lounge(b)
  const tick=sunDial(b,l,art,group,glow)
  b.finish(group,{...flat,name:'Orla · lobby'})
  art.finish(group,{...flat,name:'Orla · wayfinding'})
  l.finish(group,{...flat,name:'Orla · pendants'})
  return tick
}
