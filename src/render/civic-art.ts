import * as T from 'three'
import {cos,PI,Random,sin,TAU} from '../core/math'
import {canvasTexture} from './mesh'
import type {Materials} from './materials'

// One atlas for the entire public works set. The unlettered metal surfaces
// use the plain white area in its lower right corner.
export function civicMaterial(m:Materials){
  const map=canvasTexture(512,512,c=>{
    const r=new Random(735008)
    const ink='#102a33',sea='#145752',brass='#efa74b',paper='#fff6d9'
    function rect(x:number,y:number,w:number,h:number,colour:string){
      c.fillStyle=colour;c.fillRect(x,y,w,h)
    }
    function disc(x:number,y:number,radius:number,colour:string){
      c.fillStyle=colour;c.beginPath();c.arc(x,y,radius,0,TAU);c.fill()
    }
    function text(str:string,x:number,y:number,px:number,width:number,colour:string){
      c.fillStyle=colour;c.font='700 '+px+'px "Barlow Condensed"'
      c.fillText(str,x,y,width)
    }
    c.textAlign='center';c.textBaseline='middle'
    rect(0,0,512,512,'white')

    // Grain follows the length of each board. A knot bends several grain
    // lines together. Bolt heads share the exact centres of the iron stays.
    for(let j=0;j<4;j++){
      const y=j*36,knot=r.range(110,399),centre=y+r.range(10,24)
      c.save();c.beginPath();c.rect(0,y,512,36);c.clip()
      rect(0,y,512,36,['#bf8151','#ac6537','#cf8c58','#af7347'][j])
      for(let i=0;i<192;i++){
        const v=y+r.range(0,36),f=r.range(.009,.033),p=r.next()*TAU
        const start=r.range(-160,500),end=start+r.range(44,610)
        c.strokeStyle=r.chance(.56)?'rgba(42,12,3,.19)':'rgba(255,238,173,.21)'
        c.lineWidth=r.range(.32,1.34);c.beginPath()
        for(let x=start;x<end;x+=5){
          const d=v-centre
          const curve=.74*d*Math.exp(-(((x-knot)/34)**2+(d/11)**2))
          c.lineTo(x,v+curve+sin(x*f+p)*.86)
        }
        c.stroke()
      }
      c.fillStyle='#613118'
      c.beginPath();c.ellipse(knot,centre,7,1.7,.05,0,TAU);c.fill()
      for(const x of [68,444]){
        disc(x,y+18,5,'rgba(58,26,7,.65)')
        disc(x,y+18,3.7,'#555754')
        disc(x,y+17,3,'#c5bfa4')
        rect(x-2,y+17,4,1.3,'#52422a')
      }
      rect(0,y,512,4,'rgba(249,208,153,.64)')
      rect(0,y+32,512,4,'rgba(55,23,12,.52)')
      c.restore()
    }

    // Sunport sanitation seal, low sun over the water.
    rect(0,148,176,176,sea)
    disc(88,236,79,paper);disc(88,236,75,sea)
    disc(88,216,37,brass)
    rect(24,218,128,44,sea)
    for(let j=0;j<4;j++){
      c.beginPath();c.lineWidth=4.5;c.strokeStyle=j===0?paper:'#8edac6'
      for(let x=28+j*6;x<=148-j*6;x++)c.lineTo(x,221+j*9+3*sin(x*.121))
      c.stroke()
    }
    text('SUNPORT',88,271,30,110,paper)
    text('PUBLIC WORKS',88,293,11,77,paper)

    // The semicircular meter reads remaining minutes.
    rect(181,148,166,174,ink)
    disc(264,235,78,'#536667');disc(264,235,73,paper)
    for(let i=0;i<=30;i++){
      const a=PI*(1.13-i/30*1.26),x=cos(a),y=sin(a)
      const k=i%5===0?53:60
      c.beginPath();c.moveTo(264+67*x,235-67*y);c.lineTo(264+k*x,235-k*y)
      c.strokeStyle=i<5?'#ce4420':ink;c.lineWidth=i%5===0?3.5:1.6;c.stroke()
      if(i%5===0)text(String(i*2),264+43*x,235-43*y,14,16,ink)
    }
    c.strokeStyle='#bd3114';c.lineWidth=4
    c.beginPath();c.moveTo(264,235);c.lineTo(300,191);c.stroke()
    disc(264,235,7,ink)
    text('MINUTES',264,254,14,78,ink)
    text('SUNPORT',264,279,19,72,sea)
    rect(352,148,160,174,sea)
    text('P',432,196,83,90,paper)
    rect(358,235,148,40,paper)
    text('1 HR LIMIT',432,254,35,138,ink)
    text('8 AM – 6 PM',432,295,23,133,paper)

    // Masthead, coastal skyline, narrow columns and copy on the news box.
    rect(0,330,176,182,'#efe5c9')
    rect(7,336,162,34,'#9c331f')
    text('SUNPORT POST',88,352,27,145,paper)
    text('REGATTA RETURNS',88,387,23,161,ink)
    rect(7,403,109,58,'#65aaa8')
    disc(89,418,10,'#ffdda5');rect(7,444,109,17,'#346476')
    for(const [x,h] of [[21,21],[46,35],[75,14]]){
      c.fillStyle=paper;c.beginPath()
      c.moveTo(x,443);c.lineTo(x+h*.57,442-h);c.lineTo(x+h*.57,443);c.fill()
      rect(x,446,h*.79,4,ink)
    }
    for(let j=0;j<3;j++)for(let y=j===2?404:469;y<504;y+=5)rect(8+j*55,y,r.range(19,49),2.6,'#705f50')
    rect(183,330,329,73,'#926132')
    rect(188,335,319,63,'#edc680')
    text('SUNPORT  •  PARKS',347,365,43,265,'#493221')
    for(const x of [199,496])disc(x,366,4,'#3c3223')
    rect(183,409,152,96,'#a8391c')
    text('S F D',259,434,30,115,paper)
    text('150',259,475,51,110,paper)
    rect(340,409,105,96,ink)
    text('25¢',392,440,46,85,paper)
    text('15 MIN',392,481,25,85,brass)
  })
  const mat=new T.MeshPhongMaterial({map,vertexColors:true,specular:0x373939,shininess:29})
  m.fireLights.receive(mat)
  return mat
}
