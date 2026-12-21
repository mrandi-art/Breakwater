import {steeringTilt} from './driver-pose'
import { lounge } from './aureline'
import { cos, min, PI, sin, TAU } from '../core/math'
import { shade } from './mesh'
import type { Batch, Tint, XYZ } from './mesh'
import { accent, bezel, clusterPosition, columnPosition, panelKind, surface } from './vehicle-shape'
import type { Shape, Sections } from './vehicle-shape'
import { upholstery } from './vehicle-doors'

const black=0x141419,seal=0x262529,steel=0x92979a,silver=0xdeddd7

// Coordinates are relative to the simulation's seat anchor. The cushion dips
// under the occupant and the outer rolls wrap around the thighs and shoulders.
function frontSeat(q:Sections,s:Shape,d:number){
  const {open,big,l}=s
  const sport=s.sport||s.kind==='muscle'||s.kind==='hardtop'||s.kind==='crossover'
  const {outer,insert,piping}=upholstery(s)
  const width=big?.294:sport?.271:.283
  const columns=[-1,-.924,-.763,-.617,-.481,0,.481,.617,.763,.924,1]
  const tones=[shade(outer,.58),outer,shade(outer,1.14),outer,insert,insert,insert,outer,
    shade(outer,1.14),outer,shade(outer,.58)]
  for(const b of [q.cabin,q.metal,q.trim])b.frame(d*l.seatX,l.seatY,l.seatZ)
  const floor=min(-.132,l.sill-l.seatY+.016)
  q.trim.box(0,(floor-.086)*.5,-.047,.444,-floor-.069,.438,black)
  const pad=[[-.393,-.094],[-.373,-.027],[-.306,-.008],[-.093,-.043],[.136,-.038]]
  const base=pad.map(([z,h],j)=>columns.map((t,i):XYZ=>{
    const roll=[-.042,.014,.046,.027,0,0][min(i,10-i)]
    return [t*width,h+roll*(j===0?.21:1),z+(j<2?.041*t*t:0)]
  }))
  surface(q.cabin,base,tones,true)
  for(const j of [0,10]){
    const edge=base.map(row=>row[j])
    surface(q.cabin,edge.map(([x,y,z])=>[[x*.92,-.136,z],[x,y,z]]),[shade(outer,.5),outer],j===0)
  }
  const seatBack=[[-.12,.971,.144],[.082,1,.125],[.227,.954,.141],
    [.399,sport?.987:.92,.157],[.491,.813,.184],[.522,.687,.204]]
  const roll=sport?.103:big?.076:.067
  const face=seatBack.map(([h,k,z],j)=>columns.map((t,i):XYZ=>{
    const shape=[-.58,.48,1,.48,0,0][min(i,10-i)]
    const lift=j===5?.077:j===4?.692:j===0?.31:1
    return [width*k*t,h-.019*t*t,z-shape*roll*lift]
  }))
  surface(q.cabin,face,tones,true)
  const rear=seatBack.map(([h,k,z],j)=>[-1,-.826,0,.826,1].map((t,i):XYZ=>{
    if(i===0||i===4)return face[j][i===0?0:10]
    const rounded=j===5?.071:j===0?.104:.139
    return [width*k*t,h-.019*t*t,z+rounded-.021*t*t]
  }))
  surface(q.cabin,rear,[outer,outer,shade(outer,.9),outer,outer])
  const crown=face[face.length-1],rim=rear[rear.length-1]
  const tip=q.cabin.vertex(0,.534,.244,0,1,0,outer)
  const loop=[...crown,...rim.slice(1,-1).reverse(),crown[0]]
  for(let i=0;i<loop.length;i++){
    q.cabin.vertex(...loop[i],0,1,0,outer)
    if(i)q.cabin.idx.push(tip,tip+i+1,tip+i)
  }
  // Follow the actual upholstery edge with the piping.
  for(const i of [2,8]){
    const sign=i===2?-1:1
    surface(q.cabin,face.slice(1).map(row=>{
      const [x,y,z]=row[i]
      return [[x-.004,y,z-.004],[x+.004,y,z-.004]]
    }),[piping],true)
    const x=sign*.087
    if(!sport)q.metal.tube([x,.497,.238],[x,.613,.26],.012,silver,6,.012,false)
  }
  if(open||sport){
    // Recessed map pocket on the exposed back of each seat.
    const dark=shade(outer,.63)
    const pocket=[[.042,.275,.159],[.253,.294,.188],[.293,.308,.184]]
    const rows=pocket.map(([y,z,w]):XYZ[]=>[[-w,y,z-.023],[-w+.027,y,z+.003],[w-.027,y,z+.003],[w,y,z-.023]])
    surface(q.cabin,rows,[dark,insert,insert,dark])
    const mouth=rows[2]
    q.cabin.quad(mouth[1],mouth[2],[.152,.29,.272],[-.152,.29,.272],dark)
    q.cabin.tube(mouth[1],mouth[2],.005,piping,5,.005,false)
  }
  const h=sport?.609:big?.632:.622
  const color=open||s.kind==='sedan'?insert:outer
  q.cabin.loft([[h-.107,.131,.058,0,.241],[h-.081,.164,.082,0,.239],
    [h+.064,.157,.077,0,.258],[h+.103,.119,.043,0,.258]],color,12,.486)
  if(sport){
    q.cabin.loft([[.444,.126,.041,0,.221],[.524,.153,.071,0,.232],[.61,.131,.048,0,.249]],outer,10,.35)
    bezel(q.cabin,0,h-.017,.337,.146,.048,.018,insert,.033)
    accent(q.cabin,0,h-.014,.338,.092,.013,piping)
  }
  for(const b of [q.cabin,q.metal,q.trim])b.frame()
}

// Longitudinal position of the backrest in metres from the car centre.
const rearSeatZ:Partial<Record<Shape['kind'],number>>={
  cabrio:.952,coupe:.948,suv:1.239,hatch:.94,muscle:1.24,trail:1.191,
  crossover:1.15,hardtop:1.225,lander:1.312,compact:.98,
}
function rearSeats(q:Sections,s:Shape){
  const {H,W,roof,l,kind,sport,open}=s
  const {outer,insert,piping,dash}=upholstery(s)
  const w=W-.169
  if(kind==='truck'){
    q.cabin.box(0,H-.286,roof.end-.041,2*w,.606,.097,dash)
    q.trim.box(0,H+.022,roof.end-.048,2*w,.058,.118,seal)
    return
  }
  const z=rearSeatZ[kind]??1.006
  const low=sport||kind==='muscle'||kind==='hardtop'
  const h=open?H+.197:low?H+.087:H+.121
  const start=open?.533:l.back
  const foot=open?.768:H-.095
  q.cabin.box(0,foot-.117,(start+z)*.5,2*w,.221,z-start+.052,dash)
  q.cabin.loft([[foot-.045,w-.033,.152,0,z-.159],[foot+.026,w,.206,0,z-.159],
    [foot+.072,w-.041,.17,0,z-.164]],insert,12,.16)
  q.cabin.loft([[foot-.042,w-.057,.067,0,z+.041],[foot+.052,w,.097,0,z+.057],
    [h-.036,w-.029,.092,0,z+.096],[h,w-.071,.05,0,z+.091]],outer,16,.259)
  for(const d of [-1,1]){
    const centre=d*w*.493
    const bottom=foot+.052
    // Keep the head pad low under the sloping rear screens.
    for(let i=-2;i<=2;i++){
      const x=centre+i*w*.136,dx=w*.065
      const row=(y:number,t:number):XYZ[]=>[[x-dx,y,t],[x,y,t-.016],[x+dx,y,t]]
      surface(q.cabin,[row(bottom,z-.043),row(h-.056,z-.01),row(h-.031,z+.008)],
        [shade(insert,.65),insert,insert],true)
    }
    if(!open&&!low){
      q.cabin.loft([[h-.03,.113,.054,centre,z+.094],[h+.033,.145,.072,centre,z+.098],
        [h+.114,.117,.048,centre,z+.105]],outer,10,.4)
    }
  }
  if(open){
    // Three soft folds curl back towards the boot lid.
    q.cabin.box(0,H+.019,1.221,2*w+.081,.108,.378,dash)
    for(let j=0;j<3;j++){
      const a=1.148+j*.095,y=H+.111-j*.012
      q.cabin.loft([[y-.061,w-.041,.036,0,a],[y-.019,w+.033,.062,0,a],[y+.024,w-.021,.029,0,a]],
        j===0?0x4a3d35:0x392f2b,12,.202)
    }
    for(const d of [-1,1])q.cabin.box(d*.541,H+.122,1.237,.067,.029,.297,outer)
    q.cabin.tube([-w+.093,h-.032,z-.003],[w-.093,h-.032,z-.003],.006,piping,5,.006,false)
  }else{
    const depth=roof.end-z
    q.cabin.box(0,H+.007,z+depth*.5,w*2,.048,depth,seal)
    if(kind==='suv')for(let i=-3;i<=3;i++)q.cabin.box(i*.183,H+.034,1.73,.017,.014,.68,dash)
  }
}

export function cabin(q:Sections,s:Shape,wheel?:Batch){
  const {l,W,nose,roof}=s
  const floor=min(l.sill-.036,l.seatY-.146)
  const end=s.kind==='truck'||s.kind==='limo'?roof.end:1.097
  q.trim.box(0,floor-.039,(end+nose)*.5,2*W-.285,.074,end-nose+.046,black)
  // Close the footwell below the glove compartment. A low eye can see
  // under the fascia when the car pitches on the brakes.
  const w=W-.105
  q.trim.quad([-w,floor-.022,nose+.012],[w,floor-.022,nose+.012],
    [w,s.H-.087,nose+.016],[-w,s.H-.087,nose+.016],seal)
  for(const d of [-1,1])frontSeat(q,s,d)
  if(s.kind==='limo')lounge(q,s)
  else rearSeats(q,s)
  dashboard(q,s,wheel)
}

function circle(b:Batch,x:number,y:number,z:number,r:number,c:Tint,n=12){
  const start=b.count
  for(let i=0;i<n;i++){
    const t=i*TAU/n
    b.vertex(x+r*cos(t),y+r*sin(t),z,0,0,1,c)
    if(i>1)b.idx.push(start,start+i-1,start+i)
  }
}

// Keep the exterior graduations batched with the body. The driver's variant
// leaves the same instrument housing clear for a single live display.
function instruments(q:Sections,s:Shape,x:number,y:number,z:number,live:boolean){
  const {sport,open,kind}=s
  const copper=open||kind==='truck'||kind==='muscle'
  const rim=copper?0xcba168:sport?0xb2b3bd:steel
  const lit=copper?0xffdc9b:sport?0xff6144:0x96dcd7
  bezel(q.cabin,x,y-.021,z,.529,.224,.068,seal,.091)
  q.cabin.frame(x,y-.021,z-.091,PI)
  bezel(q.cabin,0,0,0,.531,.224,.068,seal,.029)
  q.cabin.frame()
  bezel(q.trim,x,y,z+.008,.487,.168,.05,black,.017)
  if(live)return
  const dial=(x:number,r:number,n:number,needle:number)=>{
    circle(q.metal,x,y,z+.011,r,rim,20)
    circle(q.trim,x,y,z+.013,r*.91,0x182026,20)
    const ray=(angle:number,a:number,b:number,w:number,c:number)=>{
      const p=(r:number,k:number):XYZ=>[x+r*sin(angle)+k*cos(angle),y+r*cos(angle)-k*sin(angle),z+.016]
      q.lights.quad(p(a,w),p(b,w),p(b,-w),p(a,-w),c)
    }
    for(let i=0;i<=n;i++)ray(4.51*(i/n-.5),r*(i%2?.683:.572),r*.832,r*.033,i===n?0xef6d43:lit)
    ray(needle,-r*.17,r*.581,.0026,0xff7151)
    circle(q.metal,x,y,z+.018,r*.113,rim,8)
  }
  if(kind==='trail'){
    dial(x,.082,16,-2.03)
    for(const d of [-1,1]){
      dial(x+d*.16,.054,8,d*.69)
      accent(q.lights,x+d*.154,y-.066,z+.015,.059,.011,0xffb634)
    }
  }else if(kind==='muscle'){
    for(const d of [-1,1]){
      dial(x+d*.089,.081,14,d<0?-2.13:-1.37)
      dial(x+d*.207,.032,6,d*.43)
    }
  }else if(sport){
    dial(x,.076,14,-1.84)
    for(const d of [-1,1])for(let i=0;i<7;i++){
      const h=.019+i*.008
      accent(q.lights,x+d*(.101+i*.016),y-.027+h*.5,z+.014,.011,h,i<3?lit:0x513535)
    }
  }else{
    dial(x-.086,.071,12,-2.12)
    dial(x+.073,.071,12,-1.49)
    dial(x+.187,.038,6,.45)
    for(let i=0;i<4;i++)accent(q.lights,x-.187,y-.028+i*.017,z+.014,.029,.009,i===3?0x95723e:lit)
  }
}

// A recessed line of thread just inside the driver's grip. Keep the
// stitch faces in the wheel batch and in the same tilted plane as the rim.
function stitching(b:Batch,x:number,y:number,z:number,r:number,tube:number,tilt:number,tint:number){
  const lift=tube*.86
  const point=(a:number,d:number):XYZ=>[x+d*cos(a),y+d*sin(a)*cos(tilt)-lift*sin(tilt),
    z+d*sin(a)*sin(tilt)+lift*cos(tilt)]
  const inner=r-tube*.61,outer=inner+.0018
  for(let i=0;i<76;i++){
    const a=TAU*i/76
    b.quad(point(a,inner),point(a+.009,outer),point(a+.052,outer),point(a+.043,inner),tint)
  }
}

function steering(q:Sections,s:Shape,z:number,wheel?:Batch){
  const {l,open,sport}=s
  const {dash,fascia,piping}=upholstery(s)
  // Keep the driver's control targets in driver-pose.ts centred on the rim.
  const wood=s.kind==='muscle'
  const {x,y,z:h}=columnPosition(s.kind,l)
  const r=open?.168:.166,tilt=steeringTilt(s.kind)
  q.trim.tube([x,y-.102,z+.009],[x,y,h],.046,seal,10,.038,false)
  // The hub, rim, spokes and trim rotate as a unit on the player's car.
  // The shaft remains fixed to the dashboard.
  if(wheel)q={...q,trim:wheel,metal:wheel,cabin:wheel}
  const tube=open?.017:.019
  q.trim.ring(x,y,h,r,tube,open||wood?fascia:black,[tilt,0,0],wheel?52:24,wheel?10:6)
  if(wheel)stitching(wheel,x,y,h,r,tube,tilt,open||wood?0xe6ac68:piping)
  for(const a of [PI*.462,-PI*.462,PI]){
    const point=(depth:number,w:number):XYZ=>{
      const v=depth*cos(a)+w*sin(a)
      return [x+depth*sin(a)-w*cos(a),y+v*cos(tilt),h+v*sin(tilt)]
    }
    const k=open?.013:wood?.021:.029
    const [a0,b0,c0,d0]=[point(.034,k*1.39),point(.034,-k*1.39),point(r,-k),point(r,k)]
    q.metal.quad(a0,b0,c0,d0,open||wood?silver:steel)
    q.metal.quad([d0[0],d0[1],d0[2]-.016],[c0[0],c0[1],c0[2]-.016],
      [b0[0],b0[1],b0[2]-.016],[a0[0],a0[1],a0[2]-.016],seal)
    if(wood){
      for(const depth of [.088,.117,.143]){
        const [cx,cy,cz]=point(depth,0)
        circle(q.trim,cx,cy,cz+.004,.011,seal,8)
      }
    }else if(!open){
      const [cx,cy,cz]=point(.118,0)
      bezel(q.trim,cx,cy,cz+.01,a===PI?.029:.049,a===PI?.051:.038,.009,seal,.012)
      if(a!==PI)for(let j=-1;j<2;j++)accent(q.metal,cx+j*.012,cy,cz+.011,.008,.009,silver)
    }
    if(open)q.metal.tube(point(.039,0),point(r,0),.009,steel,5,.007,false)
  }
  if(open||wood){
    q.metal.tube([x,y,h-.031],[x,y,h+.018],.078,silver,wheel?40:16,.069)
    circle(q.cabin,x,y,h+.021,.056,dash,wheel?40:18)
    if(wheel){
      // Rolled aluminium lip, six countersunk fasteners and a horn bezel.
      wheel.ring(x,y,h+.019,.062,.0047,steel,[0,0,0],36)
      for(let i=0;i<6;i++){
        const a=TAU*i/6+PI/6,cx=x+.045*cos(a),cy=y+.045*sin(a)
        circle(wheel,cx,cy,h+.022,.0057,black,10)
        circle(wheel,cx,cy,h+.023,.0038,silver,8)
        accent(wheel,cx,cy,h+.0235,.005,.0012,seal)
      }
    }
  }else{
    bezel(q.cabin,x,y,h+.026,.204,.122,.043,seal,.072)
    if(wheel){
      bezel(wheel,x,y,h+.027,.188,.101,.038,0x33343a,.015)
      for(const d of [-1,1]){
        accent(wheel,x+d*.055,y+.002,h+.028,.033,.002,steel,d*.17)
        accent(wheel,x+d*.055,y-.003,h+.028,.033,.002,black,d*.17)
      }
    }
    if(sport)q.cabin.tube([x-.018,y+r*cos(tilt),h+r*sin(tilt)],
      [x+.018,y+r*cos(tilt),h+r*sin(tilt)],.022,piping,8,.022,false)
  }
  circle(q.metal,x,y,h+.029,.026,silver,wheel?32:12)
  circle(q.cabin,x,y,h+.031,.021,dash,wheel?32:12)
  if(wheel){
    // Enamel crest with two tapered wings, centred on the steering axis.
    for(const d of [-1,1]){
      const a:XYZ=[x,y-.006,h+.032],b:XYZ=[x+d*.017,y+.007,h+.032]
      const c:XYZ=[x+d*.005,y+.004,h+.032],e:XYZ=[x,y,h+.032]
      if(d===1)wheel.quad(a,b,c,e,piping)
      else wheel.quad(e,c,b,a,piping)
    }
    accent(wheel,x,y-.01,h+.032,.012,.0016,silver)
  }else accent(q.metal,x,y,h+.032,.034,.006,piping)
}

function dashboard(q:Sections,s:Shape,wheel?:Batch){
  const {l,H,W,nose,open,kind,big}=s
  const {dash,fascia,outer,piping}=upholstery(s)
  const x=l.seatX,w=W-.129
  const front=min(l.front+.191,l.seatZ-.704)
  const y=H-.061
  const top=H+.047
  // A continuous fascia with a padded, rolled brow over the footwell.
  const section=(t:number):XYZ[]=>{
    const z=front-.042*t*t,h=top-.019*t*t
    return [[w*t,H-.241,z-.093],[w*t,H-.181,z-.009],[w*t,h-.075,z],
      [w*t,h-.032,z+.012],[w*t,h-.01,z-.008],[w*t,h,z-.069],
      [w*t,h-.022,nose-.027]]
  }
  const rows=[1,.91,.73,0,-.73,-.91,-1].map(section)
  surface(q.cabin,rows,[shade(dash,.45),dash,fascia,fascia,dash,dash,dash])
  for(const i of [0,rows.length-1]){
    const row=rows[i],d=i===0?1:-1
    const base=q.cabin.vertex(d*w,H-.097,front-.112,d,0,0,dash)
    for(const p of row)q.cabin.vertex(...p,d,0,0,dash)
    for(let k=1;k<=row.length;k++){
      const a=base+k,b=base+1+k%row.length
      if(d===1)q.cabin.idx.push(base,b,a)
      else q.cabin.idx.push(base,a,b)
    }
  }
  // Coaming at the base of the windscreen, vents and glove compartment.
  q.trim.box(0,H+.014,nose+.024,w*2,.046,.081,seal)
  bezel(q.cabin,x,y-.059,front-.002,.425,.128,.027,dash,.044)
  bezel(q.metal,x,y-.019,front+.004,.119,.026,.008,steel)
  for(const d of [-1,1]){
    const end=d*(w-.091)
    bezel(q.metal,end,y+.02,front-.002,.126,.083,.018,steel,.044)
    bezel(q.trim,end,y+.02,front+.002,.105,.064,.014,black)
    for(const k of [-1,0,1])accent(q.trim,end,y+.019+k*.017,front+.005,.089,.008,0x56585a)
  }
  if(kind==='trail'){
    // Grab rail clear of the passenger's knees, with rubber grips.
    for(const u of [-.162,.162]){
      q.metal.tube([x+u,y-.026,front],[x+u,y-.012,front+.126],.015,silver,8)
    }
    q.trim.tube([x-.176,y-.012,front+.126],[x+.176,y-.012,front+.126],.023,seal,12)
    for(const d of [-1,1])q.cabin.tube([x+d*.151,y-.012,front+.126],[x+d*.132,y-.012,front+.126],.025,piping,8)
  }
  if(kind==='compact'){
    // A shallow shelf and a horizontal fabric panel behind the tablet.
    bezel(q.cabin,x,y+.011,front+.028,.465,.109,.035,fascia,.071)
    for(let i=-2;i<=2;i++)accent(q.cabin,x,y+.011+.014*i,front+.031,.411,.005,dash)
    accent(q.metal,x,y+.068,front+.033,.45,.011,silver)
    accent(q.cabin,x,y-.032,front+.035,.42,.009,piping)
  }
  if(kind==='lander'){
    // Stitched leather housing, passenger hand grip and brass end caps.
    bezel(q.cabin,x,y+.032,front+.033,.472,.128,.015,fascia,.081)
    for(const d of [-1,1]){
      bezel(q.trim,x+d*.198,y+.027,front+.099,.054,.098,.018,black,.077)
      bezel(q.metal,x+d*.198,y+.027,front+.101,.024,.065,.008,0xada072)
    }
    q.cabin.tube([x-.196,y+.027,front+.071],[x+.196,y+.027,front+.071],.026,outer,10)
    accent(q.cabin,x,y+.04,front+.096,.346,.006,piping)
  }
  if(kind==='hardtop'){
    // A red pinstripe joins the square outlets across the passenger dash.
    bezel(q.cabin,x,y+.052,front+.031,.521,.117,.014,seal,.091)
    for(const d of [-1,1]){
      const cx=x+d*.122
      bezel(q.metal,cx,y+.062,front+.037,.215,.069,.012,steel)
      for(const j of [-1,0,1])accent(q.trim,cx,y+.062+j*.017,front+.041,.186,.011,black)
    }
    accent(q.cabin,x,y+.008,front+.04,.489,.011,piping)
  }
  if(kind==='crossover'){
    // Floating twin vents set into the passenger-side satin rail.
    bezel(q.cabin,x,y+.066,front+.026,.534,.072,.022,seal,.078)
    for(const dy of [-.012,.012])accent(q.metal,x,y+.066+dy,front+.029,.492,.005,steel)
    accent(q.lights,x,y+.026,front+.03,.495,.006,piping)
    for(const d of [-1,1])bezel(q.metal,x+d*.123,y+.066,front+.04,.043,.021,.008,silver)
  }
  const radio=front+.051,modern=panelKind(kind)==='map'
  // Keep the top edge above the curved dash instead of intersecting it.
  bezel(q.cabin,0,y-.035,radio,.317,.306,.042,fascia,.113)
  bezel(q.trim,0,y-.018,radio+.009,.275,.197,.019,black,.018)
  if(kind==='trail'){
    // Dust covers, toggle switches and a compact bank of three gauges.
    for(const i of [-1,0,1]){
      const x=.084*i
      circle(q.metal,x,y+.012,radio+.012,.037,steel)
      circle(q.trim,x,y+.012,radio+.015,.03,seal)
      accent(q.lights,x,y+.012,radio+.016,.038,.004,piping,i*.85)
      bezel(q.cabin,x,y-.06,radio+.022,.051,.043,.008,fascia,.014)
      accent(q.lights,x,y-.054,radio+.025,.033,.008,0x7ce2dd)
    }
  }else if(wheel){
    q.lights.panel(0,y+(modern?.001:.016),radio+.013,modern?.253:.226,modern?.139:.071,0x16303a,0,-2,1,-1)
    if(!modern)for(let i=-2;i<=2;i++)accent(q.metal,.027*i,y-.057,radio+.015,.021,.028,steel)
  }else if(modern){
    const panel=q.lights
    accent(panel,0,y+.001,radio+.011,.253,.139,0x16303a)
    for(const i of [-1,0,1]){
      accent(panel,0,y+.034*i,radio+.013,.232,.012,0x325260,.137)
      accent(panel,i*.067,y,radio+.014,.008,.122,0x3b565b)
    }
    accent(panel,-.021,y-.018,radio+.016,.121,.01,0x69e2e6,.139)
    accent(panel,.039,y+.018,radio+.017,.009,.061,0x69e2e6)
    circle(panel,.041,y+.048,radio+.018,.009,0xffb351,8)
  }else{
    const amber=open||kind==='muscle'
    accent(q.lights,0,y+.016,radio+.013,.226,.071,amber?0x684127:0x193136)
    for(let j=-6;j<=6;j++)accent(q.lights,j*.015,y+.021,radio+.016,.004,j%3?.018:.031,amber?0xffde9a:0x78c5b8)
    accent(q.lights,.026,y+.016,radio+.017,.006,.058,0xf76744)
    for(let i=-2;i<=2;i++)accent(q.metal,.027*i,y-.057,radio+.015,.021,.028,steel)
  }
  for(const d of [-1,1]){
    q.metal.tube([d*.106,y-.078,radio+.008],[d*.106,y-.078,radio+.031],.019,silver,8)
    circle(q.trim,d*.106,y-.078,radio+.034,.014,seal,8)
  }
  const dial=clusterPosition(kind)
  instruments(q,s,dial.x,dial.y,dial.z,!!wheel)
  steering(q,s,front,wheel)
  // Centre console, selector boot and padded armrest between the seats.
  const level=l.seatY+(big?.115:.099)
  const base=min(l.sill-.019,l.seatY-.112)
  const rear=kind==='limo'?l.back:kind==='truck'?.317:.433
  q.cabin.box(0,(base+level)*.5,(front+rear)*.5,.234,level-base,rear-front,dash)
  const selector=l.seatZ-.378
  q.metal.box(0,level+.007,selector,.189,.019,.294,steel)
  q.trim.box(0,level+.021,selector,.147,.013,.231,seal)
  q.trim.tube([0,level+.027,selector],[0,level+.112,selector-.021],.058,black,8,.021,false)
  if(kind==='muscle'){
    const end:XYZ=[-.04,level+.216,selector+.034]
    q.metal.tube([0,level+.095,selector-.021],end,.013,silver,8)
    q.cabin.sphere(...end,.041,.041,.041,0xffedbd,12)
  }else q.cabin.sphere(0,level+.123,selector-.021,.043,.041,.046,open?fascia:outer,8)
  if(kind==='trail'){
    q.metal.tube([.068,level+.026,selector+.077],[.077,level+.099,selector+.114],.011,steel,8)
    q.cabin.sphere(.077,level+.107,selector+.114,.028,.023,.032,piping,8)
  }
  q.cabin.loft([[level-.014,.091,.205,0,l.seatZ+.075],[level+.051,.115,.239,0,l.seatZ+.075],
    [level+.087,.092,.208,0,l.seatZ+.075]],outer,10,.25)
  for(const d of [-1,1])q.cabin.plane(d*.084,level+.089,l.seatZ+.076,.005,.331,piping)
}
