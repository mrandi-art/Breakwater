import {CanvasTexture,SRGBColorSpace} from 'three'
import type {MeshLambertMaterial,Texture} from 'three'
import {isDefault,tops,shorts} from '../sim/outfit'
import type {Outfit} from '../sim/outfit'

type Paint=CanvasRenderingContext2D
function stripe(p:Paint,y:number,h:number,ink:string){
  p.fillStyle=ink
  p.fillRect(0,y,1024,h)
}
function label(p:Paint,x:number,y:number,size:number,ink:string,word:string){
  p.font='italic 900 '+size+'px "Barlow Condensed",sans-serif'
  p.textAlign='center'
  p.fillStyle=ink
  p.fillText(word,x,y)
}
function sunset(p:Paint,x:number,y:number,scale:number){
  p.save()
  p.translate(x,y)
  p.scale(scale,scale)
  const sun=p.createLinearGradient(0,-87,0,74)
  sun.addColorStop(0,'#ffda7a')
  sun.addColorStop(1,'#fc505d')
  p.fillStyle=sun
  p.beginPath();p.arc(0,0,87,0,Math.PI*2);p.fill()
  // The horizon breaks up into bands lower down the disc.
  for(let i=0;i<7;i++){
    p.fillStyle='#182039'
    p.fillRect(-91,4+12*i,182,3+i)
  }
  p.strokeStyle='#181e33'
  p.lineCap='round'
  for(const [dx,dy,r] of [[-5,-14,1],[29,-31,.73],[48,-10,.43]]){
    p.save()
    p.translate(dx,dy);p.scale(r,r)
    p.lineWidth=4
    p.beginPath();p.moveTo(-14,-5);p.quadraticCurveTo(-5,-7,0,1)
    p.quadraticCurveTo(5,-7,14,-6);p.stroke()
    p.restore()
  }
  label(p,0,106,32,'#fff4cb','SUNPORT')
  p.restore()
}

// This matches the UV islands in wardrobe.ts. The original watch, arm, shoe,
// sock and blank patches in the bottom 128 pixels stay completely untouched.
export function printFabric(p:Paint,source:CanvasImageSource,style:Outfit){
  const top=tops.find(t=>t.id===style.top)!,bottom=shorts.find(t=>t.id===style.shorts)!
  // Economy replaces the image with a 512 px copy. Keep the print in
  // the atlas's original coordinate space even when switching presets.
  p.setTransform(p.canvas.width/1024,0,0,p.canvas.height/1024,0,0)
  p.drawImage(source,0,0,1024,1024)
  if(style.top!=='shell'){
    p.save()
    p.beginPath();p.rect(0,0,1024,480);p.clip()
    p.globalCompositeOperation='multiply'
    stripe(p,0,480,top.base)
    p.globalCompositeOperation='source-over'
    if(style.top==='sundown'){
      sunset(p,260,210,1.17)
      sunset(p,829,160,.36)
    }else if(style.top==='racing'){
      for(const y of [308,345]){
        stripe(p,y,21,'#ffefd2')
        stripe(p,y+21,5,'#7d261f')
      }
      label(p,260,146,35,top.accent,'MARLIN')
      label(p,260,279,157,top.accent,'08')
      label(p,766,228,66,top.accent,'MARLIN')
    }else if(style.top==='coast'){
      for(let i=0;i<12;i++){
        p.fillStyle=i%2?'#114c69':'#a5efd6'
        p.beginPath()
        for(let x=0;x<=1024;x+=4)p.lineTo(x,238+i*19+21*Math.sin(x*Math.PI/128+i*.25))
        p.lineTo(1024,490);p.lineTo(0,490);p.fill()
      }
      label(p,262,167,38,'#043a4d','SKIMMER')
      label(p,840,159,52,'#043a4d','≈')
    }else{
      const gradient=p.createLinearGradient(0,130,0,455)
      gradient.addColorStop(0,'#7e4a9a00');gradient.addColorStop(1,'#fa7995')
      p.fillStyle=gradient;p.fillRect(0,0,1024,470)
      p.strokeStyle='#ffe5c4';p.lineWidth=3
      for(let i=0;i<7;i++){
        p.beginPath();p.ellipse(258,210,99-i*11,99,.36,0,Math.PI*2);p.stroke()
      }
      label(p,258,362,32,'#fff0d2','ALTA')
      label(p,766,193,41,'#ffdbc9','ALTA')
    }
    stripe(p,451,3,'#fffcda77')
    stripe(p,457,3,'#00000044')
    p.restore()
  }
  if(style.shorts!=='dune'){
    p.save()
    p.beginPath();p.rect(0,483,1024,412);p.clip()
    stripe(p,483,412,bottom.base)
    for(let y=486;y<895;y+=4)stripe(p,y,1,'#fffce019')
    p.fillStyle='#10121b14'
    for(let x=0;x<1024;x+=3)p.fillRect(x,480,1,420)
    for(const x of [246,258,758,770]){
      p.fillStyle='#0a142a31';p.fillRect(x,486,4,407)
      p.fillStyle='#f5f5db55';p.fillRect(x+4,486,2,407)
    }
    if(style.shorts==='lagoon'){
      for(let y=802;y<873;y+=19)stripe(p,y,8,bottom.accent)
    }else{
      stripe(p,848,style.shorts==='mango'?18:4,bottom.accent)
      stripe(p,865,2,'#0a142a66')
    }
    for(const x of [220,732]){
      p.fillStyle=bottom.accent;p.fillRect(x,680,46,20)
      label(p,x+23,695,16,bottom.base,'SP')
    }
    p.restore()
  }
}

// One optional atlas per rig at the current quality. No extra draw calls, material swaps or texture
// uploads during normal play. The driver silhouette uses the same top colour.
export class Fabric {
  private source?:Texture|null
  private cloth?:CanvasTexture
  private image?:unknown
  private top:Outfit['top']='shell'
  private bottom:Outfit['shorts']='dune'
  constructor(private material?:MeshLambertMaterial){this.source=material?.map}
  wear(style:Outfit){
    if(this.top===style.top&&this.bottom===style.shorts&&(isDefault(style)||this.image===this.source?.image))return
    this.image=this.source?.image
    this.top=style.top;this.bottom=style.shorts
    if(this.source&&this.material){
      if(isDefault(style))this.material.map=this.source
      else{
        const size=(this.source.image as HTMLCanvasElement).width
        if(!this.cloth||(this.cloth.image as HTMLCanvasElement).width!==size){
          this.cloth?.dispose()
          const canvas=document.createElement('canvas')
          canvas.width=canvas.height=size
          this.cloth=new CanvasTexture(canvas)
          this.cloth.colorSpace=SRGBColorSpace
          this.cloth.anisotropy=this.source.anisotropy
        }
        printFabric((this.cloth.image as HTMLCanvasElement).getContext('2d')!,this.source.image as CanvasImageSource,style)
        this.cloth.needsUpdate=true
        this.material.map=this.cloth
      }
    }
    return style.top==='shell'?'default':tops.find(t=>t.id===style.top)!.base
  }
}
