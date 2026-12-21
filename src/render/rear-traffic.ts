import * as T from 'three'
import {abs,clamp,cos,max,min,sin} from '../core/math'
import type {Vehicle} from '../sim/vehicle'
import type {Game} from '../sim/game'

// Economy and Performance use a small proximity display. Lateral coordinates
// are relative to the driver, so a car on the left stays on the left.
export function rearContact(c:Vehicle,b:Vehicle){
  const x=b.x-c.x,z=b.z-c.z,dx=cos(c.h),dz=sin(c.h)
  const back=z*dx-x*dz-c.model.length*.5,lateral=x*dx+z*dz
  if(back<=.1||back>48||abs(lateral)>min(11,back*1.12+1.6)||abs(b.y-c.y)>3)return
  const yaw=b.h-c.h
  const span=abs(cos(yaw))*b.model.width+abs(sin(yaw))*b.model.length
  const length=abs(cos(yaw))*b.model.length+abs(sin(yaw))*b.model.width
  const gap=max(0,back-length*.5)
  const size=clamp(245*span/(back+3),13,116)
  return {x:208+175*lateral/(back+2),y:42+min(58,268/(back+1.7)),size,gap,back,
    colour:b.color,forward:cos(yaw)>.23,brake:b.brake,side:abs(sin(yaw))>.8}
}

type Marker=NonNullable<ReturnType<typeof rearContact>>
export class RearTraffic {
  readonly texture:T.CanvasTexture
  private context:CanvasRenderingContext2D
  private contacts:Marker[]=[]
  constructor(){
    const canvas=document.createElement('canvas')
    canvas.width=416;canvas.height=112
    this.context=canvas.getContext('2d')!
    this.texture=new T.CanvasTexture(canvas)
    this.texture.colorSpace=T.SRGBColorSpace
    this.texture.generateMipmaps=false
    this.texture.minFilter=T.LinearFilter
  }
  update(g:Game,c:Vehicle,night:number){
    const ctx=this.context
    const fill=ctx.createLinearGradient(0,0,0,112)
    fill.addColorStop(0,night>.5?'#091920':'#23404c')
    fill.addColorStop(.36,'#11232c')
    fill.addColorStop(1,night>.5?'#173136':'#2d474e')
    ctx.fillStyle=fill;ctx.fillRect(0,0,416,112)
    ctx.lineWidth=2;ctx.strokeStyle='#568286'
    ctx.beginPath()
    for(const d of [-1,1]){
      ctx.moveTo(208+d*17,39);ctx.lineTo(208+d*115,112)
      ctx.moveTo(208+d*49,39);ctx.lineTo(208+d*308,112)
    }
    for(const y of [39,55,80]){ctx.moveTo(0,y);ctx.lineTo(416,y)}
    ctx.stroke()
    ctx.font='italic 900 31px "Barlow Condensed",sans-serif'
    ctx.fillStyle='#a5e7dc';ctx.fillText('REAR',19,32)
    const cars=this.contacts
    cars.length=0
    for(const b of g.autos){
      if(c===b||b.wreckedAt!==undefined)continue
      const p=rearContact(c,b)
      if(p&&g.city.trace(c,b,c.y+1,.14,true)>=1)cars.push(p)
    }
    cars.sort((a,b)=>b.back-a.back)
    let nearest=Infinity
    for(const p of cars){
      const w=p.size,h=w*(p.side?.31:.57),x=p.x-w*.5,y=p.y-h
      const bright=p.gap<5?'#ffae62':'#b8f3ee'
      ctx.fillStyle='#'+p.colour.toString(16).padStart(6,'0')
      ctx.strokeStyle=bright;ctx.lineWidth=1.8
      ctx.beginPath();ctx.roundRect(x,y,w,h,w*.11);ctx.fill();ctx.stroke()
      ctx.fillStyle='#132733';ctx.fillRect(x+w*.15,y+h*.1,w*.7,h*.33)
      ctx.fillStyle=p.forward?'#fff8c9':p.brake?'#ff3926':'#ff8274'
      for(const i of [.09,.69])ctx.fillRect(x+w*i,y+h*.62,w*.22,max(2,h*.13))
      if(abs(p.x-208)<104)nearest=min(nearest,p.gap)
    }
    if(nearest<Infinity){
      ctx.textAlign='right';ctx.fillStyle=nearest<5?'#ffae62':'#c6fff6'
      ctx.fillText(Math.round(nearest)+' m',397,32);ctx.textAlign='left'
    }
    this.texture.needsUpdate=true
  }
}
