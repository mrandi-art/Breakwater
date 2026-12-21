import {abs,cos,Random,sin,TAU} from '../../core/math'
import type {Token} from '../../sim/action/gallery'
import {rails} from '../../sim/action/gallery'

type Paint=CanvasRenderingContext2D

export function circle(c:Paint,x:number,y:number,r:number,fill:string|CanvasGradient){
  c.fillStyle=fill
  c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}

function palm(c:Paint,x:number,y:number,size:number){
  c.save()
  c.translate(x,y);c.scale(size,abs(size))
  c.fillStyle='#171939'
  c.fill(new Path2D('M-8 0 Q-9 -65 32 -128 Q-1 -54 7 0Z'))
  c.translate(32,-128)
  for(const [a,s] of [[-.87,1.04],[-.19,1],[.44,.94],[1.12,.64],[-.85,-.88],[.05,-1],[.55,-.81],[1.1,-.66]]){
    c.save()
    c.scale(s,abs(s));c.rotate(a)
    c.fill(new Path2D('M0 0 Q40 -40 78 16 Q67 7 57 6 L53 0 L54 6 L48 5 L42 -4 L44 4 L35 3 L32 -6 L30 2 L20 1 L17 -4 L16 1Z'))
    c.restore()
  }
  c.restore()
}

function skyline(c:Paint,rand:Random,horizon:number){
  for(const side of [-1,1]){
    c.save()
    if(side===-1){c.translate(960,0);c.scale(-1,1)}
    for(let k=0;k<2;k++){
      let x=0
      while(x<365){
        const w=rand.range(10,35),h=rand.range(32,145)*(1-x/386)*(k?.63:1)
        const y=horizon-h
        c.fillStyle=k?'#322348':'#75436b'
        c.fillRect(x,y,w,h)
        if(rand.chance(.6)){
          c.fillRect(x+w*.22,y-6,w*.62,8)
          c.fillRect(x+w*.54,y-17,1.4,13)
        }
        for(let i=4;i<w-2;i+=5){
          for(let j=7;j<h;j+=6){
            if(rand.chance(.48))continue
            c.fillStyle=rand.pick(['#ff9982','#ef79a5','#827bb0','#ffc78e'])
            c.fillRect(x+i,y+j,2.3,2.1)
          }
        }
        x+=w+rand.range(0,2)
      }
    }
    c.restore()
  }
}

/** Painted once per display size. The cabinet glass uses a crop of the same
 * original Sunport panorama as the larger game in the player's view. */
export function midway(c:Paint){
  const random=new Random(4018),horizon=217
  const sky=c.createLinearGradient(0,0,0,horizon)
  sky.addColorStop(0,'#151946');sky.addColorStop(.39,'#623782')
  sky.addColorStop(.81,'#e96586');sky.addColorStop(1,'#ffac72')
  c.fillStyle=sky;c.fillRect(0,0,960,horizon)
  for(let i=0;i<123;i++)circle(c,random.range(0,960),random.range(0,145),random.range(.35,1.12),'#fff2de95')
  const sun=c.createLinearGradient(0,52,0,horizon)
  sun.addColorStop(0,'#fffacd');sun.addColorStop(.39,'#ffcc62');sun.addColorStop(1,'#ff6962')
  c.save()
  c.beginPath();c.rect(0,0,960,horizon);c.clip()
  const haze=c.createRadialGradient(480,146,61,480,146,267)
  haze.addColorStop(0,'#ffb546c0');haze.addColorStop(1,'#ff884500')
  circle(c,480,146,267,haze)
  c.beginPath()
  c.rect(0,0,960,131)
  for(let y=133;y<horizon;y+=14)c.rect(0,y,960,12-(y-133)*.081)
  c.clip();circle(c,480,156,102,sun)
  c.restore()
  for(let i=0;i<26;i++){
    const x=random.range(0,960),y=random.range(74,horizon-10)
    c.fillStyle='#ffd9b12e'
    c.fillRect(x,y,random.range(22,184),random.range(.8,2.8))
  }
  skyline(c,random,horizon)
  // The illuminated wheel and its pier.
  c.save()
  c.translate(731,134)
  c.strokeStyle='#2d1d4b';c.lineWidth=5
  c.beginPath();c.moveTo(-32,81);c.lineTo(0,0);c.lineTo(32,81);c.stroke()
  for(const r of [56,64]){
    c.beginPath();c.arc(0,0,r,0,TAU);c.lineWidth=3;c.stroke()
  }
  for(let j=0;j<18;j++){
    c.rotate(TAU/18)
    c.fillStyle='#2d1d4b';c.fillRect(-.9,-63,1.8,63)
    circle(c,0,-65,5.3,'#281f42')
    circle(c,0,-65,3,j%2?'#ff9c63':'#88e6cf')
    circle(c,0,-56,1.8,'#fffaca')
  }
  circle(c,0,0,8.4,'#251f43');circle(c,0,0,4,'#ffb676')
  c.restore()
  c.fillStyle='#221e43'
  c.fillRect(590,202,370,7)
  for(let i=596;i<956;i+=15){
    c.fillStyle='#231e40';c.fillRect(i,195,3,22)
    circle(c,i+1.5,194,2.45,'#ffd982')
  }
  palm(c,20,horizon,1.29);palm(c,131,horizon,-.75)
  palm(c,926,horizon,-1.17);palm(c,830,horizon,.68)
  const water=c.createLinearGradient(0,horizon,0,500)
  water.addColorStop(0,'#61578e');water.addColorStop(.28,'#204e77')
  water.addColorStop(.63,'#133e5d');water.addColorStop(1,'#102242')
  c.fillStyle=water;c.fillRect(0,horizon,960,500-horizon)
  for(let i=0;i<660;i++){
    const x=random.range(-28,952),y=random.range(horizon,500)
    const near=abs(x-476)<random.range(5,175)
    c.fillStyle=near?'#ffb49442':random.chance(.5)?'#7ce9e918':'#07183932'
    c.fillRect(x,y,random.range(4,49),random.range(.7,2.5))
  }
  for(let i=0;i<64;i++){
    const y=horizon+i*1.91
    const width=random.range(7,123)*(1-i/77)
    c.fillStyle='rgba(255,195,112,'+(.83-i/79)+')'
    c.fillRect(480-width*.5+random.range(-28,28),y,width,1.45)
  }
  // Brass rails and dark recesses under the three moving belts.
  for(const y of rails){
    c.fillStyle='#101632';c.fillRect(0,y,960,13)
    c.fillStyle='#131025';c.fillRect(0,y+3,960,6)
    c.fillStyle='#fbac71';c.fillRect(0,y,960,2)
    c.fillStyle='#5085a4';c.fillRect(0,y+11,960,2)
    for(let x=15;x<960;x+=30)c.fillRect(x,y+5,4,2)
  }
  const edge=c.createRadialGradient(480,238,170,480,238,555)
  edge.addColorStop(0,'#08072000');edge.addColorStop(1,'#08072078')
  c.fillStyle=edge;c.fillRect(0,0,960,500)
}

export const tint={fish:'#5ffff1',star:'#ffce56',shell:'#ff7ba6'}
const icons={
  star:'M0 -32 L9 -11 L32 -10 L15 5 L20 28 L0 16 L-20 28 L-15 5 L-32 -10 L-9 -11Z',
  fish:'M-35 0 Q-13 -31 15 -13 L9 -22 Q24 -19 22 -10 L35 -19 Q30 -2 35 16 L19 9 Q-1 27 -22 12 Q-31 9 -35 0Z',
  shell:'M-12 24 L-32 0 Q-36 -12 -26 -13 Q-23 -24 -14 -21 Q0 -36 14 -21 Q23 -24 26 -13 Q36 -12 32 0 L12 24 L14 29 L-14 29Z',
}

/** Enamel medallions with bulb rims. Scale and centre are in board units. */
export function medallion(c:Paint,kind:Token,x:number,y:number,r:number){
  c.save()
  c.translate(x,y);c.scale(r/50,r/50)
  const col=tint[kind],ink='#141634'
  c.shadowBlur=14;c.shadowColor=col
  circle(c,0,0,51,ink)
  c.shadowBlur=0
  circle(c,0,0,49,col);circle(c,0,0,45,ink)
  const face=c.createLinearGradient(0,-38,0,36)
  face.addColorStop(0,col+'99');face.addColorStop(.65,col+'24');face.addColorStop(1,col+'55')
  circle(c,0,0,38,face)
  for(let j=0;j<24;j++){
    const a=j*TAU/24
    circle(c,sin(a)*41.6,cos(a)*41.6,1.74,j%2?col:'#fffcea')
  }
  const shape=new Path2D(icons[kind])
  c.lineJoin='round'
  c.strokeStyle=ink;c.lineWidth=5;c.stroke(shape)
  c.fillStyle=col;c.fill(shape)
  c.strokeStyle='#fff9da';c.lineWidth=1.8;c.stroke(shape)
  if(kind==='fish')circle(c,-18,-2,3.5,ink)
  if(kind==='shell'){
    c.strokeStyle='#812e61';c.lineWidth=2.3
    for(const dx of [-22,-10,0,10,22]){
      c.beginPath();c.moveTo(dx*.22,17);c.lineTo(dx,abs(dx)*.48-18);c.stroke()
    }
  }
  c.restore()
}
