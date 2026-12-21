import * as T from 'three'
import {cos,dist,distSq,PI,sin,smooth,sq} from '../core/math'
import type {Game} from '../sim/game'
import {boardDocks,floats} from '../world/surf'
import {waterHeight,seaNear,seaReach,type SeaView} from '../world/tides'
import {sandHeight} from '../world/sand'
import {Batch,canvasTexture} from './mesh'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {skimmer} from './skimmer'
import {boardFrame} from './surf-pose'
import {FoamCourse} from './foam-run'
import {SurfWake} from './surf-wake'

function pennant(){
  const map=canvasTexture(512,1024,c=>{
    c.fillStyle='#0a3841';c.fillRect(0,0,512,1024)
    c.fillStyle='#f6c74c'
    c.beginPath();c.arc(256,220,155,0,2*PI);c.fill()
    for(const y of [196,274,352]){
      c.beginPath();c.moveTo(0,y)
      c.bezierCurveTo(145,y+145,312,y-134,512,y-30)
      c.lineTo(512,y+200);c.lineTo(0,y+200);c.closePath()
      c.fillStyle=y===196?'#faffea':y===274?'#62ebca':'#0a3841';c.fill()
    }
    c.textAlign='center'
    c.fillStyle='#aff4dc';c.font='800 57px Arial';c.fillText('ELECTRIC',256,538)
    c.font='italic 900 97px Arial';c.fillStyle='#fff7dd'
    c.fillText('SKIMMER',256,663,479)
    c.font='bold 48px Arial';c.fillText('FREE  RIDE',256,758)
    c.fillStyle='#4ae3c6'
    c.beginPath();c.moveTo(95,810);c.lineTo(256,887);c.lineTo(417,810);c.lineTo(417,873);c.lineTo(256,950);c.lineTo(95,873);c.fill()
  })
  const material=new T.MeshLambertMaterial({map,vertexColors:true})
  const cloth=new Batch(material)
  for(const face of [-1,1]){
    cloth.frame(0,0,0,face*PI/2)
    for(let j=0;j<14;j++){
      const u=j/14,v=(j+1)/14
      const x0=(u-.5)*.819,x1=(v-.5)*.819
      const y0=.065*face*sin(u*face*6.26),y1=.065*face*sin(v*face*6.26)
      const z0=face*.039*sin(u*face*10),z1=face*.039*sin(v*face*10)
      cloth.quad([x0,1.487+y0,z0],[x1,1.487+y1,z1],[x1,3.19+y1,z1],[x0,3.19+y0,z0],0xffffff,u,0,v,1)
    }
  }
  return new T.Mesh(cloth.geometry(),material)
}

function buoy(m:Materials){
  const b=new Batch(m.detail)
  b.loft([[-.226,.134,.134],[-.051,.234,.234],[.075,.237,.237],[.148,.176,.176]],0xf15f29,10)
  b.tube([0,.146,0],[0,.26,0],.176,0xfff1c7,10,.137)
  b.tube([0,.26,0],[0,.391,0],.137,0xf15f29,10,.064)
  b.sphere(0,.398,0,.06,.077,.06,0xffcf54,6)
  const mesh=new T.InstancedMesh(b.geometry(),m.detail,floats.length)
  mesh.frustumCulled=false
  mesh.name='Offshore buoys'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}

export class SurfView {
  readonly root=new T.Group()
  private wake=new SurfWake()
  private buoys:T.InstancedMesh
  private boards:T.Group[]
  private flags:T.Group[]
  private pole=new T.Object3D()
  private course?:FoamCourse
  constructor(private materials:Materials){
    const m=materials
    const cloth=pennant()
    this.boards=boardDocks.map(p=>skimmer(m,p))
    this.buoys=buoy(m)
    this.flags=boardDocks.map(p=>{
      const group=new T.Group(),b=new Batch(m.detail)
      b.tube([0,-.18,.415],[0,3.36,.415],.036,p.trim,7,.028)
      b.tube([0,-.16,.415],[0,.683,.415],.051,p.colour,7)
      b.sphere(0,3.36,.415,.064,.064,.064,0xf6c74c,6)
      b.finish(group,{name:'Skimmer flag'})
      group.add(cloth.clone())
      group.position.set(-77.87,sandHeight(-77.87),p.z+2.49)
      return group
    })
    this.root.add(...this.boards,...this.flags,this.buoys,this.wake.mesh)
  }
  update(g:Game,q:QualityControl,outdoors:boolean,night:number,view:SeaView){
    this.root.visible=outdoors&&g.p.x<122
    if(!this.root.visible)return
    if(g.jobs.foam.active&&!this.course){
      this.course=new FoamCourse(this.materials)
      this.root.add(this.course.root)
    }
    this.course?.update(g,view,q.cheap)
    for(const b of g.surf.boards){
      const j=b.home.id,board=this.boards[j],flag=this.flags[j],riding=b===g.surf.active
      board.visible=riding||distSq(b,g.p)<sq(q.cheap?86:153)&&q.visible(b,b.y,1.77,9)
      if(board.visible){
        boardFrame(board,b,riding?g.surf.spin:0)
        if(!riding&&distSq(b,view)>sq(seaNear-4)){
          const fade=1-smooth(seaNear,seaReach,dist(b,view))
          board.position.y=waterHeight(b,g.time,g.rain,view)+.142
          board.rotation.x*=fade
          board.rotation.z*=fade
        }
      }
      const p=flag.position
      flag.visible=distSq(g.p,p)<sq(q.cheap?119:177)&&q.visible(p,p.y+1.6,2.43,10)
      if(flag.visible){
        const sail=flag.children[1]
        sail.rotation.y=.124*sin(g.time*2.4+j)+.057*sin(5*g.time-j)
        sail.position.x=-.411*sin(sail.rotation.y)
      }
    }
    let n=0
    const far=sq(q.cheap?106:186)
    for(const p of floats){
      if(distSq(p,g.p)>far||!q.visible(p,-.63,1,6))continue
      const y=waterHeight(p,g.time,g.rain,view)
      this.pole.position.set(p.x,y,p.z)
      this.pole.rotation.set(.106*sin(g.time*2+p.x),0,.099*cos(g.time*1.78-p.z))
      this.pole.updateMatrix()
      this.buoys.setMatrixAt(n++,this.pole.matrix)
    }
    this.buoys.count=n
    this.buoys.visible=!!n
    if(n)this.buoys.instanceMatrix.needsUpdate=true
    this.wake.update(g,night)
  }
}
