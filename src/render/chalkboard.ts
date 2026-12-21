import * as T from 'three'
import { Random, TAU } from '../core/math'
import { Batch, canvasTexture } from './mesh'

/** Front and back share one atlas and one instanced draw with the woodwork. */
export function chalkMaterial(){
  const map=canvasTexture(512,384,c=>{
    const mint='#89dfc9',chalk='#fff5cf',gold='#ffd165'
    const r=new Random(314159)
    c.fillStyle='#192d2b'
    c.fillRect(0,0,512,384)
    function word(text:string,y:number,px:number,color:string,script=false){
      c.fillStyle=color
      c.font=script?'400 '+px+'px Yellowtail':'700 '+px+'px "Barlow Condensed"'
      c.fillText(text,128,y,205)
    }
    for(let i=0;i<2;i++){
      c.save();c.translate(256*i,0)
      c.textAlign='center';c.textBaseline='middle'
      c.strokeStyle=mint;c.lineWidth=3;c.strokeRect(16,16,224,352)
      c.fillStyle=chalk
      for(const y of [120,274])c.fillRect(33,y,190,3)
      if(i===0){
        word('HOUSE SPECIAL',47,29,mint)
        word('Cold brew',84,52,chalk,true)
        c.strokeStyle=chalk;c.lineWidth=6
        c.beginPath();c.moveTo(90,159);c.lineTo(103,247)
        c.lineTo(154,247);c.lineTo(166,159);c.closePath();c.stroke()
        c.fillStyle='#bf8653'
        c.beginPath();c.moveTo(100,182);c.lineTo(109,241)
        c.lineTo(149,241);c.lineTo(157,182);c.fill()
        c.strokeStyle=gold
        c.beginPath();c.moveTo(136,204);c.lineTo(149,142);c.lineTo(178,135);c.stroke()
        c.strokeStyle=chalk;c.lineWidth=3
        for(const x of [110,127,145])c.strokeRect(x-4,r.int(178,192),11,11)
        word('ICED  •  $4',319,44,gold)
      }else{
        word('Gelato',75,71,chalk,true)
        c.fillStyle=gold
        c.beginPath();c.moveTo(93,179);c.lineTo(163,179);c.lineTo(128,259);c.fill()
        c.strokeStyle='#936044';c.lineWidth=3
        for(let j=0;j<4;j++){
          c.beginPath();c.moveTo(101+j*6,197+j*13);c.lineTo(153-j*6,202+j*13);c.stroke()
        }
        for(const [j,color] of ['#fc9e98',mint,chalk].entries()){
          c.fillStyle=color
          c.beginPath();c.arc([105,149,126][j],[180,180,152][j],23,0,TAU);c.fill()
        }
        word('TWO SCOOPS',317,41,chalk)
      }
      c.restore()
    }
    for(let i=0;i<24000;i++){
      c.fillStyle=r.chance(.5)?'#fcfff423':'#0d1c1b50'
      c.fillRect(r.next()*512,r.next()*384,1.3,1)
    }
    c.fillStyle='white';c.fillRect(0,0,12,12)
  })
  return new T.MeshLambertMaterial({vertexColors:true,map})
}

export function chalkboard(b:Batch){
  const edge=0xb0794d
  for(const s of [-1,1]){
    for(const x of [-.307,.307])b.tube([x,.006,s*.319],[x,1.16,0],.034,edge,5)
    b.box(0,.189,s*.276,.668,.066,.066,edge)
    b.box(0,1.09,s*.022,.668,.066,.064,edge)
  }
  b.box(0,1.136,0,.72,.057,.074,0xe6b67b)
  // Pin unpainted parts to a white texel.
  for(let i=0;i<b.uv.length;i+=2){b.uv[i]=.011;b.uv[i+1]=.984}
  for(const s of [-1,1]){
    const ax=.275*s,bx=.019*s,u=s===1?.018:.518
    b.quad([-.304*s,.194,ax],[.304*s,.194,ax],[.304*s,1.097,bx],[-.304*s,1.097,bx],
      0xffffff,u,.024,u+.464,.969)
  }
}
