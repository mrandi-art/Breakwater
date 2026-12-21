import * as T from 'three'
import {clamp,cos,max,PI,sin} from '../core/math'
import type {CarKind,Vehicle} from '../sim/vehicle'
import {clusterPosition} from './vehicle-shape'

type Pen=CanvasRenderingContext2D
type Reading=ReturnType<typeof instruments>
const width=512,height=176

// Speed and neutral agree with the existing HUD, including sideways travel.
// 50 rpm graduations avoid invalidating the texture for sub-pixel movement.
export function instruments(car:Vehicle,mph:number,night:number,rain:number){
  return {
    kind:car.kind,mph,gear:mph<1?'N':car.speed<0?'R':String(car.gear),
    rpm:Math.round(car.rpm/50)*50,brake:car.brake,damage:car.health<55,
    lamps:max(night,rain*.53)>.001
  }
}

function colours(kind:CarKind){
  switch(kind){
    case 'compact':return ['#89cbff','#f2faff','#142b47']
    case 'lander':return ['#ffc76a','#fff5c7','#4c3924']
    case 'hardtop':return ['#ff6354','#fff2df','#381c26']
    case 'crossover':return ['#61effc','#f1fbff','#123645']
    case 'muscle':return ['#ffbf63','#fff0cd','#231918']
    case 'cabrio':return ['#ffdc9d','#fff8dc','#241a17']
    case 'limo':return ['#e9bd76','#fff9dc','#172936']
    case 'coupe':return ['#ff613d','#fff7e0','#21171c']
    case 'hatch':return ['#5ffff1','#edfffa','#043437']
    case 'trail':return ['#ffc64c','#fffbdd','#1a2323']
    case 'patrol':return ['#6cbcff','#f0fbff','#0a1c34']
    case 'truck':return ['#ffb35c','#fff8dd','#251d1c']
    default:return ['#77e3df','#f3ffff','#10232d']
  }
}
function line(c:Pen,x:number,y:number,u:number,v:number,w:number,ink:string){
  c.strokeStyle=ink;c.lineWidth=w
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function ring(c:Pen,x:number,y:number,r:number,w:number,ink:string){
  c.beginPath();c.arc(x,y,r,0,2*PI);c.lineWidth=w;c.strokeStyle=ink;c.stroke()
}
function label(c:Pen,value:string,x:number,y:number,size:number,ink:string,span:number,classic=false){
  c.fillStyle=ink
  c.font=classic?`bold ${size}px Georgia,serif`:`italic 900 ${size}px "Barlow Condensed",sans-serif`
  c.fillText(value,x,y,span)
}
function lamps(c:Pen,r:Reading,x:number,y:number){
  // Headlamps, active brake and the existing loss-of-power threshold.
  const green=r.lamps?'#61ffb3':'#384c49',red=r.brake?'#ff5142':'#483637',gold=r.damage?'#ffbe48':'#474137'
  c.beginPath()
  c.arc(x-47,y,12,-PI*.5,PI*.5);c.closePath()
  c.strokeStyle=green;c.lineWidth=4;c.stroke()
  for(const dy of [-7,0,7])line(c,x-53,y+dy,x-67,y+dy+5,4,green)
  ring(c,x,y,14,4,red)
  line(c,x,y-9,x,y+2,4,red)
  line(c,x,y+5,x,y+9,5,red)
  line(c,x+37,y+12,x+55,y-6,7,gold)
  c.beginPath();c.arc(x+55,y-6,9,-.21,PI*1.53);c.lineWidth=5;c.strokeStyle=gold;c.stroke()
}
function gear(c:Pen,r:Reading,x:number,y:number,ink:string,classic=false){
  const tint=r.gear==='N'?'#6affc7':r.gear==='R'?'#ff8354':ink
  c.beginPath();c.roundRect(x-31,y-29,62,58,classic?5:17)
  c.fillStyle='#0a1014';c.fill();c.strokeStyle=ink;c.lineWidth=3;c.stroke()
  label(c,r.gear,x,y+2,47,tint,48,classic)
}

// Twin fluted bezels on the older cars. The needle runs on the outer
// scale, above the digital inset, so it cannot cross the speed digits.
function analog(c:Pen,r:Reading,accent:string,white:string){
  const luxury=r.kind==='limo',sport=r.kind==='muscle'
  for(const tach of [false,true]){
    const x=tach?402:110,y=88
    const fraction=clamp(tach?r.rpm/7000:r.mph/160)
    const marks=tach?28:32
    const start=-2.18,arc=4.36
    const radial=(a:number,a0:number,a1:number,w:number,colour:string)=>{
      const dx=sin(a),dy=-cos(a)
      line(c,x+dx*a0,y+dy*a0,x+dx*a1,y+dy*a1,w,colour)
    }
    ring(c,x,y,81,sport?5:3,accent)
    ring(c,x,y,76,2,luxury?white:'#614231')
    if(luxury)for(let j=0;j<60;j++)radial(j*PI/30,73,76,1.6,accent)
    for(let i=0;i<=marks;i++){
      const a=start+i*arc/marks
      const high=tach&&i>=24
      radial(a,i%4===0?55:63,71,i%4===0?4:2.3,high?'#ff6244':accent)
    }
    const a=start+fraction*arc
    radial(a,tach?0:48,73,6,'#ff5938')
    if(tach){
      ring(c,x,y,6,7,white)
      for(let i=0;i<=6;i+=2){
        const theta=start+i*arc/7
        label(c,''+i,x+43*sin(theta),y-43*cos(theta),22,white,30,luxury)
      }
      label(c,'RPM × 1000',x,y+37,15,accent,86)
    }else{
      label(c,''+r.mph,x,y-11,64,white,91,luxury)
      label(c,'MPH',x,y+27,20,accent,70)
    }
  }
  gear(c,r,256,48,accent,luxury)
  c.save();c.translate(256,109);c.scale(.85,.85);lamps(c,r,0,0);c.restore()
  if(luxury)for(const d of [-1,1])line(c,256+d*9,143,256+d*46,143,2,accent)
  else label(c,'440',256,145,24,accent,78)
}

// The Solstice has a low screen and a steep wheel. Put the speed and
// selected gear in the gap between the driver's hands, above the rim.
function solstice(c:Pen,r:Reading,accent:string,white:string){
  const lit=Math.round(32*clamp(r.rpm/7000))
  for(let i=0;i<32;i++){
    const x=53+i*13.1,y=16+12*((i-15.5)/15.5)**2
    line(c,x,y-7,x,y+6,9,i<lit?i>27?'#ff5733':accent:i>27?'#6c3021':'#5b4b3b')
  }
  line(c,51,47,127,47,2,accent)
  line(c,382,47,461,47,2,accent)
  c.save();c.translate(93,75);c.scale(.84,.84);lamps(c,r,0,0);c.restore()
  label(c,'S8',90,118,30,accent,69,true)
  label(c,String(r.mph),215,65,75,white,114)
  label(c,'MPH',282,66,22,accent,46)
  gear(c,r,349,64,accent)
  label(c,'RPM',422,65,18,accent,51)
  label(c,String(r.rpm),422,99,34,white,81)
}

function digital(c:Pen,r:Reading,accent:string,white:string){
  const compact=r.kind==='hatch',race=r.kind==='coupe',utility=r.kind==='trail'||r.kind==='truck'
  const n=28,lit=Math.round(n*clamp(r.rpm/7000))
  for(let i=0;i<n;i++){
    const x=60+i*14.5
    const y=compact?19+15*((i-13.5)/13.5)**2:race?31-i*.6:21
    const colour=i<lit?i>=24?'#ff5949':accent:i>=24?'#672b27':'#46515a'
    line(c,x,y+5,x+(race?7:0),y-(race?i*.48:8),10,colour)
  }
  const x=compact?192:182
  label(c,String(r.mph),x,77,86,white,121)
  label(c,'MPH',x+91,87,23,accent,51)
  gear(c,r,79,76,accent,utility)
  if(compact)ring(c,79,76,42,4,accent)
  lamps(c,r,382,61)
  label(c,'RPM',335,112,22,accent,46)
  label(c,String(r.rpm),407,106,43,white,92)
  if(race)for(let i=0;i<5;i++)line(c,121+i*26,145,131+i*26,126,12,accent)
  else{
    line(c,56,133,451,133,2,accent)
    label(c,compact?'MIMO  3':utility?r.kind==='truck'?'FOREMAN':'KEYLINE':r.kind==='patrol'?'INTERCEPTOR':r.kind==='suv'?'MESA':'REGENT',254,151,20,accent,154)
  }
}

// A single blue ring around the speed readout doubles as a tachometer.
// The green section marks low revs on the city engine.
function senda(c:Pen,r:Reading,accent:string,white:string){
  for(let i=0;i<35;i++){
    const a=-2.31+i*4.62/34,x=sin(a),y=-cos(a)
    const from=i%5===0?66:72
    const active=r.rpm>i*200
    const tone=i>=30?'#ff7761':i<13?'#75edce':accent
    line(c,167+x*from,89+y*from,167+x*85,89+y*85,5,active?tone:'#3a516b')
  }
  label(c,String(r.mph),167,80,72,white,113)
  label(c,'MPH',167,124,24,accent,49)
  line(c,268,31,268,145,2,'#406893')
  label(c,'SENDA',359,30,23,accent,91)
  gear(c,r,320,85,accent)
  label(c,String(r.rpm),404,78,38,white,84)
  label(c,'RPM',404,110,20,accent,47)
  c.save();c.translate(365,144);c.scale(.79,.79);lamps(c,r,0,0);c.restore()
}

// The K4's amber panel is divided into a stepped tachometer, a large
// recessed speed display and a separate transmission window.
function torren(c:Pen,r:Reading,accent:string,white:string){
  c.fillStyle='#231d13';c.fillRect(51,18,410,141)
  c.strokeStyle='#83623a';c.lineWidth=3
  c.strokeRect(50,17,412,143)
  c.strokeRect(159,17,187,143)
  const lit=Math.round(r.rpm/500)
  for(let j=0;j<14;j++){
    const y=139-j*8
    line(c,68,y,101+j*2.7,y,5,j<lit?(j>=12?'#ff5432':accent):'#685035')
  }
  label(c,'RPM',103,39,22,accent,67)
  label(c,String(r.mph),252,75,92,white,152)
  label(c,'MPH',253,134,28,accent,77)
  label(c,'K4',404,41,29,white,56)
  gear(c,r,404,87,accent)
  c.save();c.translate(404,138);c.scale(.67,.67);lamps(c,r,0,0);c.restore()
}

// The 6S reads speed between two truncated red dials. Both needles
// follow a 230-degree sweep outside the digital readout.
function bravura(c:Pen,r:Reading,accent:string,white:string){
  for(const tach of [false,true]){
    const x=tach?406:106,y=89
    const value=tach?r.rpm/7000:r.mph/160
    const mark=(a:number,r1:number,r2:number,w:number,ink:string)=>{
      line(c,x+r1*sin(a),y-r1*cos(a),x+r2*sin(a),y-r2*cos(a),w,ink)
    }
    const arc=(radius:number,w:number,ink:string,cut:number)=>{
      c.beginPath();c.arc(x,y,radius,-PI/2-2.02,-PI/2-2.02+4.04*cut)
      c.strokeStyle=ink;c.lineWidth=w;c.stroke()
    }
    arc(75,10,'#572432',1);arc(75,8,accent,clamp(value))
    const ticks=tach?28:32
    for(let i=0;i<=ticks;i++)mark(-2.02+i/ticks*4.04,i%4===0?51:59,67,3,tach&&i>23?accent:white)
    mark(-2.02+clamp(value)*4.04,21,71,4,accent)
    ring(c,x,y,14,4,white)
    label(c,tach?'RPM':'MPH',x,y+35,23,white,55)
    label(c,tach?String(r.rpm):'6S',x,y+60,31,accent,74)
  }
  label(c,String(r.mph),256,49,78,white,127)
  gear(c,r,256,111,accent)
  c.save();c.translate(256,155);c.scale(.72,.72);lamps(c,r,0,0);c.restore()
}

// The VX has mirrored light bars that climb from the outside in.
function lumera(c:Pen,r:Reading,accent:string,white:string){
  const lit=Math.round(15*clamp(r.rpm/7000))
  for(const side of [-1,1]){
    for(let j=0;j<15;j++){
      const x=256+side*(191-8.75*j),y=33+j*.39
      const ink=j<lit?(j>12?'#ff7153':accent):'#3c545e'
      line(c,x,y,x-side*6,y-9-j*.9,5,ink)
    }
  }
  label(c,String(r.mph),219,79,86,white,132)
  label(c,'MPH',315,91,24,accent,52)
  gear(c,r,100,83,accent)
  c.save();c.translate(407,65);c.scale(.69,.69);lamps(c,r,0,0);c.restore()
  label(c,String(r.rpm),404,105,39,white,94)
  label(c,'RPM',407,135,18,accent,44)
  line(c,65,144,165,144,2,accent)
  line(c,295,144,347,144,2,accent)
  label(c,'LUMERA   VX',231,145,21,accent,110)
}

export function drawInstruments(c:Pen,r:Reading){
  const [accent,white,base]=colours(r.kind)
  const fill=c.createLinearGradient(0,0,0,height)
  fill.addColorStop(0,base);fill.addColorStop(.73,'#060b11')
  c.fillStyle=fill;c.fillRect(0,0,width,height)
  c.textBaseline='middle';c.textAlign='center'
  if(r.kind==='compact')senda(c,r,accent,white)
  else if(r.kind==='lander')torren(c,r,accent,white)
  else if(r.kind==='hardtop')bravura(c,r,accent,white)
  else if(r.kind==='crossover')lumera(c,r,accent,white)
  else if(r.kind==='cabrio')solstice(c,r,accent,white)
  else if(r.kind==='muscle'||r.kind==='limo')analog(c,r,accent,white)
  else digital(c,r,accent,white)
}

// Clip the corners to the moulding, including in side glances. A single
// reusable screen sits inside the sprung cabin, ahead of the steering column.
function screen(){
  const shape=new T.Shape()
  const w=.237,h=.081,k=.043
  shape.moveTo(-w+k,-h)
  for(const [x,y] of [[w-k,-h],[w,-h+k],[w,h-k],[w-k,h],[-w+k,h],[-w,h-k],[-w,-h+k]])shape.lineTo(x,y)
  shape.closePath()
  const g=new T.ShapeGeometry(shape)
  const uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/(w*2)+.5,uv.getY(i)/(h*2)+.5)
  return g
}

export class DriverDash {
  private ctx:Pen
  private texture:T.CanvasTexture
  private previous=''
  private model?:CarKind
  private matrix=new T.Matrix4()
  private visible=new T.Frustum()
  private bounds=new T.Sphere()
  readonly face:T.Mesh<T.ShapeGeometry,T.MeshBasicMaterial>
  constructor(){
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    this.ctx=canvas.getContext('2d')!
    this.texture=new T.CanvasTexture(canvas)
    this.texture.colorSpace=T.SRGBColorSpace
    this.texture.minFilter=T.LinearMipmapLinearFilter
    this.face=new T.Mesh(screen(),new T.MeshBasicMaterial({map:this.texture}))
    this.face.name='Live instrument cluster'
  }
  update(c:Vehicle,frame:T.Group,view:T.PerspectiveCamera,mph:number,night:number,rain:number){
    const face=this.face
    if(frame!==face.parent)frame.add(face)
    if(c.kind!==this.model){
      this.model=c.kind
      const p=clusterPosition(c.kind)
      face.position.set(p.x,p.y-.41,p.z+.01)
    }
    face.updateWorldMatrix(true,false)
    this.visible.setFromProjectionMatrix(this.matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
    this.bounds.center.setFromMatrixPosition(face.matrixWorld)
    this.bounds.radius=.251
    face.visible=this.visible.intersectsSphere(this.bounds)
    if(!face.visible)return
    face.material.color.setScalar(1-.43*night)
    const r=instruments(c,mph,night,rain)
    const key=[r.kind,r.mph,r.gear,r.rpm,+r.brake,+r.damage,+r.lamps].join('/')
    if(this.previous===key)return
    this.previous=key
    drawInstruments(this.ctx,r)
    this.texture.needsUpdate=true
  }
  hide(){this.face.visible=false}
}
