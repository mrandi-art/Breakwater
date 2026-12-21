import * as T from 'three'
import {cos,PI,Random,sin,TAU} from '../core/math'
import type {Game} from '../sim/game'
import {door,lobbyY,padU,padV,padY,roofPalms,roofSeats,roofTables,roofY} from '../world/orla'
import {Batch,canvasTexture} from './mesh'
import type {XYZ} from './mesh'
import {berry,brass,bright,coral,deep,ink,ivory,jade,oak,turquoise} from './orla-art'
import {liftFace,palm,sofa} from './orla-lobby'

const sides=[-1,1]
const flat={cast:false,receive:false}
const plum=0x442039,flame=0xff9663,pink=0xff5389

// The terrace uses one continuous floor image. Paint in metres, in the
// same axes as the furniture, with the stage at the top of the west view.
function deck(){
  return canvasTexture(1536,1152,c=>{
    c.scale(32,32);c.translate(24,36.2)
    c.fillStyle='#442631';c.fillRect(-24,-37,48,38)
    const r=new Random(8924)
    for(let j=0;j<72;j++)for(let i=-1;i<12;i++){
      const x=-24+4*i+(j%3)*1.33,z=-36.2+j*.5
      c.fillStyle=r.pick(['#955536','#a96a49','#b27552','#ac6345','#af6442'])
      c.fillRect(x+.01,z+.01,3.98,.48)
      c.fillStyle='#5d27241e'
      for(let k=0;k<4;k++)c.fillRect(x+r.range(.05,1.78),z+r.range(.02,.46),r.range(.3,2.13),.032)
    }
    c.lineWidth=.068
    for(const w of [22.72,22.48,21.97]){
      c.strokeStyle=w===22.48?'#29434a':'#f4c583'
      c.strokeRect(-w,-18.2-w+6,w*2,w*2-12)
    }
    for(const s of sides)for(const [u,v] of [[14.47,-10.07],[15.82,-29.8]]){
      c.fillStyle='#683242';c.fillRect(s*u-3.25,v-2.14,6.5,4.28)
      c.strokeStyle='#dd9875';c.strokeRect(s*u-3.08,v-1.96,6.16,3.92)
      for(let i=0;i<17;i++){
        c.fillStyle=i%2?'#a54444':'#853b47'
        c.fillRect(s*u-2.91+i*.346,v-1.8,.341,3.6)
      }
    }
    c.save();c.translate(0,-8.94)
    function disc(radius:number,colour:string){
      c.fillStyle=colour;c.beginPath();c.arc(0,0,radius,0,TAU);c.fill()
    }
    disc(6.44,'#312734');disc(6.31,'#df9757');disc(6.24,'#19343d')
    for(let i=0;i<48;i++){
      c.rotate(PI/24)
      c.fillStyle=i%2?'#bb764f':'#ebad69'
      c.beginPath();c.moveTo(-.27,4.61);c.lineTo(0,i%2?5.44:6.11);c.lineTo(.27,4.61);c.fill()
      c.fillStyle='#65aca7';c.fillRect(-.027,3.2,.054,1.37)
    }
    disc(4.28,'#cc9868');disc(4.21,'#256366');disc(3.68,'#142a37')
    for(let i=0;i<25;i++)disc(3.57-i*.11,i%2?'#2d3640':'#1b2734')
    disc(.93,'#d87957');disc(.75,'#f4bb72');disc(.13,'#201e32')
    c.restore()
    for(const p of roofTables){
      const x=p.z-door.z,z=door.x-p.x
      const glow=c.createRadialGradient(x,z,0,x,z,2.55)
      glow.addColorStop(0,'#ffe09ab2');glow.addColorStop(1,'transparent')
      c.fillStyle=glow;c.fillRect(x-2.55,z-2.55,5.1,5.1)
    }
    for(const x of [-4,0,4]){
      const glow=c.createRadialGradient(x,-5.2,0,x,-5.2,4.9)
      glow.addColorStop(0,x===0?'#ffaf73ad':x<0?'#4fffe581':'#ff367fa4')
      glow.addColorStop(1,'transparent')
      c.fillStyle=glow;c.fillRect(x-5,-10.2,10,10)
    }
  })
}

function marquee(){
  return canvasTexture(1024,256,c=>{
    c.fillStyle='#15172a';c.fillRect(0,0,1024,256)
    c.strokeStyle='#ffa76e';c.lineWidth=6;c.strokeRect(12,11,1000,234)
    c.textBaseline='middle';c.textAlign='center'
    c.fillStyle='#fdc57f';c.font='bold 128px Georgia, serif';c.fillText('A L T A',512,105)
    c.font='bold 44px Arial, sans-serif';c.fillStyle='#96ffe6';c.fillText('S K Y L I N E    S E T',512,199)
    for(const s of sides)for(let i=-4;i<=4;i++){
      const h=[78,116,62,43,26][Math.abs(i)]
      c.fillStyle=i%2?'#ff708d':'#ffbf82'
      c.fillRect(506+s*342+i*22,128-h*.5,13,h)
    }
  })
}

// A half-ring of illuminated ribs frames the sunset. Keep the fall guard
// continuous behind the equipment and the middle of the view open.
function shell(b:Batch,l:Batch,art:Batch,brand:Batch,glass:Batch){
  for(const k of [0,1,2,3]){
    const w=k%2?34:46,dx=w/(k%2?12:16)
    const x=k===1?23:k===3?-23:0,z=k===0?-1.2:k===2?-35.2:-18.2
    for(const q of [b,l,glass])q.frame(x,0,z,k*PI/2)
    b.box(0,.209,0,w,.51,.25,deep,jade)
    b.box(0,.47,0,w,.035,.28,brass)
    l.box(0,.137,0,w,.042,.262,k%2?flame:turquoise)
    b.box(0,1.17,0,w,.08,.134,brass)
    glass.panel(0,1.7,0,w,2.51,0x97e3e0)
    for(let i=0;i<=w/dx+.05;i++){
      const u=i*dx-w*.5
      b.box(u,.822,0,.085,.74,.097,deep)
      if(i%4===0){
        b.box(u,.83,0,.257,.927,.246,ink)
        l.box(u,1.31,0,.25,.125,.25,bright)
      }
    }
  }
  for(const q of [b,l,glass])q.frame()
  b.box(8.56,2.51,-18.9,7.62,5.19,6.15,deep,jade)
  b.box(8.56,4.99,-18.9,8,.49,6.42,deep)
  b.box(8.56,5.28,-18.9,7.91,.161,6.38,brass)
  l.box(8.56,4.84,-18.9,8.016,.078,6.43,flame)
  liftFace(b,l,art,8.56,-15.801,-.145)
  for(const s of sides)for(let i=0;i<5;i++){
    const x=8.56+s*(2.35+i*.308)
    b.box(x,2.36,-15.68,.25,4.693,.31,plum)
    l.panel(x,2.58,-15.515,.039,3.63-i*.33,i%2?flame:turquoise)
  }
  brand.frame(8.56,2.9,-22.014,PI).panel(0,0,0,6.41,1.61,0xffffff)
  for(const s of sides)brand.frame(8.56+s*3.827,2.65,-18.9,s*PI/2).panel(0,0,0,4.51,1.127,0xffffff)
  for(const s of sides){
    const x=s*6.46
    b.tube([x,0,-3.89],[x,1.7,-3.89],.51,plum,12,.39)
    for(const h of [.18,.29,1.43])l.tube([x,h,-3.89],[x,h+.067,-3.89],.525-h*.064,flame,12)
  }
  for(let i=0;i<40;i++){
    const arc=(step:number,r:number):XYZ=>[cos(step*PI/40)*r,.96+sin(step*PI/40)*r,-3.89]
    b.tube(arc(i,6.46),arc(i+1,6.46),.257,plum,8,.257,false)
    for(const r of [6.14,6.78])l.tube(arc(i,r),arc(i+1,r),.058,r>6.46?pink:flame,6,.058,false)
    if(i%2===0)b.tube(arc(i,6.11),arc(i,6.81),.109,brass,6)
    const [x,y,z]=arc(i+.5,6.46)
    l.sphere(x,y,z-.25,.117,.117,.088,i%2?bright:flame,7)
  }
  brand.frame(0,6.39,-4.162,PI).panel(0,0,0,4.18,1.046,0xffffff)
  b.box(0,6.39,-4.092,4.31,1.15,.124,brass)
  for(const s of sides)b.box(s*1.73,7.015,-4,.042,.49,.045,brass)
}

function consoleBooth(b:Batch,l:Batch,brand:Batch,group:T.Group){
  b.box(0,.591,-5.46,4.2,1.18,1.29,ink,plum)
  b.box(0,1.14,-5.46,4.22,.12,1.31,brass)
  b.box(0,1.203,-5.46,4.16,.019,1.25,ink)
  brand.frame(0,.652,-6.12,PI).panel(0,0,0,3.32,.823,0xffffff)
  l.box(0,.144,-5.46,4.224,.054,1.312,flame)
  const vinyl=new Batch(l.material)
  for(const s of sides){
    const x=s*4,z=-5.27,hue=s<0?turquoise:pink
    b.box(x,1.54,z,1.35,3.08,1.31,ink)
    b.box(x,1.53,z-.654,1.25,2.96,.046,plum)
    for(const dx of [-.62,.62])l.box(x+dx,1.53,z-.683,.03,2.96,.031,hue)
    for(const [y,r] of [[.78,.516],[1.876,.41],[2.644,.202]]){
      b.tube([x,y,z-.682],[x,y,z-.729],r,ink,18)
      b.tube([x,y,z-.734],[x,y,z-.793],r*.79,0x313243,16,r*.37)
      b.sphere(x,y,z-.79,r*.278,r*.278,.075,ink)
      l.ring(x,y,z-.746,r*.91,.021,hue,[0,0,0],20)
    }
    const d=s*1.28
    b.tube([d,1.214,-5.46],[d,1.257,-5.46],.528,brass,28)
    b.tube([d,1.258,-5.46],[d,1.269,-5.46],.494,0x15151c,28)
    for(const r of [.266,.35,.43])b.ring(d,1.27,-5.46,r,.004,0x433b47,[PI/2,0,0],24)
    l.tube([d,1.268,-5.46],[d,1.273,-5.46],.154,hue,20)
    b.tube([s*1.868,1.23,-5.062],[s*1.868,1.336,-5.062],.058,brass,6)
    b.tube([s*1.868,1.336,-5.062],[s*1.604,1.294,-5.512],.021,ivory,6)
    vinyl.box(s*.092,.005,0,.081,.01,.021,ink)
  }
  const turn=vinyl.finish(group,{...flat,name:'Alta · labels'})!
  turn.position.set(-1.28,1.274,-5.46)
  const flip=turn.clone()
  flip.position.x=1.28;group.add(flip)
  for(let i=0;i<7;i++){
    const x=(i-3)*.134
    l.box(x,1.225,-5.33,.014,.022,.468,i%2?turquoise:flame)
    b.box(x,1.268,-5.33+sin(i*2.41)*.13,.106,.077,.121,ivory)
    if(i===3)l.box(x,1.235,-5.871,.079,.032,.319,bright)
  }
  // A circle on the left, a diamond on the right, as on the score.
  l.tube([padU,1.212,padV],[padU,padY,padV],.131,flame,20)
  l.frame(-padU,padY-.017,padV,PI*.25).box(0,0,0,.185,.034,.185,turquoise)
  l.frame()
  const eq=new Batch(l.material)
  for(const s of sides)for(let i=0;i<10;i++){
    const x=s*(2.21+.119*i)
    b.box(x,.67,-5.27,.119,1.34,.23,ink)
    for(let j=0;j<=5+Math.round(3*sin(i*1.25));j++)
      eq.box(x,.325+j*.105,-5.397,.093,.074,.035,j<5?turquoise:j<7?bright:pink)
  }
  const meter=eq.finish(group,{...flat,name:'Alta · levels'})!
  return (time:number,pulse:number)=>{
    turn.rotation.y=flip.rotation.y=-time*3.491
    meter.scale.y=.74+.26*pulse
  }
}

function lounge(b:Batch,l:Batch){
  const point=(p:{x:number,z:number})=>[p.z-door.z,door.x-p.x]
  for(const [i,p] of roofSeats.entries()){
    const [x,z]=point(p)
    sofa(b,x,-lobbyY,z,0,p.d,i%2?jade:berry)
  }
  for(const [i,p] of roofPalms.entries()){
    const [x,z]=point(p)
    palm(b,x,-lobbyY,z,2.9+(i%3)*.68)
    l.ring(x,.729,z,.539,.031,i%2?flame:turquoise,[PI/2,0,0],12)
  }
  for(const [i,p] of roofTables.entries()){
    const [x,z]=point(p),tall=i%3===2,h=tall?1.12:.68,r=tall?.75:.87
    b.tube([x,0,z],[x,.085,z],.491,brass,16,.4)
    b.tube([x,.061,z],[x,h-.104,z],.133,jade,8)
    b.tube([x,h-.124,z],[x,h-.065,z],r,brass,18)
    b.tube([x,h-.065,z],[x,h,z],r,oak,18)
    b.tube([x,h,z],[x,h+.05,z],.155,ink,8)
    l.sphere(x,h+.182,z,.147,.165,.147,bright,9)
    for(const s of sides){
      const u=x+s*r*.62
      b.tube([u,h,z],[u,h+.223,z],.071,s>0?flame:coral,8,.097)
      b.tube([u,h+.075,z],[u+.041,h+.31,z],.009,ivory,5)
      b.sphere(u-.063,h+.232,z,.042,.046,.015,turquoise,5)
    }
  }
  for(const s of sides){
    const x=21*s
    for(const z of [-32.36,-3.48]){
      b.tube([x,0,z],[x,5.39,z],.066,brass,7)
      l.sphere(x,5.4,z,.105,.105,.105,bright,6)
    }
    for(const k of [0,1]){
      const cord=(j:number):XYZ=>[k?-21+42*j:x,5.18-(k?1.72:1.12)*sin(j*PI),k?-32.36:-3.48-j*28.88]
      if(k&&s<0)continue
      for(let i=0;i<24;i++){
        b.tube(cord(i/24),cord((i+1)/24),.017,ink,4)
        const [u,y,z]=cord((i+.5)/24)
        b.box(u,y-.075,z,.06,.178,.06,ink)
        l.sphere(u,y-.209,z,.071,.107,.071,i%4?bright:flame,6)
      }
    }
  }
}

// All four streamers share one small dynamic mesh. Keep the first
// column anchored and let the tips catch gusts.
function ribbons(group:T.Group){
  const b=new Batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  for(const x of [-21,21])for(const z of [-32.36,-3.48])for(let i=0;i<12;i++){
    const edge=(j:number,down:number):XYZ=>[x+.212*j,5.16-down*(.562-.021*j),z]
    b.quad(edge(i,0),edge(i,1),edge(i+1,1),edge(i+1,0),i%4===0?bright:x>0?coral:turquoise)
  }
  const mesh=b.finish(group,{...flat,name:'Alta · streamers'})!
  const a=mesh.geometry.getAttribute('position') as T.BufferAttribute
  const base=a.array.slice()
  a.setUsage(T.DynamicDrawUsage)
  return (t:number,rain:number)=>{
    for(let i=0;i<a.count;i++){
      const x=base[i*3],z=base[i*3+2],k=(x-(x>0?21:-21))/2.544
      const phase=t*(4.39+rain)-k*7.31+x+z
      a.setY(i,base[i*3+1]+k*(.154*sin(phase)-.221+.203*rain))
      a.setZ(i,z+k*.53*sin(phase*.73))
    }
    a.needsUpdate=true
  }
}

export function roofScene(group:T.Group,solid:T.Material,glow:T.Material,signs:T.Material){
  group.position.y=roofY
  const b=new Batch(solid),l=new Batch(glow),art=new Batch(signs)
  const brand=new Batch(new T.MeshBasicMaterial({map:marquee()}))
  const glass=new Batch(new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.084,depthWrite:false,side:T.DoubleSide}))
  const wood=new T.MeshBasicMaterial({map:deck()})
  new Batch(wood).plane(0,0,-18.2,48,36,0xffffff).finish(group,{...flat,name:'Alta · inlaid deck'})
  shell(b,l,art,brand,glass)
  lounge(b,l)
  const rotate=consoleBooth(b,l,brand,group),wave=ribbons(group)
  b.finish(group,{name:'Alta · furniture'})
  art.finish(group,{...flat,name:'Alta · lift'})
  l.finish(group,{...flat,name:'Alta · lights'})
  glass.finish(group,{...flat,name:'Alta · windscreens'})
  brand.finish(group,{...flat,name:'Alta · marquee'})
  return (g:Game,night:number)=>{
    const r=g.hotel.round
    const phase=r?r.time/r.period:g.time/.72
    const pulse=(1+cos(phase*TAU))*.5
    wood.color.setRGB(1-.59*night,1-.61*night,1-.39*night)
    rotate(g.time,pulse)
    wave(g.time,g.rain)
  }
}
