import * as T from 'three'
import {cos,distSq,mix,PI,Random,sin,sq,TAU} from '../core/math'
import {airfields,apron,padRadius,padSurface} from '../world/airfields'
import type {LandingPad} from '../world/airfields'
import {sandMeshHeight} from '../world/sand'
import type {Game} from '../sim/game'
import type {Materials} from './materials'
import {Batch,canvasTexture} from './mesh'
import type {QualityControl} from './quality'

function apronPaint(){
  return canvasTexture(1024,1024,c=>{
    const random=new Random(50821)
    c.fillStyle='#465756';c.fillRect(0,0,1024,1024)
    for(let i=0;i<900;i++){
      const x=random.range(0,1024),y=random.range(0,1024)
      const d=random.range(9,101)
      const gradient=c.createRadialGradient(x,y,0,x,y,d)
      gradient.addColorStop(0,i%3?'#19202113':'#c3ccc818')
      gradient.addColorStop(1,'#19202100')
      c.fillStyle=gradient;c.fillRect(x-d,y-d,d*2,d*2)
    }
    function ring(r:number,w:number,ink:string){
      c.lineWidth=w;c.strokeStyle=ink
      c.beginPath();c.arc(512,512,r,0,TAU);c.stroke()
    }
    ring(486,52,'#28373b')
    ring(448,10,'#f2efdb')
    ring(351,6,'#d0ccb5')
    ring(289,22,'#ffb643')
    for(let i=0;i<36;i++){
      c.save()
      c.translate(512,512);c.rotate(TAU*i/36)
      c.fillStyle=i%3?'#e8e9d9':'#ffb555'
      c.fillRect(-5,-448,10,i%3?23:58)
      c.fillStyle='#121c1e';c.fillRect(-7,-493,14,12)
      c.restore()
    }
    c.fillStyle='#f1f1e1'
    c.fillRect(366,326,68,372);c.fillRect(590,326,68,372)
    c.fillRect(382,478,270,68)
    c.beginPath();c.moveTo(512,114);c.lineTo(468,187);c.lineTo(512,165);c.lineTo(556,187);c.closePath();c.fill()
    c.font='italic 700 29px "Barlow Condensed"'
    c.textAlign='center'
    c.fillText('SUNPORT   AIR',512,765)
    c.fillStyle='#ec9d3c'
    for(const x of [146,878]){
      c.fillRect(x-25,504,50,16)
      c.fillRect(x-8,487,16,50)
    }
    for(let n=0;n<7;n++){
      const a=n*154+50
      c.fillStyle='#17252a91'
      c.fillRect(a,0,2,1024);c.fillRect(0,a,1024,2)
      c.fillStyle='#b6c4c345'
      c.fillRect(a+2,0,1,1024);c.fillRect(0,a+2,1024,1)
    }
    for(let n=0;n<34000;n++){
      c.fillStyle=n%5?'#101b1c38':'#eeece238'
      c.fillRect(random.range(0,1024),random.range(0,1024),random.range(1,3.7),random.range(1,3.3))
    }
  })
}

function slope(s:LandingPad,b:Batch){
  const count=64
  for(let k=0;k<=4;k++)for(let j=0;j<=count;j++){
    const a=TAU*j/count,r=mix(padRadius,apron,k*.25)
    const x=cos(a)*r,z=sin(a)*r,point={x:s.x+x,z:s.z+z}
    const ground=s.number===1?sandMeshHeight(point.x):.155
    const y=padSurface(s,point,ground)-s.y+.006
    const i=b.vertex(x,y,z,0,1,0,k<3?0x727878:0x7d847f)
    if(j&&k)b.idx.push(i-count-2,i-count-1,i,i-count-2,i,i-1)
  }
}

function build(s:LandingPad,m:Materials,shared:T.Material,lights:T.Material){
  const root=new T.Group()
  root.name=s.name+' · Sunport Air'
  root.position.set(s.x,s.y,s.z)
  const ground=new T.Mesh(new T.CircleGeometry(padRadius+.021,64),shared)
  ground.rotation.set(-PI/2,-s.h,0,'YXZ')
  ground.position.y=.013
  ground.receiveShadow=true
  root.add(ground)
  const b=new Batch(m.detail)
  slope(s,b)
  const lamps=new Batch(lights)
  for(let i=0;i<20;i++){
    const a=i*TAU/20,x=cos(a)*7.19,z=sin(a)*7.19
    b.tube([x,.01,z],[x,.079,z],.159,0x273338,8,.121)
    lamps.tube([x,.078,z],[x,.149,z],.092,i%5?0x50ffcf:0xffc741,8,.087)
  }
  b.finish(root,{cast:false})
  lamps.finish(root,{name:'Pad lights',cast:false,receive:false})
  const badge=canvasTexture(384,64,c=>{
    c.fillStyle='#11373b';c.fillRect(0,0,384,64)
    c.fillStyle='#ffb646';c.fillRect(0,0,99,64)
    c.fillStyle='#172d32';c.textAlign='center'
    c.font='700 57px "Barlow Condensed"';c.fillText('0'+s.number,50,52)
    c.fillStyle='#ffffff';c.fillText(s.code,240,52)
  })
  const number=new T.Mesh(new T.PlaneGeometry(3.128,.522),new T.MeshLambertMaterial({map:badge}))
  number.position.set(-sin(s.h)*5.195,.028,cos(s.h)*5.195)
  number.rotation.copy(ground.rotation);root.add(number)
  return {root,s}
}

export class PadView {
  root=new T.Group()
  private spots
  private lights=new T.MeshBasicMaterial({vertexColors:true})
  constructor(m:Materials){
    const material=new T.MeshLambertMaterial({map:apronPaint()})
    this.spots=airfields.map(p=>build(p,m,material,this.lights))
    for(const p of this.spots)this.root.add(p.root)
  }
  update(g:Game,q:QualityControl,night:number,exterior:boolean){
    this.root.visible=exterior
    if(!exterior)return
    const radius=g.flight.active?476:q.cheap?120:209
    for(const {s,root} of this.spots)root.visible=distSq(g.p,s)<sq(radius)&&q.visible(s,s.y,10,17)
    this.lights.color.setScalar(mix(.91,3.26,night))
  }
}
