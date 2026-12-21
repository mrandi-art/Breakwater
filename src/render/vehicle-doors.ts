import { PI } from '../core/math'
import type { Batch, XYZ } from './mesh'
import { roofPanel, roofPosts } from './coachwork'
import { accent, bezel, mirrorMount, roofSkin, station, surface } from './vehicle-shape'
import type { Door, Sections, Shape } from './vehicle-shape'

const black=0x15161b,seal=0x25252a,steel=0xabaaac,bright=0xe3e1d8,paint=0xffffff

// Upholstery is shared by the cards, instruments and seat panels.
const palettes={
  // outer leather, insert, piping, dash, dash trim
  cabrio:[0x915337,0xe1b683,0xffdfa1,0x49312b,0x8f4a29],
  coupe:[0x322b30,0xab3028,0xea5337,0x22232a,0x4c4a4b],
  sedan:[0x60473a,0xb99678,0xe9c9a1,0x3d3230,0x88462c],
  suv:[0x413e3b,0xb1a894,0xe2ab62,0x353130,0x746056],
  truck:[0x352b28,0x805739,0xc9965e,0x2d2b2e,0x474343],
  limo:[0x633f34,0xe7d0ae,0xffdfa0,0x241d29,0x8b4c32],
  hatch:[0x273440,0x3aaf99,0xffd76a,0x252f38,0x53c6a9],
  muscle:[0x291916,0x9b3d24,0xffbd65,0x261b18,0x85452b],
  trail:[0x15404c,0xdfc298,0xffb832,0x142934,0x276176],
  crossover:[0x222838,0xb3a699,0x58e1ed,0x152637,0x24475a],
  hardtop:[0x201e23,0x972335,0xff6246,0x222026,0x4d3c44],
  lander:[0x2a3027,0xa58555,0xfcc373,0x25282b,0x645439],
  compact:[0x354053,0x929ba6,0x83b4fa,0x26303c,0x717f91],
  patrol:[0x1c2128,0x38414b,0x8493a1,0x222932,0x444a53],
}
export function upholstery(s:Shape){
  const [outer,insert,piping,dash,fascia]=palettes[s.kind]
  return {outer,insert,piping,dash,fascia}
}

function mirror(q:Sections,s:Shape,d:number,inside:boolean){
  const {big,W,H,open}=s
  const {x,y,z,u,h}=mirrorMount(s,d)
  const finish=roofSkin(q,s)
  const colour=big?seal:open?bright:finish.colour
  const housing=big?q.trim:open?q.chrome:finish.skin
  // Tapered stalk and a turned-in rear face on each door.
  q.trim.tube([d*(W-.105),H+.017,z],[x-d*u*.42,y-.01,z+.022],big?.049:.036,seal,7,.026,false)
  housing.frame(x,y,z,-d*.179)
  housing.loft([[-h,u*.71,.047],[-h*.57,u,.073],[h*.51,u,.079],[h,u*.78,.061]],colour,12,open?.63:.34)
  housing.frame()
  q.trim.frame(x,y,z,-d*.179)
  bezel(q.trim,0,0,.084,2*u-.013,2*h-.01,h*.58,black,.034)
  q.trim.frame()
  q.chrome.frame(x,y,z,-d*.179)
  // Only the eight glass vertices in a driver cabin use negative V. The
  // sign of U selects the lane. Damage and door hinges move the same face.
  bezel(q.chrome,0,0,.088,2*u-.032,2*h-.026,h*.44,0xa3b5bc,.008,0,
    inside?(u,v)=>[d+u-.5,v-2]:undefined)
  q.chrome.frame()
  if(big){
    q.metal.frame(x,y,z,PI-d*.179)
    accent(q.metal,-d*u*.16,.007,.081,u*1.33,.018,0xffb855)
    q.metal.frame()
  }
}

function card(q:Sections,s:Shape,d:number,leaf:Sections){
  const {l,W,H,open,big}=s
  const {outer,insert,piping,dash,fascia}=upholstery(s)
  const depth=l.back-l.front,mid=(l.front+l.back)*.5
  const x=d*(W-.146)
  // The sill belongs to the fixed floor and includes a brushed kick plate.
  q.trim.box(d*(W-.155),l.sill-.014,mid,.131,.04,depth+.016,seal)
  q.metal.box(d*(W-.153),l.sill+.009,mid,.089,.012,depth-.134,steel)
  for(const k of [-1,1])q.trim.plane(d*(W-.153+k*.023),l.sill+.016,mid,.008,depth-.221,black)
  for(const end of [-1,1]){
    const z=mid+end*(depth*.5+.023)
    q.cabin.box(x,(H+l.sill)*.5,z,.132,H-l.sill+.009,.047,seal)
    q.metal.box(d*(W-.104),H-.185,z,.053,.074,.049,steel)
    leaf.trim.box(x,(H+l.sill)*.5,z-end*.041,.035,H-l.sill+.009,.038,black)
  }
  for(const part of [leaf.cabin,leaf.trim,leaf.metal,leaf.chrome])part.frame(x,H,mid,-d*PI/2)
  const rise=H-l.sill
  const pull=d*depth*.132
  const arm=big?.299:.26
  leaf.cabin.box(0,-rise*.5,0,depth-.025,rise+.015,.036,outer)
  bezel(leaf.cabin,0,-.146,.032,depth-.132,.209,.045,insert,.017)
  bezel(leaf.cabin,0,-.064,.04,depth-.087,.048,.017,fascia,.016)
  accent(leaf.metal,0,-.086,.042,depth-.136,.008,open?bright:piping)
  // Inner grip and padded armrest track the existing hand targets.
  bezel(leaf.trim,pull,-.175,.042,.252,.093,.028,seal,.019)
  bezel(leaf.metal,pull,-.16,.056,.184,.034,.014,bright,.019,d*.042)
  leaf.cabin.loft([[-arm-.049,depth*.23,.036,d*.076,.037],[-arm-.012,depth*.298,.059,d*.05,.05],
    [-arm+.029,depth*.279,.046,d*.05,.056]],outer,8,.183)
  accent(leaf.cabin,d*.057,-arm+.004,.111,depth*.481,.009,piping)
  const y=-rise+.089
  bezel(leaf.trim,0,y,.049,depth-.14,big?.159:.121,.034,dash,.032)
  accent(leaf.cabin,d*.071,y+.039,.053,depth-.422,.015,outer)
  for(let i=-2;i<=2;i++){
    accent(leaf.trim,-d*(depth*.5-.201),y+.015*i,.054,.124-.005*i*i,.007,0x68666a)
  }
  leaf.cabin.box(0,.009,.004,depth-.006,.054,.118,outer)
  leaf.chrome.box(0,.038,-.037,depth-.006,.014,.029,open?bright:steel)
  for(const part of [leaf.cabin,leaf.trim,leaf.metal,leaf.chrome])part.frame()
}

function post(b:Batch,d:number,p:XYZ,t:XYZ,w:number,h:number,c:number){
  const around=([x,y,z]:XYZ):XYZ[]=>[[x-d*w,y,z-h],[x+d*w,y,z-h],[x+d*w,y,z+h],[x-d*w,y,z+h]]
  const base=around(p),tip=around(t)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    if(d>0)b.quad(base[i],tip[i],tip[j],base[j],c)
    else b.quad(base[i],base[j],tip[j],tip[i],c)
  }
}

// Wrap the driver's side of the pressed A-pillars in the same upholstery
// as the dash. Follow the door seal up to the narrower roof return.
function pillarLiner(q:Sections,s:Shape,d:number){
  const {outer,dash}=upholstery(s)
  const strip=(x:number,y:number,z:number,lip:number):XYZ[]=>[
    [0,lip],[-.015,lip+.006],[-.03,lip+.003],[-.035,lip-.003],
    [-.037,lip-.002],[-.064,.036],[-.07,.021],[-.069,-.017],[-.057,-.025]
  ].map(([u,v])=>[d*(x+u),y,z+v])
  surface(q.cabin,[strip(s.W-.087,s.H-.033,s.nose,.087),
    strip(s.roof.half,s.roof.y+.008,s.roof.front,.072)],
    [black,seal,dash,black,outer,outer,dash,dash,black],d>0)
}

// Keep each glass sheet a single quad. Fracture placement consumes front
// then rear, followed by the windows on the body and on the moving leaf.
function glass(q:Sections,s:Shape,door?:Door,inside=false){
  const {H,W,l,roof,nose,model,open,big,kind}=s
  const {front,back,end,half:u}=roof
  const w=W-.087
  const hi=open?model.height:roof.y-.017,lo=H+.039
  // A separate UV tile identifies the swept pane without splitting the
  // glass draw or changing the vertex indices used for damage.
  const tile=inside?2:0
  q.wind.quad([-w,lo,nose],[w,lo,nose],[u,hi,front],[-u,hi,front],open?0x506572:0x354f5d,tile,0,tile+1,1)
  q.trim.box(0,lo-.019,nose,2*w+.012,.055,.056,seal)
  if(open){
    q.chrome.tube([-u,hi,front],[u,hi,front],.024,bright,10)
    q.trim.box(0,hi-.016,front,2*u-.01,.023,.04,black)
  }else{
    const low=station(s,end).top+.012
    roofPanel(q,s)
    q.wind.quad([-w,low,end],[w,low,end],[u,hi,back],[-u,hi,back],0x19313e)
    q.trim.box(0,low,end,2*w,.038,.049,black)
  }
  if(!inside){
    // Slim adjustable mirror with dark rim and reflective insert.
    const y=hi-(open?.072:.057),z=front+.09
    q.metal.tube([0,hi,front],[0,y,z],.012,seal,6,.009,false)
    bezel(q.trim,0,y,z,.247,.08,.023,black,.063)
    q.trim.frame(0,y,z-.045,PI)
    bezel(q.trim,0,0,.012,.227,.067,.02,seal,.027)
    q.trim.frame()
    bezel(q.chrome,0,y,z+.004,.217,.06,.013,0x93a3a8,.006)
  }
  for(const d of [-1,1]){
    const foot:XYZ=[d*w,lo,nose],top:XYZ=[d*u,hi,front]
    if(open){
      q.chrome.tube(foot,top,.036,bright,9,.027)
      q.trim.tube([d*(w-.026),lo,nose],[d*(u-.028),hi,front],.019,black,6,.014,false)
      continue
    }
    roofPosts(q,s,d)
    if(inside)pillarLiner(q,s,d)
    const leaf=door?.side===d?door.q:q
    const rear=station(s,end).top+.012
    const a:XYZ=[d*w,H+.029,l.front+.017],b:XYZ=[d*w,H+.029,l.back-.029]
    const c:XYZ=[d*u,hi-.022,l.back-.058],e:XYZ=[d*u,hi-.022,front+.049]
    leaf.wind.quad(a,b,c,e,0x263e49)
    leaf.trim.tube(a,e,.022,seal,6,.024,false)
    leaf.trim.tube(e,c,.025,black,6,.024,false)
    post(leaf.trim,d,b,c,.023,.027,black)
    if(kind==='sedan')leaf.metal.tube([e[0]+d*.022,e[1],e[2]],[c[0]+d*.022,c[1],c[2]],.009,bright,5,.009,false)
    const join:XYZ=[d*w,H+.016,l.back+.014],lintel:XYZ=[d*u,hi-.009,l.back-.023]
    post(q.trim,d,join,lintel,.037,.039,seal)
    q.wind.quad(join,[d*w,rear,end],[d*u,hi,back],lintel,kind==='limo'?0x091426:0x162d39)
    q.chrome.tube(join,[d*w,rear,end],.019,big?steel:bright,6,.019,false)
    q.trim.tube(lintel,[d*u,hi-.009,back],.024,seal,6,.024,false)
    if(kind==='limo'){
      // Split the long rear glazing at the start of the coach door.
      for(const z of [.662,2.038]){
        post(q.trim,d,[d*w,H+.019,z],[d*u,hi,z-.018],.036,z<1?.061:.042,black)
        q.chrome.tube([d*(w+.04),H+.032,z],[d*(u+.04),hi-.021,z-.018],.009,bright,6,.009,false)
      }
      q.chrome.tube([d*(u+.025),hi-.004,l.back],[d*(u+.025),hi-.004,back],.013,bright,6,.013,false)
      q.chrome.tube([d*(u+.025),hi-.012,back],[d*(w+.029),rear,end],.013,bright,6,.013,false)
      leaf.chrome.tube([e[0]+d*.028,e[1],e[2]],[c[0]+d*.028,c[1],c[2]],.012,bright,6,.012,false)
    }
    if(kind==='compact'){
      // A fixed quarter-light behind the shorter rear door.
      post(q.trim,d,[d*w,H+.029,1.034],[d*(u+.009),hi,.798],.023,.034,seal)
      leaf.metal.tube([e[0]+d*.024,e[1],e[2]],[c[0]+d*.024,c[1],c[2]],.009,steel,6,.009,false)
    }
    if(kind==='lander'){
      post(q.body,d,[d*w,H+.017,1.31],[d*u,hi,1.27],.056,.079,paint)
      q.trim.tube([d*(w+.033),H+.041,1.342],[d*(w+.033),H+.041,end],.023,seal,6)
    }
    if(kind==='crossover'){
      post(q.trim,d,[d*w,H+.017,1.207],[d*u,hi,1.074],.027,.034,seal)
      q.metal.tube([d*(u+.02),hi-.007,l.back],[d*(u+.02),hi-.007,back],.009,steel,6,.009,false)
    }
    if(kind==='suv'){
      post(q.body,d,[d*w,H,1.338],[d*u,hi,1.31],.041,.061,paint)
      const x=d*(u-.092),y=model.height
      for(const t of [-.413,.62,1.631])q.trim.box(x,y-.007,t,.084,.087,.134,seal)
      q.trim.tube([x,y+.057,-.487],[x,y+.057,1.711],.032,seal,8)
      q.metal.tube([x,y+.079,-.424],[x,y+.079,1.673],.013,0x757579,6)
    }
  }
}

export function entrances(q:Sections,s:Shape,door?:Door,inside=false){
  const {H,W,l,roof,nose}=s
  glass(q,s,door,inside)
  const {outer,dash}=upholstery(s)
  for(const d of [-1,1]){
    const leaf=door?.side===d?door.q:q
    card(q,s,d,leaf)
    mirror(leaf,s,d,inside)
    for(const [a,b] of [[nose,l.front],[l.back,roof.end]]){
      const z=(a+b)*.5
      q.cabin.box(d*(W-.175),H-.197,z,.114,.403,b-a,dash)
      q.cabin.box(d*(W-.136),H+.008,z,.131,.055,b-a,outer)
      if(s.open)q.chrome.box(d*(W-.109),H+.038,z,.033,.014,b-a,bright)
    }
  }
}
