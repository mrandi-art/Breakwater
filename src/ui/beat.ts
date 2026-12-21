import { cos, PI, sin, TAU } from '../core/math'
import type { BeatMatch } from '../sim/jobs/night-shift'

export function paintBeat(canvas:HTMLCanvasElement,b:BeatMatch) {
  const ctx=canvas.getContext('2d')!
  ctx.clearRect(0,0,480,480)
  ctx.save()
  ctx.translate(240,240)
  function ring(r:number,a:number,end:number,ink:string,w:number){
    ctx.beginPath()
    ctx.arc(0,0,r,a*TAU-PI/2,end*TAU-PI/2)
    ctx.strokeStyle=ink;ctx.lineWidth=w;ctx.stroke()
  }
  function disc(r:number,color:string) {
    ctx.beginPath();ctx.arc(0,0,r,0,TAU)
    ctx.fillStyle=color;ctx.fill()
  }
  disc(202,'#0d1c23')
  const angle=b.phase*TAU
  const col=b.feedback>0?(b.good?'#93fbd3':'#ff8570'):'#fff8e8'
  for(let i=0;i<13;i++)ring(63+i*8,0,1,i%3===0?'#283337':'#1e2a2d',2)
  ring(186,0,1,'#435158',33)
  ring(185,b.goal-b.width/2,b.goal+b.width/2,'#83f7bf',35)
  ring(206,b.goal-b.width/2,b.goal+b.width/2,'#b4ffda',4)
  for(let i=0;i<60;i++){
    const t=i*TAU/60,x=sin(t),y=-cos(t),r=i%5===0?146:154
    ctx.beginPath();ctx.moveTo(x*r,y*r);ctx.lineTo(x*162,y*162)
    ctx.strokeStyle=i%5===0?'#96a6a9':'#536067';ctx.lineWidth=i%5===0?4:2;ctx.stroke()
  }
  ctx.save()
  ctx.rotate(angle)
  ctx.beginPath();ctx.moveTo(-17,-224);ctx.lineTo(17,-224);ctx.lineTo(0,-186);ctx.closePath()
  ctx.fillStyle=col;ctx.fill()
  ctx.beginPath();ctx.moveTo(0,-84);ctx.lineTo(0,-196)
  ctx.lineWidth=6;ctx.strokeStyle=col;ctx.stroke()
  ctx.restore()
  disc(89,'#123c42')
  ring(89,.02,.98,'#43808a',2)
  ctx.font='italic 700 79px "Barlow Condensed",sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle=col;ctx.fillText(b.hits+' / 3',-4,-14)
  for(let i=0;i<3;i++){
    ctx.save()
    ctx.translate((i-1)*29,39)
    disc(7,i<3-b.strikes?'#ffd367':'#823d3d')
    ctx.restore()
  }
  ctx.restore()
}
