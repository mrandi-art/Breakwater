import {clamp,cos,max,min,round,sin,TAU} from '../../core/math'
import {board,rails} from '../../sim/action/gallery'
import type {Gallery,Spark,Token} from '../../sim/action/gallery'
import {circle,medallion,midway,tint} from './midway'

type Paint=CanvasRenderingContext2D
const surface=(w:number,h:number)=>{
  const result=document.createElement('canvas')
  result.width=w;result.height=h
  return result
}

function burst(c:Paint,p:Spark){
  const t=p.age/.65
  const col=p.kind?tint[p.kind]:'#fff1e7'
  c.save()
  if(t<.25){
    const from=board.w*.5
    c.globalAlpha=1-t*4
    c.strokeStyle=col;c.lineWidth=10
    c.beginPath();c.moveTo(from,board.h);c.lineTo(p.x,p.y);c.stroke()
    c.strokeStyle='#fff';c.lineWidth=3;c.stroke()
  }
  c.globalAlpha=clamp((1-t)*2.2)
  c.lineWidth=4*(1-t);c.strokeStyle=col
  c.beginPath();c.arc(p.x,p.y,(p.kind?80:34)*Math.sqrt(t)+8,0,TAU);c.stroke()
  if(p.kind){
    for(let k=0;k<15;k++){
      const angle=k*TAU/15,r=(40+k%4*23)*Math.sqrt(t)
      const x=p.x+cos(angle)*r,y=p.y+sin(angle)*r+t*t*37
      circle(c,x,y,(3+k%5)*(1-t),k%2?col:'#fff7c8')
    }
  }
  const label=p.award?'+'+p.award:'MISS'
  c.font='italic 900 38px "Barlow Condensed"'
  c.textAlign='center';c.lineWidth=7;c.lineJoin='round'
  const x=clamp(p.x,52,908),y=p.y<83?p.y+54+t*36:max(40,p.y-t*72-25)
  c.strokeStyle='#141734';c.strokeText(label,x,y)
  c.fillStyle=col;c.fillText(label,x,y)
  c.restore()
}

function reticle(c:Paint,x:number,y:number,aligned:boolean){
  c.save()
  c.translate(x,y)
  c.beginPath()
  for(let k=0;k<4;k++){
    c.rotate(TAU*.25)
    c.moveTo(0,-26);c.lineTo(0,-11)
    c.moveTo(17,0);c.arc(0,0,17,0,TAU*.25)
  }
  c.lineCap='round'
  c.strokeStyle='#101429';c.lineWidth=6;c.stroke()
  c.strokeStyle=aligned?'#82ffaf':'#fffceb';c.lineWidth=2.75;c.stroke()
  circle(c,0,0,4,'#14142b');circle(c,0,0,2,'#fff')
  c.restore()
}

/** No moving DOM hit areas. The drawing and every input device use the same
 * fixed board coordinates, regardless of resolution or display density. */
export class GalleryDisplay {
  private backdrop=surface(1,1)
  private icons=new Map<Token,HTMLCanvasElement>()
  constructor(private canvas:HTMLCanvasElement){
    for(const kind of ['star','fish','shell'] as const){
      const sprite=surface(256,256)
      const c=sprite.getContext('2d')!
      c.scale(2,2)
      medallion(c,kind,64,64,50)
      this.icons.set(kind,sprite)
    }
  }
  draw(g:Gallery,touch:boolean){
    const canvas=this.canvas
    const scale=min(2,devicePixelRatio||1,1920/max(1,canvas.clientWidth))
    const w=max(1,round(canvas.clientWidth*scale)),h=max(1,round(canvas.clientHeight*scale))
    if(this.backdrop.width!==w||this.backdrop.height!==h){
      this.backdrop.width=canvas.width=w
      this.backdrop.height=canvas.height=h
      const ctx=this.backdrop.getContext('2d')!
      ctx.scale(w/board.w,h/board.h)
      midway(ctx)
    }
    const c=canvas.getContext('2d',{alpha:false})!
    c.setTransform(1,0,0,1,0,0)
    c.drawImage(this.backdrop,0,0)
    c.scale(w/board.w,h/board.h)
    // Neon reflections and the patterned brass runners below each row.
    for(let j=0;j<45;j++){
      const y=224+(j*53)%249
      const x=480+sin(j*29)*141+sin(g.elapsed*2.67+j)*22
      c.fillStyle=j%3?'#ffcc984d':'#9be7ff63'
      c.fillRect(x,y,7+j%23,1.95)
    }
    for(const [i,t] of g.targets.entries()){
      if(t.r<1)continue
      const rail=rails[i>>1]
      c.fillStyle='#171833';c.fillRect(t.x-6,t.y,12,rail-t.y)
      c.fillStyle='#b27965';c.fillRect(t.x-3,t.y,4,rail-t.y)
      c.fillStyle='#171832';c.fillRect(t.x-15,rail-5,30,9)
      c.fillStyle=tint[t.kind];c.fillRect(t.x-11,rail-2,22,3)
      const r=t.r*1.28
      c.drawImage(this.icons.get(t.kind)!,t.x-r,t.y-r,2*r,2*r)
    }
    for(const p of g.sparks)burst(c,p)
    if(!touch&&g.phase==='play')reticle(c,g.cursor.x,g.cursor.y,!!g.aligned)
  }
}
