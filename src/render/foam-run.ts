import * as T from 'three'
import {PI,clamp,cos,dist,sin,translate} from '../core/math'
import type {FoamGate} from '../world/foam-run'
import {waterHeight,type SeaView} from '../world/tides'
import type {Game} from '../sim/game'
import type {Materials} from './materials'
import {Batch,canvasTexture} from './mesh'

const navy=0x102940,paper=0xfffce9,gold=0xffc04a,orange=0xff6828,mint=0x40ddce

/** A weighted pontoon with an inflatable tapered column, reflective bands
 * and a wind vane. Pivot it at the water line, not at the top of the sail. */
function tower(m:Materials,accent:number,striped:boolean){
  const root=new T.Group(),hull=new Batch(m.detail),cloth=new Batch(m.matte)
  hull.loft([[-.38,.63,.63],[-.05,.95,.95],[.36,.94,.94],[.54,.77,.77]],navy,18)
  hull.ring(0,.31,0,.94,.085,accent,[PI*.5,0,0],16)
  hull.tube([0,.49,0],[0,1.03,0],.77,accent,14,.51)
  hull.tube([0,.68,0],[0,.81,0],.695,paper,14,.65)
  hull.tube([0,.95,0],[0,4.43,0],.52,navy,12,.268)
  for(let i=0;i<6;i++){
    const a=1.12+i*.53
    const r=.54-i*.038
    const color=striped&&i%2===0?paper:accent
    cloth.tube([0,a,0],[0,a+.414,0],r,color,12,r-.032,false)
  }
  hull.tube([0,4.4,0],[0,4.61,0],.29,navy,12,.19)
  hull.tube([0,4.57,0],[0,5.99,0],.045,paper,6)
  cloth.sphere(0,4.61,0,.224,.203,.224,paper,9)
  cloth.sphere(0,5.99,0,.098,.098,.098,accent,7)
  hull.finish(root,{cast:false,name:'Foam Run · pontoon'})
  cloth.finish(root,{cast:false,receive:false,name:'Foam Run · reflective tape'})
  const vane=new T.Group(),flag=new Batch(m.matte)
  for(const dir of [-1,1]){
    const a=dir<0?4.93:5.86,b=dir<0?5.86:4.93
    flag.quad([0,a,0],[.7,a*.75+1.36,.1],[.7,b*.75+1.36,.1],[0,b,0],navy)
    flag.quad([.7,a*.75+1.36,.1],[1.9,5.36,-.14],[1.9,5.43,-.14],[.7,b*.75+1.36,.1],accent)
  }
  flag.finish(vane,{cast:false,receive:false,name:'Foam Run · pennant'})
  root.add(vane)
  return root
}

function arch(m:Materials){
  const group=new T.Group(),b=new Batch(m.matte),dark=new Batch(m.detail)
  for(const side of [-1,1]){
    dark.tube([side*10.3,3.86,0],[side*8,6.64,0],.47,navy,10)
    b.tube([side*9.5,4.78,0],[side*8.36,6.21,0],.485,mint,10)
  }
  dark.box(0,6.62,0,16.7,1.1,.86,navy)
  for(let i=-22;i<22;i++)for(let j=0;j<2;j++){
    if((i+j)%2===0)b.panel((i+.5)*.37,6.435+j*.37,.44,.37,.37,paper)
  }
  dark.finish(group,{cast:false});b.finish(group,{cast:false,receive:false})
  return group
}

function badge(){
  // One small texture reused on every gate. Repaint only when the target changes.
  const map=canvasTexture(512,256,()=>{})
  const image=map.image as HTMLCanvasElement
  const material=new T.SpriteMaterial({map,depthWrite:false,toneMapped:false})
  const sprite=new T.Sprite(material)
  sprite.name='Foam Run · timing marker'
  const redraw=(gate:FoamGate)=>{
    const c=image.getContext('2d')!,color=gate.finish?'#8ef8eb':gate.air?'#ff8a49':'#ffce59'
    c.clearRect(0,0,512,256)
    c.fillStyle='#0c2334';c.strokeStyle=color;c.lineWidth=11;c.lineJoin='round'
    c.beginPath()
    c.moveTo(26,10);c.lineTo(486,10);c.lineTo(465,153);c.lineTo(292,153)
    c.lineTo(256,183);c.lineTo(220,153);c.lineTo(10,153);c.closePath();c.fill();c.stroke()
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
    c.font='italic 900 120px "Barlow Condensed",sans-serif'
    const text=gate.finish?'FINISH':(gate.air?'AIR  ':'GATE  ')+String(gate.index+1).padStart(2,'0')
    c.fillText(text,245,79,415)
    c.beginPath();c.moveTo(181,184);c.lineTo(256,225);c.lineTo(331,184)
    c.strokeStyle='#0c2334';c.lineWidth=44;c.stroke()
    c.strokeStyle=color;c.lineWidth=27;c.stroke()
    map.needsUpdate=true
  }
  return {sprite,redraw}
}

export class FoamCourse {
  readonly root=new T.Group()
  private readonly towers:T.Group[][]
  private finish:T.Group
  private sign=badge()
  private last?:FoamGate
  constructor(m:Materials){
    const normal=tower(m,gold,false),air=tower(m,orange,true),preview=tower(m,mint,false)
    this.towers=[normal,air,preview,preview.clone()].map(base=>[base,base.clone()])
    this.finish=arch(m)
    this.root.add(...this.towers.flat(),this.sign.sprite,this.finish)
  }
  update(g:Game,view:SeaView,cheap:boolean){
    const r=g.jobs.foam
    this.root.visible=r.active
    if(!r.active)return
    const current=r.gate
    for(const pair of this.towers)for(const side of pair)side.visible=false
    this.finish.visible=false
    for(let ahead=0;ahead<(cheap?2:3);ahead++){
      const gate=r.course.gates[r.next+ahead]
      if(!gate)break
      const towers=this.towers[ahead?ahead+1:gate.air?1:0]
      for(let i=0;i<2;i++){
        const a=towers[i],p=translate(gate,gate.h,0,(i?1:-1)*gate.width)
        const t=g.time+gate.index*1.52+i
        a.visible=true
        a.position.set(p.x,waterHeight(p,g.time,g.rain,view),p.z)
        a.rotation.set(.038*cos(t*1.52),-gate.h,.039*sin(t*1.76))
        a.children[2].rotation.y=gate.h+.34+.18*sin(t*3.1)
      }
      if(gate.finish){
        this.finish.visible=true
        this.finish.position.set(gate.x,(towers[0].position.y+towers[1].position.y)*.5,gate.z)
        this.finish.rotation.set(0,-gate.h,Math.atan2(towers[1].position.y-towers[0].position.y,gate.width*2))
      }
    }
    const marker=this.sign.sprite
    const d=dist(g.p,current)
    if(current!==this.last){this.last=current;this.sign.redraw(current)}
    marker.visible=d>6
    const scale=clamp(.8+.114*d,1.5,8.2)
    marker.scale.set(scale,scale*.5,1)
    marker.position.set(current.x,waterHeight(current,g.time,g.rain,view)+(current.finish?6.61:3.55)+scale*.4+.16*sin(g.time*3),current.z)
  }
}
