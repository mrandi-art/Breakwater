import * as T from 'three'
import {Random} from '../core/math'
import {Batch,canvasTexture} from './mesh'
import type {Tint} from './mesh'

const paper='#fff5d8',sea='#0e7375',dark='#102f3d',red='#ed5a3e'
const tiles={
  header:[0,0,2048,408],
  service:[0,408,720,176],
  paint:[720,408,720,176],
  bay:[1440,408,608,176],
  hours:[0,584,320,440],
  race:[320,584,336,440],
  blue:[656,584,320,440],
  crest:[976,584,440,440],
  tune:[1416,584,632,220],
  way:[1416,804,632,110],
  reverse:[1416,914,632,110],
} as const
type Label=keyof typeof tiles
type Painter=CanvasRenderingContext2D
function marlin(c:Painter,x:number,y:number,s:number){
  c.save()
  c.translate(x,y);c.scale(s,s)
  c.fillStyle=red
  c.beginPath();c.arc(0,0,129,0,Math.PI*2);c.fill()
  c.fillStyle=paper
  c.fill(new Path2D('M -332 -86 L-131 -52 Q -23 -101 141 13 L 239 -67 Q 202 -12 186 18 Q 214 72 251 89 L 140 35 Q 35 26 -17 -5 L-11 79 L-69 -9 Q-123 -24 -138 -36 Z'))
  c.fill(new Path2D('M -94 -78 Q 11 -165 98 -141 Q 51 -102 83 -36 Q 4 -87 -94 -78 Z'))
  c.fillStyle=dark
  c.fill(new Path2D('M -151 -58 L-124 -55 Q -40 -93 126 12 Q 38 -22 -36 -31 L -94 -38 Z'))
  c.beginPath();c.arc(-102,-44,5,0,Math.PI*2);c.fill()
  for(let j=0;j<3;j++){
    c.fillStyle=j===2?red:paper
    c.beginPath()
    c.moveTo(-211+j*27,80+j*21)
    c.quadraticCurveTo(-44,48+j*21,139-j*24,71+j*21)
    c.quadraticCurveTo(-38,64+j*21,-211+j*27,89+j*21)
    c.fill()
  }
  c.restore()
}
function artwork(c:Painter){
  const rng=new Random(37523)
  for(const key of Object.keys(tiles) as Label[]){
    const [x,y,w,h]=tiles[key]
    c.save()
    c.translate(x,y)
    c.beginPath();c.rect(0,0,w,h);c.clip()
    c.textAlign='center';c.textBaseline='middle'
    const bg=(color:string)=>{
      c.fillStyle=color;c.fillRect(0,0,w,h)
      c.strokeStyle=paper;c.lineWidth=4;c.strokeRect(12,12,w-24,h-24)
    }
    const title=(s:string,px:number,py:number,size:number,maxWidth:number,color=paper)=>{
      c.font='italic 900 '+size+'px "Barlow Condensed", sans-serif'
      c.fillStyle=color
      c.fillText(s,px,py,maxWidth)
    }
    switch(key){
      case 'header':{
        bg(sea)
        for(const i of [-1,1]){
          c.fillStyle=paper;c.fillRect(5,h*.5+i*56,2038,7)
          c.fillStyle=red;c.fillRect(5,h*.5+i*42,2038,23)
        }
        c.fillStyle=sea;c.fillRect(108,23,1790,h-46)
        marlin(c,430,210,1.092)
        c.font='400 325px Yellowtail, cursive'
        c.save()
        c.translate(1033,145);c.rotate(-.07)
        c.fillStyle=dark;c.fillText('Marlin',6,12,750)
        c.fillStyle=paper;c.fillText('Marlin',0,0,750)
        c.restore()
        c.fillStyle=red;c.fillRect(789,315,580,9)
        title('M O T O R   W O R K S',1079,354,54,620)
        for(let k=0;k<7;k++)for(let j=0;j<4;j++){
          c.fillStyle=(j+k)%2?dark:paper
          c.fillRect(1509+k*42-j*7,83+j*42,42,42)
        }
        title('TAMARIND  RD',1632,301,61,469)
        break
      }
      case 'paint':case 'service':case 'bay':case 'tune':case 'way':case 'reverse':
        bg(key==='bay'?red:dark)
        title(({paint:'PAINT  &  BODY',service:'AUTO SERVICE',bay:'BAY   01',tune:'PERFORMANCE',way:'DRIVE  IN   →',reverse:'←   DRIVE  IN'})[key],w*.5,h*.489,h<140?80:115,w*.84)
        break
      case 'crest':
        bg(sea);marlin(c,240,192,.71)
        c.fillStyle=paper
        c.font='400 128px Yellowtail, cursive'
        c.fillText('Marlin',214,335,351)
        break
      case 'hours':
        bg(dark)
        title('OPEN',160,114,114,251,red)
        title('24',161,253,209,233)
        title('HOURS',160,370,61,274)
        break
      case 'race':case 'blue':
        bg(key==='race'?red:sea)
        title(key==='race'?'SUNPORT':'VELOCE',w/2,68,73,w-47)
        title(key==='race'?'GRAND PRIX':'CHAMPIONS',w/2,127,50,w-47,dark)
        c.save()
        c.translate(0,131);c.rotate(-.16)
        for(let i=0;i<6;i++){
          c.fillStyle=i%2?dark:paper
          c.fillRect(0,127+i*13,w+10,13)
        }
        c.restore()
        c.fillStyle=dark
        c.fill(new Path2D('M 26 293 L42 250 L91 249 L172 179 L226 179 L255 237 L309 244 L309 283 Z'))
        for(const x of [94,246]){
          c.fillStyle=paper
          c.beginPath();c.arc(x,285,29,0,Math.PI*2);c.fill()
          c.fillStyle=dark
          c.beginPath();c.arc(x,285,17,0,Math.PI*2);c.fill()
        }
        title(key==='race'?'1987':'1991',w/2,370,90,w-47)
    }
    c.fillStyle='#0817222d'
    for(let k=0;k<w*h/749;k++)c.fillRect(rng.range(0,w),rng.range(0,h),rng.range(.4,7),rng.range(.4,2.5))
    c.restore()
  }
}

export class WorkshopArt extends Batch {
  constructor(){
    super(new T.MeshBasicMaterial({map:canvasTexture(2048,1024,artwork),vertexColors:true}))
  }
  label(key:Label,x:number,y:number,z:number,yaw:number,w:number,h:number,color:Tint=0xffffff){
    const [u,v,a,b]=tiles[key]
    this.frame(x,y,z,yaw)
    this.panel(0,0,0,w,h,color,(u+2)/2048,1-(v+b-2)/1024,(u+a-2)/2048,1-(v+2)/1024)
    this.frame()
  }
}
