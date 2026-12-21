import * as T from 'three'
import {cos,mix,PI,sin,TAU} from '../core/math'
import {airframe} from '../world/airfields'
import type {Materials} from './materials'
import {Batch,canvasTexture,shade} from './mesh'
import type {Tint,XYZ} from './mesh'

type Paint=Pick<Materials,'detail'|'paint'|'metal'|'chrome'|'matte'|'interior'|'windshield'>
const orange=0xe95521,sun=0xff8e29,cream=0xfbf6dc,teal=0x008b98,navy=0x122f40
const rubber=0x171c20,steel=0x586976,alloy=0xb7c2c5,seat=0x233541,leather=0xb26839
const hinge=-1.366,post=-.088,aft=1.197

function strut(b:Batch,points:XYZ[],r:number,c:Tint,n=7){
  for(let i=1;i<points.length;i++)b.tube(points[i-1],points[i],r,c,n)
}

// Cross-sections around a cabin with a continuous elliptical windscreen,
// straight sliding-window rails and a much shorter curved tail fairing.
type Section=[y:number,width:number,nose:number,back:number]
const frame:Section[]=[
  [.338,.353,.315,.174],[.402,.638,.624,.324],[.543,.868,.982,.556],
  [.689,.949,1.182,.682],[.796,.985,1.295,.736],[.839,.994,1.324,.745],
  [.903,1.004,1.348,.76],[1.004,1.014,1.374,.768],
  [1.202,1.024,1.396,.793],[1.415,1.022,1.368,.813],[1.663,1.003,1.255,.81],
  [1.89,.974,1.058,.756],[2.097,.918,.764,.714],[2.216,.876,.451,.628],
  [2.272,.797,.342,.485],[2.345,.541,.148,.296],[2.379,.35,.056,.123],
]
function end(i:number,a:number,d:number):XYZ{
  const [y,x,nose,back]=frame[i]
  return [x*sin(a),y,(d<0?hinge:aft)+d*cos(a)*(d<0?nose:back)]
}
function surface(b:Batch,w:number,h:number,at:(u:number,v:number)=>XYZ,tint:Tint,reverse=false){
  const p=new T.Vector3(),q=new T.Vector3(),s=new T.Vector3()
  const start=b.count,step=w+1
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    p.set(...at(Math.min(i+1,w),j)).sub(q.set(...at(Math.max(i-1,0),j)))
    s.set(...at(i,Math.min(j+1,h))).sub(q.set(...at(i,Math.max(j-1,0))))
    p.cross(s).normalize()
    if(reverse)p.negate()
    const k=b.vertex(...at(i,j),p.x,p.y,p.z,tint,i/w,j/h)
    if(i&&j){
      const a=k-step-1,c=k-step,d=k-1
      if(reverse)b.idx.push(a,k,c,a,d,k)
      else b.idx.push(a,c,k,a,k,d)
    }
  }
  return start
}
function curved(b:Batch,d:number,from:number,to:number,c:Tint){
  surface(b,28,to-from,(u,v)=>end(v+from,u*PI/28-PI*.5,d),c,d<0)
}
function side(b:Batch,d:number,from:number,to:number,z0:number,z1:number,c:Tint,offset=0){
  surface(b,1,to-from,(i,j)=>{
    const [y,x]=frame[from+j]
    return [d*(x+offset),y,i?z1:z0]
  },c,d>0)
}
function rim(b:Batch,row:number,d:number,r:number,c:Tint){
  strut(b,Array.from({length:25},(_,i)=>end(row,i*PI/24-PI/2,d)),r,c,5)
}

function capsule(shell:Batch,trim:Batch,glass:Batch,inside:Batch){
  const base:[number,number,number][]=[
    [0,3,navy],[3,4,teal],[4,5,cream],[5,7,orange],[13,14,cream],[14,16,orange],
  ]
  for(const [a,z,c] of base)for(const d of [-1,1]){
    curved(shell,d,a,z,c)
    side(shell,d,a,z,a>=3&&a<7?post:hinge,aft,c)
  }
  for(const d of [-1,1]){
    curved(d<0?glass:shell,d,7,13,d<0?0x43798e:cream)
    rim(trim,7,d,.025,d<0?rubber:orange)
    rim(trim,13,d,.031,d<0?rubber:navy)
    for(const a of [PI*.414*d,PI*.5*d]){
      const line=Array.from({length:7},(_,i)=>end(7+i,a,-1))
      strut(trim,line,.026,a===PI*.5*d?navy:rubber)
    }
    side(shell,d,7,8,post,aft,cream)
    side(glass,d,8,13,post,aft,0x20485b)
    for(const z of [hinge,post,.692,aft]){
      const line=Array.from({length:7},(_,i)=>{
        const [y,x]=frame[7+i]
        return [d*x,y,z] as XYZ
      })
      strut(trim,line,z===post?.062:.037,z===.692?rubber:cream)
    }
    trim.tube([d*1.025,1.193,post],[d*1.025,1.193,aft],.029,navy)
    trim.tube([d*.874,2.209,hinge],[d*.874,2.209,aft],.036,navy)
    trim.box(d*1.029,1.151,.227,.057,.037,.163,rubber)
    for(let i=0;i<4;i++){
      trim.tube([d*.883,1.793+i*.061,1.473],[d*.526,1.76+i*.061,1.834],.023,rubber,5)
    }
  }
  strut(trim,Array.from({length:7},(_,i)=>end(7+i,0,-1)),.039,navy)
  for(const s of [-1,1]){
    const a=end(7,s*.233,-1),b=end(9,s*.564,-1),c=end(10,s*.56,-1)
    strut(trim,[a,[b[0],b[1],b[2]-.013],c],.011,rubber,5)
  }
  inside.box(0,.569,-.09,1.721,.079,3.481,rubber)
  inside.box(0,1.381,1.19,1.875,1.696,.131,seat)
  inside.box(0,2.199,.012,1.671,.092,2.986,shade(cream,.51))
  inside.box(0,.423,-.08,1.039,.173,2.661,navy)
  shell.loft([[2.247,.781,1.51,0,-.11],[2.417,.611,1.29,0,.071],
    [2.486,.434,1.101,0,.121]],orange,24,.623)
}

function door(m:Paint,d:number){
  const root=new T.Group()
  root.name=d>0?'Starboard door':'Port door'
  const b=new Batch(m.detail),glass=new Batch(m.windshield)
  root.position.set(d*1.01,0,hinge)
  b.frame(-root.position.x,0,-hinge)
  glass.frame(-root.position.x,0,-hinge)
  side(b,d,3,4,hinge,post,teal,.008)
  side(b,d,4,5,hinge,post,cream,.008)
  side(b,d,5,7,hinge,post,orange,.008)
  side(b,d,7,8,hinge,post,cream,.008)
  side(glass,d,8,13,hinge,post,0x467889)
  const pillar=Array.from({length:11},(_,i)=>[d*(frame[i+3][1]+.009),frame[i+3][0],post-.061] as XYZ)
  strut(b,pillar,.028,rubber,6)
  b.tube([d*1.034,1.199,hinge],[d*1.034,1.199,post],.033,rubber)
  b.tube([d*.887,2.189,hinge],[d*.887,2.189,post],.028,rubber)
  b.box(d*1.034,1.102,-.32,.064,.047,.254,rubber)
  b.box(d*1.065,1.112,-.32,.014,.019,.199,alloy)
  b.box(d*.995,.767,-.699,.037,.041,1.16,cream)
  b.finish(root,{name:'Door shell'})
  const pane=glass.finish(root,{name:'Door glass',cast:false,order:3})!
  return {root,d,pane}
}

function landingGear(trim:Batch,metal:Batch){
  for(const d of [-1,1]){
    const x=d*1.076
    strut(trim,[[x,.282,-2.175],[x,.12,-1.867],[x,.07,-1.61],[x,.07,1.604],
      [x,.124,1.835]],.067,navy,12)
    for(const z of [-1.105,.98]){
      strut(metal,[[d*.401,.49,z],[d*.79,.289,z+.073],[x,.082,z+.125]],.058,alloy,10)
      metal.tube([x,.076,z+.017],[x,.076,z+.241],.078,steel,10)
      trim.tube([x,.121,z+.137],[d*1.226,.279,z+.108],.028,steel)
    }
    metal.tube([x,.081,-1.573],[x,.081,-1.299],.071,alloy,10)
    trim.box(1.212*d,.287,-.063,.207,.054,2.359,rubber)
    for(let i=0;i<8;i++)trim.box(1.212*d,.316,-.909+i*.233,.177,.008,.032,steel)
    metal.tube([1.299*d,.288,-1.243],[1.299*d,.288,1.117],.015,alloy,6)
  }
}

function cabin(b:Batch,trim:Batch,lamps:Batch){
  for(const d of [-1,1]){
    for(const z of [airframe.seat.z,.634]){
      const x=airframe.seat.x*d
      b.box(x,.698,z,.449,.192,.452,navy)
      b.loft([[.778,.195,.204,x,z],[.862,.245,.234,x,z-.025],[.904,.209,.21,x,z-.03]],seat,16,.48)
      b.loft([[.811,.198,.079,x,z+.19],[1.176,.245,.071,x,z+.225],
        [1.526,.217,.074,x,z+.283],[1.592,.154,.063,x,z+.29]],seat,16,.57)
      b.box(x,1.186,z+.155,.289,.612,.042,leather)
      b.box(x,1.665,z+.292,.32,.204,.154,seat)
      for(const s of [-1,1]){
        b.tube([x+s*.181,.917,z+.053],[x+s*.166,1.48,z+.205],.027,rubber)
        trim.tube([x+s*.079,1.484,z+.296],[x+s*.079,1.624,z+.296],.014,steel,5)
      }
    }
    for(const e of [-1,1]){
      const x=d*.412+e*.137
      b.box(x,.683,-1.666,.187,.066,.247,rubber)
      b.tube([x-.083,.724,-1.688],[x+.083,.724,-1.688],.018,steel)
    }
    b.box(d*.683,1.112,-1.663,.125,.352,.51,seat)
    b.box(d*.231,2.108,-.851,.238,.061,.467,navy)
    lamps.box(d*.231,2.071,-.932,.166,.019,.081,0xffca7b)
  }
  b.loft([[.609,.417,.295,0,-1.855],[.946,.471,.239,0,-1.846],
    [1.324,.694,.266,0,-1.884],[1.371,.682,.303,0,-1.875]],rubber,16,.46)
  b.box(0,1.152,-1.585,1.251,.43,.101,rubber)
  b.box(0,1.379,-1.633,1.37,.066,.236,seat)
  b.box(0,.829,-.761,.22,.44,1.647,steel)
  for(let k=0;k<8;k++){
    b.box(0,1.058,-.711-k*.096,.187,.029,.066,rubber)
    for(const s of [-1,1])lamps.box(s*.055,1.075,-.711-k*.096,.037,.007,.026,k%3?0x7bf5e4:s<0?orange:0xffcf76)
  }
  b.box(0,2.073,-1.25,.532,.129,1.07,rubber)
  for(let i=0;i<5;i++){
    b.box((i-2)*.079,1.993,-1.174,.057,.038,.206,steel)
    lamps.box((i-2)*.079,1.971,-1.148,.042,.012,.041,0xbccfbc)
  }
}

const fanY=2.081,fanZ=6.185
function boom(shell:Batch,trim:Batch,metal:Batch,lamps:Batch){
  // Taper the tail to the leading edge of a ducted fan. Continuous
  // orange and navy bands wrap around it, including the underside.
  const shells=[
    [1.312,1.386,.561,.625],[1.897,1.493,.512,.489],[2.42,1.583,.427,.394],
    [3.96,1.76,.292,.261],[4.94,1.881,.21,.231],[5.215,1.92,.216,.224],
    [5.58,1.967,.244,.261],[5.714,2,.239,.276]
  ]
  function band(a:number,z:number,c:Tint){
    surface(shell,7,8,(i,j)=>{
      const [l,h,w,y]=shells[i],theta=mix(a,z,j/8)
      return [w*cos(theta),h+y*sin(theta),l]
    },c,true)
  }
  band(-PI*.11,PI*1.11,orange)
  band(PI*1.11,PI*1.192,cream)
  band(PI*1.192,PI*1.808,navy)
  band(PI*1.808,PI*1.89,cream)
  for(const s of [-1,1]){
    trim.tube([s*.523,1.431,1.608],[s*.156,1.976,4.892],.018,cream,6)
    metal.tube([s*.319,1.583,2.023],[s*.121,1.899,4.723],.012,steel,5)
    shell.loft([[1.828,.634,.171,s*.858,4.811],[1.907,.881,.318,s*.829,4.791],
      [1.987,.656,.259,s*.881,4.827]],orange,12,.49)
    shell.loft([[1.657,.038,.173,s*1.611,4.761],[1.963,.051,.276,s*1.631,4.783],
      [2.381,.029,.14,s*1.675,4.893]],navy,10,.6)
    shell.loft([[2.362,.032,.149,s*1.675,4.893],[2.411,.025,.136,s*1.677,4.912]],cream,8,.5)
    lamps.sphere(s*1.678,2.418,4.907,.045,.034,.071,s>0?0x31ffa9:0xff292d,9)
  }
  shell.ring(0,fanY,fanZ,.664,.148,orange,[0,PI/2,0],38)
  trim.ring(0,fanY,fanZ,.533,.034,navy,[0,PI/2,0],38)
  for(const s of [-1,1]){
    shell.ring(.144*s,fanY,fanZ,.676,.018,cream,[0,PI/2,0],38)
    for(let j=0;j<3;j++){
      const a=j*TAU/3
      trim.tube([s*.085,fanY,fanZ],[s*.085,fanY+cos(a)*.524,fanZ+sin(a)*.524],.027,steel,5)
    }
  }
  metal.tube([-.166,fanY,fanZ],[.166,fanY,fanZ],.119,alloy,12)
  shell.loft([[2.574,.088,.432,0,6.275],[2.823,.066,.397,0,6.483],
    [3.44,.05,.216,0,6.747]],orange,12,.61)
  shell.loft([[3.431,.052,.221,0,6.745],[3.527,.043,.226,0,6.767]],navy,12,.55)
  trim.tube([0,1.672,5.613],[0,.963,6.511],.038,steel,8)
  trim.tube([0,.963,6.511],[0,1.056,6.694],.038,steel,8)
}

function engine(shell:Batch,trim:Batch,metal:Batch){
  shell.loft([[2.089,.674,1.204,0,.659],[2.397,.648,1.183,0,.646],
    [2.612,.526,.947,0,.727],[2.709,.231,.643,0,.744]],cream,20,.62)
  for(const s of [-1,1]){
    const x=s*.445
    shell.tube([x,2.386,-.373],[x,2.407,1.33],.251,orange,16,.233)
    trim.tube([x,2.386,-.408],[x,2.386,-.381],.205,rubber,15)
    metal.ring(x,2.386,-.388,.212,.027,alloy,[0,0,0],19)
    for(let k=-2;k<=2;k++){
      const h=Math.sqrt(.187**2-(k*.061)**2)
      trim.tube([x-h,2.386+k*.061,-.421],[x+h,2.386+k*.061,-.421],.013,steel,5)
    }
    for(let k=0;k<7;k++)trim.tube([x+s*.218,2.364,.552+k*.108],[x+s*.172,2.536,.579+k*.108],.024,navy,5)
    const pipe:XYZ=[x*1.094,2.491,1.793]
    metal.tube([x,2.407,1.28],pipe,.191,steel,14,.153)
    trim.tube(pipe,[pipe[0],pipe[1],1.807],.134,rubber,14)
    metal.ring(pipe[0],pipe[1],1.799,.146,.014,alloy,[0,0,0],16)
    trim.tube([s*.299,2.524,.071],[s*.102,2.937,.063],.026,steel,6)
    trim.tube([s*.299,2.524,-.151],[s*.102,2.937,-.084],.026,steel,6)
    trim.tube([s*.236,2.373,-.922],[s*.236,2.745,-.756],.016,rubber,6)
  }
  trim.tube([0,2.429,0],[0,2.926,0],.327,navy,18,.146)
  metal.tube([0,2.801,0],[0,3.266,0],.095,alloy,12)
  metal.tube([0,2.903,0],[0,2.966,0],.226,steel,18,.218)
  for(let j=0;j<6;j++){
    const a=j*PI/3
    metal.tube([.176*sin(a),2.935,.176*cos(a)],[.143*sin(a),3.204,.143*cos(a)],.018,alloy,5)
  }
}

function rotor(m:Paint,tail:boolean){
  const pivot=new T.Group()
  pivot.position.set(0,tail?fanY:airframe.mast,tail?fanZ:0)
  pivot.name=tail?'Ducted tail fan':'Lift rotor'
  const b=new Batch(m.detail),mount=new Batch(m.metal)
  const n=tail?10:4,r=tail?.494:airframe.rotor
  for(let j=0;j<n;j++){
    const a=j*TAU/n
    b.frame(0,0,0,a);mount.frame(0,0,0,a)
    if(tail){
      b.box(0,0,.291,.057,.027,.388,navy)
      b.box(0,0,.474,.057,.029,.033,cream)
    }else{
      mount.tube([0,0,.087],[0,.016,.641],.064,steel,8,.048)
      mount.box(0,.016,.534,.171,.081,.282,alloy)
      mount.tube([-.101,.019,.411],[.101,.019,.411],.029,rubber,6)
      b.box(.006,.016,(r+.568)*.5,.269,.045,r-.568,rubber)
      b.box(.006,.016,r-.233,.271,.049,.275,sun)
      b.box(.006,.016,r-.458,.271,.05,.067,cream)
      b.box(.006,.016,1.29,.271,.049,.098,steel)
    }
  }
  if(!tail)mount.tube([0,-.105,0],[0,.131,0],.203,navy,16,.149)
  mount.finish(pivot,{name:'Rotor hub'})
  const blades=b.finish(pivot,{name:tail?'Fan':'Blades',cast:false})!
  const soft=m.detail.clone();soft.transparent=true;soft.depthWrite=false;soft.opacity=.275
  const arcs=new Batch()
  for(let j=0;j<n;j++){
    const sweep=tail?.441:.618
    const start=j*TAU/n
    for(const [r0,r1,c] of (tail?[[.112,r,navy]]:[[.644,r-.378,rubber],[r-.378,r-.092,sun],[r-.092,r,rubber]])){
      surface(arcs,14,1,(i,k)=>{
        const a=start-i/14*sweep
        return [sin(a)*(k?r1:r0),.016,cos(a)*(k?r1:r0)]
      },c)
    }
  }
  arcs.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.079,depthWrite:false})
  const blur=arcs.finish(pivot,{name:'Rotor sweep',cast:false,receive:false,order:4})!
  const update=(a:number,speed:number)=>{
    if(tail)pivot.rotation.set(0,a,PI/2,'ZXY')
    else pivot.rotation.y=a
    blur.visible=speed>.49
    blades.material=blur.visible?soft:m.detail
  }
  return {pivot,update}
}

function markings(){
  const map=canvasTexture(1024,256,c=>{
    c.fillStyle='#143447'
    c.font='italic 700 135px "Barlow Condensed"'
    c.textAlign='center'
    c.fillText('SUNPORT',501,151,584)
    c.fillStyle='#e65020'
    c.fillText('AIR',881,151,168)
    c.fillStyle='#047b8b'
    c.fillRect(236,174,710,14)
    c.fillStyle='#ea5824';c.beginPath();c.arc(129,135,74,Math.PI,2*Math.PI);c.fill()
    for(let i=0;i<3;i++)c.fillRect(44+7*i,147+i*21,171-14*i,12)
  })
  const group=new T.Group(),mat=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false})
  for(const d of [-1,1]){
    const mark=new T.Mesh(new T.PlaneGeometry(1.137,.283),mat)
    mark.position.set(1.043*d,1.042,.559)
    mark.rotation.y=d*PI*.5
    mark.renderOrder=2
    group.add(mark)
  }
  return group
}

export function tourHelicopter(m:Paint){
  const root=new T.Group()
  root.name='Sunport Air · '+airframe.name
  const shell=new Batch(m.paint),trim=new Batch(m.detail),metal=new Batch(m.metal)
  const glass=new Batch(m.windshield),inside=new Batch(m.interior),lamps=new Batch(m.matte)
  capsule(shell,trim,glass,inside)
  landingGear(trim,metal)
  cabin(inside,trim,lamps)
  boom(shell,trim,metal,lamps)
  engine(shell,trim,metal)
  const strobe=new Batch(m.matte)
  strobe.sphere(0,3.574,6.751,.059,.068,.069,0xff4021,9)
  strobe.sphere(0,.292,.719,.085,.059,.089,0xff5137,9)
  const flash=strobe.finish(root,{name:'Beacons',cast:false})!
  trim.sphere(0,.517,-2.178,.218,.148,.176,navy,12)
  lamps.sphere(0,.516,-2.324,.144,.106,.061,0xffffe6,10)
  for(const d of [-1,1])lamps.sphere(.817*d,1.266,1.74,.054,.048,.053,d>0?0x2aff99:0xff2839,8)
  shell.finish(root,{name:'Enamel'})
  trim.finish(root,{name:'Rails and frames'})
  metal.finish(root,{name:'Alloy'})
  inside.finish(root,{name:'Cabin'})
  const canopy=glass.finish(root,{name:'Observation windows',cast:false,order:3})!
  lamps.finish(root,{name:'Cabin lighting',cast:false})
  const doors=[door(m,-1),door(m,1)]
  for(const x of doors)root.add(x.root)
  const main=rotor(m,false),tail=rotor(m,true)
  root.add(main.pivot,tail.pivot,markings())
  // The exterior reflection probe contains the whole city, even scenery
  // behind the pilot's seat. Use only the tint when looking out of the cabin.
  const tint=new T.MeshBasicMaterial({color:0x72a3b4,transparent:true,opacity:.064,depthWrite:false,side:T.DoubleSide})
  tint.forceSinglePass=true
  function cockpit(inside:boolean){
    canopy.material=inside?tint:m.windshield
    for(const door of doors)door.pane.material=canopy.material
  }
  return {root,main,tail,doors,flash,cockpit}
}
