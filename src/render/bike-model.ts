import * as T from 'three'
import {cos,PI,sin,TAU} from '../core/math'
import {motorcycles} from '../world/motorcycles'
import type {BikeKind} from '../world/motorcycles'
import type {Materials} from './materials'
import {Batch,shade} from './mesh'
import type {Tint,XYZ} from './mesh'

type Paint=Pick<Materials,'detail'|'paint'|'chrome'|'matte'|'rubber'>
const black=0x161b23,tyre=0x21242a,rim=0x303947,alloy=0xb8bdc3,silver=0xd0d5d3
const gold=0xe5a43c,amber=0xffa234,seat=0x332323,steel=0x545d64,white=0xe9f0e6

function wheel(m:Paint,sport:boolean,front:boolean,r:number,width:number,colour:number){
  const group=new T.Group(),b=new Batch(m.detail)
  group.name=front?'Front wheel':'Rear wheel'
  const side=front?1:-1
  const bead=width*.827,rimY=r-1.54*bead
  const g=new T.TorusGeometry(r-bead,bead,10,32)
  g.rotateY(PI/2).scale(width/bead,1,1)
  b.add(g,tyre)
  g.dispose()
  for(const s of [-1,1]){
    b.ring(s*width*.62,0,0,rimY,.019,sport?black:alloy,[0,PI/2,0],28)
    b.ring(s*width*.758,0,0,rimY+.019,.006,sport?colour:0xd8c9af,[0,PI/2,0],32)
  }
  b.tube([-.094,0,0],[.094,0,0],.056,steel,12)
  const n=sport?5:14
  for(let i=0;i<n;i++){
    const a=i*TAU/n
    for(const d of [-1,1]){
      const twist=a+d*(sport?.239:.276)
      const from:XYZ=[d*width*.395,.044*sin(a),.044*cos(a)]
      const to:XYZ=[d*width*.45,rimY*sin(twist),rimY*cos(twist)]
      b.tube(from,to,sport?.022:.005,sport?rim:alloy,sport?5:3,sport?.012:.005,false)
    }
  }
  const disc=front?.158:.125
  b.tube([.061*side,0,0],[.075*side,0,0],disc,0x8d98a1,26)
  b.tube([.075*side,0,0],[.081*side,0,0],disc*.57,sport?gold:steel,16)
  b.ring(.078*side,0,0,disc*.77,.005,steel,[0,PI/2,0],22)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    b.tube([.074*side,.88*disc*cos(a),.88*disc*sin(a)],
      [.077*side,.88*disc*cos(a),.88*disc*sin(a)],.009,black,5)
  }
  b.finish(group,{name:'Tyre, rim and disc'})
  return group
}

/** Thin painted shells shaped over each tyre. World -Z is the nose. */
function guard(b:Batch,z:number,r:number,w:number,colour:Tint,start:number,end:number){
  const strip=(a:number,t:number):XYZ=>[w*t,r+(r+.055-.038*t*t)*cos(a),z+(r+.055-.038*t*t)*sin(a)]
  for(let j=0;j<16;j++){
    const a=start+(end-start)*j/16,c=start+(end-start)*(j+1)/16
    for(let k=0;k<4;k++){
      const l=-1+.5*k,u=l+.5
      b.quad(strip(a,l),strip(c,l),strip(c,u),strip(a,u),k===0||k===3?shade(colour,.74):colour)
      b.quad(strip(a,u),strip(c,u),strip(c,l),strip(a,l),black)
    }
  }
}

function pipe(b:Batch,p:XYZ[],r:number,colour:Tint,sides=7){
  for(let i=1;i<p.length;i++)b.tube(p[i-1],p[i],r,colour,sides)
}

function motor(b:Batch,metal:Batch,sport:boolean){
  b.tube([-.197,.424,.011],[.197,.424,.011],.177,black,16)
  for(const s of [-1,1]){
    const x=s*.195
    metal.tube([x,.426,.011],[s*.225,.426,.011],.138,sport?steel:alloy,16,.117)
    metal.tube([s*.221,.426,.011],[s*.231,.426,.011],.092,sport?black:steel,14)
    for(let i=0;i<6;i++){
      const a=TAU*i/6
      b.box(s*.229,.426+.105*cos(a),.011+.105*sin(a),.014,.02,.02,black)
    }
  }
  if(!sport)for(const d of [-1,1]){
    b.tube([0,.416,-.057],[0,.689,-.077+.175*d],.153,black,10)
    for(let j=0;j<7;j++){
      const y=.476+.029*j,z=-.077+(.046+.018*j)*d
      metal.tube([0,y,z],[0,y+.009,z+d*.005],.162,silver,10)
    }
    metal.tube([0,.662,-.077+d*.151],[0,.717,-.077+d*.186],.159,alloy,10,.141)
  }
}

function powertrain(b:Batch,metal:Batch,kind:BikeKind){
  const spec=motorcycles[kind],sport=kind==='sport',back=spec.wheelbase/2
  for(const s of [-1,1]){
    const x=s*.143,z=sport?.22:.28
    b.tube([x,.451,z],[x,spec.radius,back],sport?.062:.031,sport?alloy:steel,7,.038)
    metal.tube([x,.659,z-.07],[x,spec.radius,back],.019,steel,6)
    metal.tube([s*.154,spec.radius,back],[s*.169,spec.radius,back],.047,silver,9)
    pipe(b,[[x,.776,-.37],[x,.239,-.224],[x,.253,.273],[x,.601,z],[x,.791,-.339]],.032,black)
    const peg=spec.peg
    b.tube([x,peg.y+.099,peg.z],[s*peg.x,peg.y,peg.z],.028,steel)
    b.tube([s*(peg.x-.081),peg.y,peg.z],[s*(peg.x+.074),peg.y,peg.z],.024,tyre)
    if(!sport){
      metal.tube([x,.376,back-.14],[x,.718,back-.301],.037,alloy)
      for(let i=0;i<9;i++)b.ring(x,.473+i*.022,back-.184-i*.01,.045,.008,black,[PI/2-.441,0,0],9)
    }
  }
  b.tube([-.176,spec.radius,back],[.176,spec.radius,back],.033,black)
  if(sport){
    for(const s of [-1,1])pipe(metal,[[.1*s,.542,-.333],[.08*s,.195,-.27],[.086*s,.151,.145],[.207,.236,.424]],.032,steel)
    b.tube([.221,.217,.298],[.221,.445,.768],.091,black,10,.073)
    metal.tube([.221,.231,.333],[.221,.424,.719],.094,steel,10,.085)
    metal.tube([.221,.436,.756],[.221,.458,.787],.076,silver,10,.061)
    b.tube([.221,.458,.787],[.221,.46,.79],.052,black,10)
  }else for(const k of [0,1]){
    const y=.216+k*.156,z=1.004-k*.116
    pipe(metal,[[.149,.631,k?.104:-.222],[.215,.525,k?.214:-.308],[.226,y+.066,k?.22:-.268],
      [.232,y,k?.303:-.056],[.232,y,z-.421]],.036,silver)
    metal.tube([.232,y,z-.666],[.232,y,z],.058,alloy,12,.069)
    b.tube([.232,y,z],[.232,y,z+.004],.055,black,12)
  }
  motor(b,metal,sport)
}

// A curved lacquer tank with a pair of painted teardrop insets.
function classic(b:Batch,paint:Batch,metal:Batch,c:number){
  paint.loft([[.676,.113,.227,0,-.136],[.736,.171,.257,0,-.154],
    [.83,.203,.299,0,-.177],[.91,.169,.263,0,-.199],[.97,.082,.151,0,-.248],
    [.979,.042,.062,0,-.258]],c,26,.85)
  b.loft([[.608,.126,.277,0,.346],[.672,.19,.32,0,.346],[.71,.175,.241,0,.266]],seat,20,.68)
  b.sphere(0,.723,.446,.184,.089,.157,seat,16)
  b.sphere(0,.762,.626,.161,.069,.191,seat,18)
  metal.tube([0,.977,-.262],[0,.991,-.262],.046,silver,12)
  for(const s of [-1,1]){
    paint.sphere(s*.182,.829,-.186,.024,.056,.168,white,16)
    metal.sphere(s*.205,.832,-.195,.008,.019,.087,gold,10)
    b.box(s*.215,.465,.13,.063,.09,.107,black)
    pipe(metal,[[.19*s,.585,.263],[.187*s,.619,.438],[.15*s,.71,.814],
      [.113*s,.723,1.02]],.018,silver)
    metal.sphere(.162*s,.744,.62,.019,.022,.093,silver,9)
  }
  guard(paint,.862,.334,.118,c,-.714,1.476)
  metal.tube([-.17,.721,.952],[.17,.721,.952],.014,alloy)
}

function racer(b:Batch,paint:Batch,metal:Batch,lamp:Batch,c:number){
  const dark=shade(c,.46)
  // Tank, full side fairings and undertray.
  paint.loft([[.661,.152,.197,0,-.091],[.78,.175,.241,0,-.111],[.938,.217,.257,0,-.107],
    [1.012,.18,.167,0,-.101],[1.048,.093,.084,0,-.125]],c,22,.71)
  b.loft([[.14,.164,.261,0,.038],[.219,.221,.381,0,.042],[.426,.211,.316,0,.038]],black,14,.37)
  b.loft([[.684,.116,.231,0,.32],[.768,.151,.259,0,.309],[.82,.132,.211,0,.296]],black,14,.42)
  paint.loft([[.737,.11,.148,0,.515],[.846,.172,.209,0,.529],[.929,.156,.201,0,.586],
    [.963,.111,.113,0,.653]],c,14,.48)
  b.sphere(0,.944,.516,.155,.049,.201,black,14)
  b.box(0,.607,-.349,.329,.419,.057,black)
  for(let i=0;i<10;i++)b.box(0,.505+i*.025,-.379,.295,.009,.015,steel)
  for(const d of [-1,1]){
    paint.loft([[.179,.035,.214,.178*d,.143],[.31,.054,.334,.187*d,-.019],
      [.556,.052,.189,.222*d,-.211],[.747,.074,.225,.2*d,-.255],
      [.927,.057,.241,.196*d,-.37],[1.009,.03,.144,.156*d,-.449]],c,12,.47)
    b.loft([[.41,.011,.025,.249*d,-.105],[.626,.028,.123,.27*d,-.193],
      [.687,.021,.096,.268*d,-.187]],black,8,.52)
    for(let k=0;k<3;k++)b.tube([.294*d,.49+k*.038,-.151],[.286*d,.57+k*.037,-.265],.009,steel,4)
    paint.loft([[.635,.018,.015,.212*d,-.637],[.767,.096,.172,.183*d,-.536],
      [.912,.104,.195,.167*d,-.544],[1.002,.027,.106,.183*d,-.534]],dark,10,.643)
    b.tube([.033*d,.824,-.751],[.211*d,.88,-.673],.066,black,7,.051)
    lamp.tube([.053*d,.819,-.804],[.21*d,.872,-.72],.031,0xe2f7ff,7,.014)
    paint.tube([.031*d,.891,-.766],[.236*d,.941,-.666],.037,white,5,.018)
    paint.tube([.274*d,.731,-.161],[.27*d,.83,-.405],.025,white,4,.017)
    metal.tube([.128*d,.722,.416],[.182*d,.381,.459],.018,steel)
    metal.tube([.117*d,.742,.596],[.185*d,.378,.455],.017,steel)
    b.tube([.133*d,.571,.648],[.132*d,.671,.837],.025,black)
  }
  paint.loft([[.726,.018,.031,0,-.723],[.851,.141,.158,0,-.63],[.966,.213,.104,0,-.557],
    [1.022,.173,.069,0,-.515]],c,14,.69)
  b.loft([[.95,.202,.106,0,-.572],[1.083,.174,.066,0,-.482],
    [1.182,.146,.031,0,-.413]],0x20394a,18,.89)
  metal.tube([0,1.046,-.13],[0,1.058,-.13],.043,alloy,12)
  guard(b,.707,.32,.117,black,-1.07,.154)
}

function steering(m:Paint,parent:T.Group,kind:BikeKind,c:number){
  const spec=motorcycles[kind],sport=kind==='sport',front=-spec.wheelbase/2
  const b=new Batch(m.detail),metal=new Batch(m.chrome),paint=new Batch(m.paint),lamp=new Batch(m.matte)
  const fork=new T.Group(),bars=new T.Group()
  bars.position.z=spec.neck.z
  fork.position.z=front
  const head=sport?.921:1.023
  const offset=spec.neck.z-front
  for(const d of [-1,1]){
    const x=d*.121,a:XYZ=[x,spec.nose-.036,0],z:XYZ=[x,head,offset]
    metal.tube(a,z,.033,alloy,10)
    b.tube(a,[x,spec.nose+.247,offset*.34],.049,sport?steel:black,9,.046)
    metal.tube([x,spec.nose+.33,offset*.454],[x,head-.054,offset*.92],.038,sport?gold:silver,9)
    b.tube([0,spec.nose,0],[x*1.32,spec.nose,0],.045,steel,9)
    b.box(x*.86,spec.nose+.108,.064,.079,.109,.109,sport?gold:steel)
    if(!sport){
      metal.tube([x,head-.156,offset-.073],[x*1.74,head-.153,offset-.075],.018,alloy)
      lamp.sphere(x*1.75,head-.151,offset-.11,.046,.044,.035,amber,8)
    }
  }
  guard(paint,0,spec.nose,sport?.09:.111,c,-1.024,.859)
  if(!sport){
    const z=offset-.21
    b.tube([0,.972,offset],[0,.972,z],.129,black,12,.146)
    metal.tube([0,.972,z+.056],[0,.972,z-.051],.148,alloy,18,.151)
    lamp.sphere(0,.972,z-.047,.132,.131,.036,0xfff4cb,16)
    metal.tube([-.119,.97,z-.084],[.119,.97,z-.084],.008,alloy,5)
  }
  b.finish(fork)
  paint.finish(fork)
  metal.finish(fork)
  lamp.finish(fork,{name:'Headlamp',cast:false})
  const controls=new Batch(m.detail),trim=new Batch(m.chrome)
  controls.tube([-.156,head,.006],[.156,head,.006],.046,steel)
  const {x,y,z}=spec.gripPoint
  const back=z-spec.neck.z
  for(const d of [-1,1]){
    pipe(trim,[[0,head,0],[d*.15,head+.031,.017],[d*(x-.118),y,back-.036],[d*(x+.069),y,back]],.021,alloy)
    controls.tube([d*(x-.081),y,back],[d*(x+.073),y,back],.024,black,10)
    controls.box(d*(x-.095),y,back-.014,.041,.072,.072,black)
    trim.tube([d*(x-.129),y+.018,back-.055],[d*(x+.036),y-.008,back-.077],.008,alloy)
    const h=sport?1.137:y+.164
    trim.tube([d*(x-.12),y,back-.036],[d*(x-.01),h,-.049],.011,steel)
    controls.sphere(d*x,h,-.072,.081,.049,.035,black,10)
    trim.sphere(d*x,h,-.058,.073,.044,.028,0x8094a2,10)
  }
  controls.tube([0,head,-.052],[0,head+.085,.016],.079,black,22,.073)
  trim.tube([0,head+.084,.0152],[0,head+.092,.0216],.073,silver,24,.071)
  controls.tube([0,head+.092,.0216],[0,head+.094,.0232],.066,black,24)
  for(const d of [-1,1]){
    const x0=(x-.099)*d
    controls.box(x0,y+.027,back+.017,.036,.031,.036,d===1?0xc33a21:0x454b53)
    controls.box(x0,y+.006,back+.021,.037,.011,.033,d===1?0x363d47:0x8da5ac)
    trim.tube([d*.116,head+.023,.01],[d*.116,head+.046,.013],.022,alloy,9)
    controls.tube([d*.116,head+.045,.013],[d*.116,head+.05,.014],.013,black,6)
    pipe(controls,[[d*(x-.089),y-.017,back-.028],[d*(x-.114),y-.037,back-.099],
      [d*.168,head+.031,-.097],[d*.041,head+.018,-.115]],.007,black)
  }
  controls.finish(bars)
  trim.finish(bars)
  parent.add(fork,bars)
  return {fork,bars}
}

export function bikeModel(m:Paint,kind:BikeKind,colour:number){
  const spec=motorcycles[kind],c=spec.colors[colour],sport=kind==='sport'
  const root=new T.Group()
  root.name=spec.name
  const b=new Batch(m.detail),metal=new Batch(m.chrome),paint=new Batch(m.paint)
  const lamps=new Batch(m.matte),stop=new Batch(m.matte)
  const back=spec.wheelbase/2
  powertrain(b,metal,kind)
  if(sport)racer(b,paint,metal,lamps,c)
  else classic(b,paint,metal,c)
  const {fork,bars}=steering(m,root,kind,c)
  const rear=wheel(m,sport,false,spec.radius,spec.tyre,c)
  const front=wheel(m,sport,true,spec.nose,sport?.062:.076,c)
  rear.position.set(0,spec.radius,back)
  front.position.set(0,spec.nose,0)
  root.add(rear)
  fork.add(front)
  const y=sport?.892:.628,z=sport?.811:1.119
  b.box(0,y,z,.214,.077,.065,black)
  lamps.box(0,y+.021,z+.036,.191,.018,.019,0xfe3929)
  stop.box(0,y-.006,z+.041,.181,.031,.023,0xff2619)
  const low=sport?.61:.481,plate=back+.335
  for(const s of [-1,1]){
    b.tube([.074*s,y-.036,z],[.052*s,low,plate],.013,steel,5)
    b.tube([.061*s,low+.074,plate-.047],[.16*s,low+.074,plate-.058],.016,black,5)
    lamps.box(.163*s,low+.076,plate-.061,.055,.026,.032,amber)
  }
  b.box(0,low,plate,.196,.132,.02,black)
  b.box(0,low,plate+.013,.176,.11,.013,white)
  b.box(0,low+.038,plate+.021,.176,.019,.009,0xda7030)
  for(let j=0;j<5;j++)b.box((j-2)*.028,low-.008,plate+.021,.016,.041-(j%2)*.009,.006,rim)
  const stand=new T.Group(),kick=new Batch(m.detail)
  stand.position.set(-.143,.247,.065)
  kick.tube([0,0,0],[-.196,-.205,.091],.019,steel,6)
  kick.box(-.196,-.205,.096,.048,.024,.109,black)
  kick.finish(stand)
  root.add(stand)
  b.finish(root,{name:'Chassis'})
  paint.finish(root,{name:'Bodywork'})
  metal.finish(root,{name:'Chrome'})
  lamps.finish(root,{name:'Lamps',cast:false,receive:false})
  const brake=stop.finish(root,{name:'Brake light',cast:false,receive:false})!
  return {root,front,rear,fork,bars,stand,brake}
}
