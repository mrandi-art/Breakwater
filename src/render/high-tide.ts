import * as T from 'three'
import {PI,TAU,abs,cos,distSq,sin,sq} from '../core/math'
import {shoreSign,tideGates,courseLength} from '../world/high-tide'
import type {TideGate} from '../world/high-tide'
import {waterHeight,type SeaView} from '../world/tides'
import type {Game} from '../sim/game'
import {Batch,canvasTexture} from './mesh'
import type {Materials} from './materials'
import type {QualityControl} from './quality'

const navy=0x112f40,coral=0xee5036,sun=0xffb331,white=0xfff4df,metal=0x6a7479

function lettering(){
  const map=canvasTexture(1024,1024,c=>{
    const paper='#fff5dc',fire='#ec4e31',deep='#0e2e40',yellow='#ffb233'
    c.fillStyle=deep;c.fillRect(0,0,1024,1024)
    c.fillStyle=yellow
    c.beginPath();c.arc(513,235,197,0,TAU);c.fill()
    c.strokeStyle=deep;c.lineWidth=10
    for(let i=0;i<6;i++){
      c.beginPath();c.moveTo(288,204+i*34);c.lineTo(764,204+i*34);c.stroke()
    }
    c.save()
    c.translate(509,428);c.rotate(-.122)
    c.fillStyle=fire;c.fillRect(-600,-186,1200,352)
    c.textAlign='center';c.textBaseline='middle'
    c.font='italic 900 185px Arial, sans-serif'
    for(const [i,word] of ['HIGH','TIDE'].entries()){
      const y=i*155-69
      c.fillStyle=deep;c.fillText(word,9,y+12)
      c.fillStyle=paper;c.fillText(word,0,y)
    }
    c.restore()
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=paper
    c.font='bold 52px Arial, sans-serif'
    c.fillText('PEARL BEACH    /    '+Math.round(courseLength)+' M',512,702)
    c.fillStyle=fire;c.fillRect(0,795,1024,229)
    c.fillStyle=paper;c.font='italic 900 158px Arial, sans-serif'
    c.fillText('FINISH',512,922)
    for(const x of [12,781])for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%2?paper:deep
      c.fillRect(x+i*57,796+j*57,57,57)
    }
  })
  return new T.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.13})
}

function startFlag(m:Materials,art:T.Material){
  const root=new T.Group(),b=new Batch(m.solid)
  root.position.set(shoreSign.x,.155,shoreSign.z)
  root.rotation.y=PI*.5
  b.tube([0,0,0],[0,.106,0],.271,navy,12)
  b.tube([0,.08,0],[0,3.26,0],.053,metal,9)
  for(let i=0;i<3;i++)b.tube([0,.38+i*.153,0],[0,.469+i*.153,0],.056,coral,9)
  b.box(0,2.304,0,1.205,1.282,.102,navy)
  b.box(0,1.756,0,1.207,.107,.104,sun)
  b.tube([-.069,3.136,0],[.692,3.136,0],.027,navy,6)
  b.sphere(0,3.334,0,.071,.071,.071,sun,8)
  b.finish(root)
  const sign=new Batch(art)
  for(const a of [0,PI]){
    sign.frame(0,0,0,a).panel(0,2.369,.056,1.174,1.08,white,.002,.246,.998,.998)
  }
  sign.finish(root,{cast:false})
  return root
}

function finishArch(g:Game,m:Materials,gate:TideGate,art:T.Material){
  const root=new T.Group(),b=new Batch(m.solid),sign=new Batch(art)
  root.position.set(gate.x,g.city.ground(gate),gate.z)
  root.rotation.y=-gate.h
  for(const s of [-1,1]){
    const x=s*gate.width*.5
    b.box(x,.111,0,1,.226,.83,navy)
    b.tube([x,0,0],[x,3.63,0],.172,navy,12)
    for(let j=0;j<4;j++)b.tube([x,.41+j*.389,0],[x,.683+j*.389,0],.174,j===2?white:coral,12)
    b.tube([x,2.24,0],[x-.88*s,3.02,0],.051,navy,7)
    b.sphere(x,3.64,0,.147,.16,.147,sun,10)
  }
  b.box(0,3.209,0,gate.width+.245,.946,.192,navy)
  for(let j=0;j<18;j++)for(let i=0;i<2;i++)b.plane((j-8.5)*.42,.016,i*.42-.21,.42,.42,(i+j)%2?navy:white)
  b.finish(root)
  for(const a of [0,PI]){
    sign.frame(0,0,0,a).panel(0,3.209,.102,gate.width+.174,.842,white,.001,.002,.999,.218)
  }
  sign.finish(root,{cast:false})
  return root
}

function buoy(m:Materials){
  const b=new Batch(m.detail)
  b.loft([[-.47,.21,.21],[-.139,.49,.49],[.053,.518,.518],[.21,.49,.49],[.69,.275,.275],[.748,.237,.237]],coral,14)
  b.loft([[.269,.468,.468],[.414,.404,.404]],white,14)
  b.ring(0,.079,0,.502,.047,navy,[PI*.5,0,0],14)
  b.tube([0,.72,0],[0,.804,0],.242,sun,10,.109)
  b.tube([0,.802,0],[0,1.681,0],.027,navy,6)
  b.sphere(0,1.707,0,.067,.063,.067,white,7)
  b.quad([0,1.304,0],[.597,1.431,.14],[.607,1.498,.14],[0,1.67,0],sun)
  b.quad([0,1.67,0],[.607,1.498,.14],[.597,1.431,.14],[0,1.304,0],coral)
  return b.geometry()
}

function pennants(g:Game,m:Materials,gate:TideGate){
  const root=new T.Group(),b=new Batch(m.solid)
  // Twin flexible beach flags. The inner edges face the course.
  for(const s of [-1,1]){
    const p=s<0?gate.left:gate.right
    b.frame(p.x,g.city.ground(p),p.z,-gate.h)
    b.tube([0,-.16,0],[0,3.34,0],.036,navy,6,.018)
    b.tube([0,.017,0],[0,.25,0],.126,navy,8,.066)
    const fabric=[
      [.59,.779],[.75,.782],[1.05,.806],[1.24,.805],[1.78,.792],
      [1.95,.782],[2.22,.751],[2.75,.701],[3.07,.598],[3.26,.394],[3.37,.056]
    ]
    for(const side of [-1,1]){
      for(let i=1;i<fabric.length;i++){
        const [yb,wb]=fabric[i-1],[yt,wt]=fabric[i]
        const color=[0,navy,sun,navy,coral,white,sun,coral,coral,coral,coral][i]
        const z1=.14*sin(yb*2.9),z2=.14*sin(yt*2.9)
        if(side>0)b.quad([0,yb,0],[s*wb,yb+.16,z1],[s*wt,yt+.16,z2],[0,yt,0],color)
        else b.quad([0,yt,0],[s*wt,yt+.16,z2],[s*wb,yb+.16,z1],[0,yb,0],color)
      }
    }
  }
  b.finish(root)
  return root
}

function pointer(m:Materials){
  const root=new T.Group(),b=new Batch(m.matte)
  for(const [w,bottom,rise,h,z,tint] of [
    [.527,-.062,.316,.316,0,navy],[.491,0,.3,.22,.01,white],[.465,.042,.286,.149,.02,coral]
  ]){
    b.quad([-w,bottom+rise,z],[0,bottom,z],[0,bottom+h,z],[-w,bottom+rise+h,z],tint)
    b.quad([0,bottom,z],[w,bottom+rise,z],[w,bottom+rise+h,z],[0,bottom+h,z],tint)
  }
  b.finish(root,{cast:false,receive:false})
  return root
}

export class TideCourse {
  root=new T.Group()
  private flag:T.Group
  private fixed:{gate:TideGate,root:T.Group}[]=[]
  private floats:T.Mesh[]=[]
  private marker:T.Group
  constructor(g:Game,m:Materials){
    const art=lettering(),shape=buoy(m)
    this.flag=startFlag(m,art)
    this.marker=pointer(m)
    this.root.add(this.flag,this.marker)
    for(const gate of tideGates){
      if(gate.kind==='court')continue
      if(gate.kind==='buoy'){
        for(const p of [gate.left,gate.right]){
          const mesh=new T.Mesh(shape,m.detail)
          mesh.position.set(p.x,0,p.z)
          this.root.add(mesh)
          this.floats.push(mesh)
        }
      }else{
        const root=gate.kind==='beach'?pennants(g,m,gate):finishArch(g,m,gate,art)
        this.fixed.push({gate,root})
        this.root.add(root)
      }
    }
  }
  update(g:Game,outdoors:boolean,quality:QualityControl,view:SeaView){
    const race=g.jobs.tide,p=g.p
    this.root.visible=outdoors&&p.x<115&&abs(p.z-100)<196
    if(!this.root.visible)return
    this.flag.visible=distSq(p,shoreSign)<sq(quality.cheap?54:104)
    for(const obj of this.fixed)obj.root.visible=race.active||distSq(obj.gate,p)<sq(quality.cheap?74:141)
    const wind=.058+g.rain*.146
    for(const obj of this.floats){
      const a=obj.position
      obj.visible=!g.jobs.foam.active&&(race.active||distSq(p,a)<sq(quality.cheap?68:163))
      if(!obj.visible)continue
      a.y=waterHeight(a,g.time,g.rain,view)
      const t=g.time+a.z*.23+a.x*.091
      obj.rotation.set(wind*cos(t*1.1),.76+.139*sin(t),wind*sin(t*1.31))
    }
    const gate=race.gate
    this.marker.visible=race.stage==='running'&&!!gate&&gate.kind!=='finish'
    if(!this.marker.visible)return
    const atSea=gate.kind==='buoy',d2=distSq(p,gate)
    if(d2<2){this.marker.visible=false;return}
    const y=atSea?waterHeight(gate,g.time,g.rain,view)+1.51:g.city.ground(gate)+2.17
    this.marker.position.set(gate.x,y+.086*sin(g.time*4.6),gate.z)
    this.marker.rotation.y=Math.atan2(p.x-gate.x,p.z-gate.z)
    this.marker.scale.setScalar(Math.min(1.51,.62+Math.sqrt(d2)*.023))
  }
}
