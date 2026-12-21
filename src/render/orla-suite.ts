import * as T from 'three'
import {cos,PI,Random,sin,TAU} from '../core/math'
import {door,lobbyY,suiteCeiling,suitePlants,suiteWidth,suiteY} from '../world/orla'
import {Batch,canvasTexture} from './mesh'
import {berry,brass,bright,coral,deep,ink,ivory,jade,oak,rosette,roomPaint,sign,turquoise} from './orla-art'
import {liftFace,palm,sofa} from './orla-lobby'

const both=[-1,1],flat={cast:false,receive:false}
const wood=0x82432b,linen=0xfff6e3,sea=0x4ca9a2,cane=0xc39758,dark=0x332124
const top=suiteCeiling-suiteY+lobbyY

function parquet(){
  return canvasTexture(1500,960,c=>{
    const rng=new Random(381)
    c.fillStyle='#61351e';c.fillRect(0,0,1500,960)
    for(let i=0;i<60;i++){
      for(let j=-1;j<10;j++){
        const x=j*150+75*(i%2),y=i*16
        c.fillStyle=rng.pick(['#bd8b5d','#ce9c72','#b6895d','#bd8b64','#b38258','#b6895d'])
        c.fillRect(x,y,149,15.4)
        c.fillStyle='#73482d21'
        for(let k=0;k<4;k++)c.fillRect(x+rng.range(1,72),y+rng.range(.6,14),rng.range(13,76),1)
      }
    }
    for(const [x,y,w,h] of [[65,41,481,475],[619,325,461,364]]){
      c.fillStyle=x<100?'#913a50':'#18625e';c.fillRect(x,y,w,h)
      c.strokeStyle='#f6c680'
      for(const k of [9,15,31]){
        c.lineWidth=k===15?5:2;c.strokeRect(x+k,y+k,w-2*k,h-2*k)
      }
      c.save();c.translate(x+w/2,y+h/2)
      for(let j=0;j<36;j++){
        c.rotate(TAU/36);c.beginPath();c.moveTo(0,33)
        c.lineTo(7,85);c.lineTo(0,j%2?111:131)
        c.lineTo(-7,85);c.closePath();c.stroke()
      }
      c.restore()
    }
    const g=c.createLinearGradient(0,0,0,960)
    g.addColorStop(0,'#1c0a12cd');g.addColorStop(.18,'#130c1844')
    g.addColorStop(.75,'#30122116');g.addColorStop(1,'#fbe5a240')
    c.fillStyle=g;c.fillRect(0,0,1500,960)
    for(const [x,z,w,d] of [[-7.33,-11.82,4,4.8],[1.57,-8.71,4.36,1.065],[1.57,-6.21,2.5,1.25],[8.72,-4.61,3.79,.99]]){
      c.fillStyle='#201921';c.shadowColor='#110e18cf';c.shadowBlur=29
      c.fillRect(750+60*(x-w/2),960+60*(z-d/2),w*60,d*60)
    }
    c.shadowBlur=0
    for(const x of [128,495,1245]){
      const pool=c.createRadialGradient(x,155,3,x,155,151)
      pool.addColorStop(0,'#ffcc75a5');pool.addColorStop(1,'transparent')
      c.fillStyle=pool;c.fillRect(x-160,0,320,325)
    }
  })
}

function bedSpace(b:Batch,l:Batch,art:Batch){
  const x=-7.33
  b.frame(x,0,-11.82);l.frame(x,0,-11.82)
  b.box(0,1.56,-2.731,6.2,2.84,.426,wood)
  for(let i=-10;i<=10;i++){
    const h=2.78-.0058*i*i
    b.box(i*.287,h*.5+.23,-2.478,.274,h,.183,deep,jade)
  }
  rosette(l,0,2.01,-2.37,.834,bright)
  b.box(0,.361,0,3.87,.37,4.68,wood)
  b.box(0,.529,0,4.119,.14,4.93,brass)
  b.box(0,.674,0,4.02,.26,4.85,linen)
  b.box(0,.823,.572,4.076,.173,3.776,0xe5d3bc,linen)
  b.box(0,.872,1.743,4.115,.114,.924,deep,jade)
  for(const s of both){
    b.box(0,.94,1.743+s*.378,4.12,.022,.038,brass)
    b.box(s*2.042,.685,1.743,.067,.551,.917,jade)
    b.sphere(s*.887,.974,-1.743,.858,.237,.532,linen,12,[.296,0,0])
    b.sphere(s*.715,1.125,-1.339,.515,.347,.229,s>0?coral:sea,10,[-.423,.12*s,.074*s])
    const u=s*3.07
    b.box(u,.526,-1.69,1.04,.689,1.18,wood,oak)
    for(const y of [.437,.697])b.box(u,y,-1.08,.297,.046,.059,brass)
    b.box(u,.889,-1.69,1.106,.061,1.219,ivory)
    b.tube([u,.917,-1.69],[u,.987,-1.69],.224,brass,16)
    b.tube([u,.988,-1.69],[u,1.6,-1.69],.047,brass,7)
    l.tube([u,1.422,-1.69],[u,1.855,-1.69],.378,0xffdc8d,16,.246)
    b.tube([u,1.854,-1.69],[u,1.874,-1.69],.268,brass,16)
  }
  b.frame();l.frame()
  sign(art,1,x,3.847,-15.755,6.15,.978)
}

function recordCabinet(b:Batch,l:Batch,group:T.Group){
  const u=8.72,v=-4.61
  b.frame(u,0,v,PI);l.frame(u,0,v,PI)
  b.box(0,.309,0,3.72,.252,.84,dark)
  b.box(0,.828,0,3.96,.908,1.02,wood)
  b.box(0,1.255,0,4.036,.111,1.076,cane)
  b.box(0,.855,.474,1.86,.766,.113,ink)
  for(let j=-17;j<=17;j++){
    const paint=[ivory,jade,coral,dark,cane,berry][(j+17)%6]
    b.box(j*.05,.713,.543,.037,.386+.076*cos(j*18),.047,paint)
  }
  for(const s of both){
    const x=s*1.442
    b.box(x,.814,.489,.83,.814,.096,dark)
    b.tube([x,.809,.512],[x,.809,.568],.35,brass,20)
    b.tube([x,.809,.568],[x,.809,.575],.317,ink,20)
    b.tube([x,.809,.579],[x,.809,.603],.199,0x354243,16,.072)
    b.sphere(x,.809,.61,.078,.078,.047,cane,8)
    b.tube([.632*s,1.086,.506],[.632*s,1.086,.604],.092,brass,12)
  }
  // Turntable, tonearm and LP sleeves on a rack behind it.
  b.box(0,1.311,0,1.121,.094,.91,ink)
  b.tube([.449,1.388,-.326],[.167,1.42,.109],.022,brass,6)
  b.box(.167,1.422,.109,.092,.035,.064,ivory)
  for(let j=-5;j<=5;j++)l.box(.063*j,1.083,.552,.04,.098-.018*(j%3),.025,turquoise)
  b.box(-1.275,1.333,0,1.112,.089,.669,brass)
  for(let i=0;i<5;i++){
    b.box(-1.491+i*.111,1.699,-.231+i*.109,.608,.716,.058,[berry,cane,sea,coral,jade][i])
  }
  rosette(b,-1.046,1.692,.248,.253,bright)
  b.frame();l.frame()
  const lp=new Batch(b.material)
  lp.tube([0,0,0],[0,.017,0],.39,0x121724,32)
  lp.tube([0,.017,0],[0,.022,0],.145,coral,18)
  lp.tube([0,.021,0],[0,.048,0],.026,brass,7)
  lp.plane(0,.025,.087,.133,.032,ivory)
  const spin=lp.finish(group,{...flat,name:'Orla · phonograph'})!
  spin.position.set(u+.109,1.364,v)
  return spin
}

function sittingRoom(b:Batch,l:Batch){
  sofa(b,1.57,0,-8.71,0,4.63,berry)
  b.box(1.57,.378,-6.21,2.28,.4,1.11,wood)
  b.box(1.57,.531,-6.21,2.81,.124,1.59,ivory)
  b.box(1.53,.651,-6.22,.669,.101,.433,deep)
  b.box(1.48,.733,-6.21,.537,.084,.381,coral)
  b.tube([.834,.599,-6.14],[.834,.809,-6.14],.099,jade,12)
  b.ring(.708,.682,-6.14,.067,.016,brass,[0,0,0],10)
  // Walnut divider and a seascape with a stepped skyline on the rear wall.
  for(let i=-5;i<=5;i++)b.box(-2.639,top*.5,-12.911+i*.43,.109,top,.14,wood)
  b.box(1.716,2.86,-15.867,6.5,3.672,.161,brass)
  b.panel(1.716,2.86,-15.773,6.26,3.42,0xfab257,0xba4e5c)
  b.tube([.579,2.76,-15.77],[.579,2.76,-15.76],1.044,bright,36)
  b.panel(1.716,1.68,-15.742,6.28,1.091,deep,sea)
  for(let i=0;i<11;i++){
    const h=.456+sin(i*38)*.205+(i%3)*.309
    b.panel(1.227+i*.332,2.21+h/2,-15.728,.347,h,deep)
    b.panel(1.205+i*.332,2.21+h/2,-15.714,.088,h,0x396365)
  }
  for(let i=0;i<4;i++)b.panel(.579,1.39+i*.229,-15.695,.657+.27*i,.06,bright)
  for(const x of [-7.33,1.57,8.56]){
    b.tube([x,top,-7],[x,4.93,-7],.027,brass,6)
    b.tube([x,4.84,-7],[x,5.27,-7],1.29,deep,32,.719)
    l.tube([x,4.778,-7],[x,4.844,-7],1.277,bright,32)
    b.tube([x,4.701,-7],[x,4.777,-7],.898,brass,24)
  }
  for(const p of suitePlants)palm(b,p.z-door.z,0,door.x-p.x,3.63)
}

function shell(b:Batch,l:Batch,group:T.Group){
  const width=suiteWidth
  const floor=new Batch(new T.MeshBasicMaterial({map:parquet()}))
  floor.plane(0,lobbyY,-8,width,16,0xffffff)
  floor.finish(group,{...flat,name:'Orla · suite parquet'})
  b.box(0,top-.04,-8,width,.08,16,0xf8d7ad)
  b.box(0,top*.5,-15.982,width,top,.067,0x7e4136,0xbd7951)
  for(const s of both){
    b.box(s*(width/2-.044),top*.5,-8,.088,top,16,0x27524d,0x709a8e)
    for(let j=0;j<8;j++){
      b.box(s*(width/2-.12),top*.5,-1-2*j,.127,top,.098,brass)
    }
    for(const y of [.28,top-.41])b.box(s*(width/2-.136),y,-8,.129,.186,16,wood)
    // Curtains are stacked at both sides, clear of the west-facing view.
    for(let i=0;i<13;i++){
      const x=s*(9.79+i*.194)
      b.tube([x,.23,-.31],[x,top,-.31],.144,i%2?deep:jade,8)
      b.tube([x,2.31,-.31],[x,2.52,-.31],.15,brass,8)
    }
    for(const x of [4.148,8.297]){
      b.box(s*x,top/2,-.109,.134,top,.196,brass)
    }
  }
  b.box(0,.319,-.111,width,.315,.24,deep)
  b.box(0,top-.399,-.195,width,.823,.396,jade)
  l.box(0,top-.734,-.41,width,.036,.044,bright)
  for(const s of both)for(const x of [3.45,7.31,10.33])b.box(s*x,top-.129,-8,.19,.237,16,wood)
  const panes=new Batch(new T.MeshBasicMaterial({color:0x8dbfcd,transparent:true,opacity:.043,depthWrite:false,side:T.DoubleSide}))
  panes.panel(0,top*.5,-.075,width,top,0xffffff)
  panes.finish(group,{...flat,name:'Orla · picture window'})
}

export function suiteScene(group:T.Group,glow:T.Material,signs:T.Material){
  group.position.y=suiteY-lobbyY
  const paint=roomPaint()
  const b=new Batch(paint),l=new Batch(glow),art=new Batch(signs)
  shell(b,l,group)
  liftFace(b,l,art,8.56,-15.852)
  bedSpace(b,l,art)
  sittingRoom(b,l)
  const record=recordCabinet(b,l,group)
  b.finish(group,{...flat,name:'Orla · Suite 1801'})
  art.finish(group,{...flat,name:'Orla · suite signs'})
  l.finish(group,{...flat,name:'Orla · suite lighting'})
  return (time:number,night:number,playing:boolean)=>{
    paint.color.setRGB(1-night*.213,1-night*.327,1-night*.311)
    if(playing)record.rotation.y=-time*TAU*(100/3)/60
  }
}
