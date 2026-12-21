import * as T from 'three'
import {distSq,sin,smooth,sq} from '../core/math'
import {glide,gulls} from '../world/offshore'
import type {Game} from '../sim/game'
import {Batch} from './mesh'
import type {XYZ} from './mesh'
import type {QualityControl} from './quality'

const white=0xfffcef,grey=0x9da9ab,ink=0x303543
function bodyShape(){
  const b=new Batch()
  b.sphere(0,0,0,.071,.069,.183,white,6)
  b.sphere(0,.046,-.147,.062,.062,.074,white,6)
  b.tube([0,.045,-.186],[0,.02,-.269],.029,0xe09c18,4,.006,false)
  b.quad([-.04,0,.116],[.04,0,.116],[.103,.031,.282],[-.103,.031,.282],white)
  return b.geometry()
}
// Inner wing meets the outer primaries at a single moving joint. Overlap
// that hinge by 8 mm to close the seam during the recovery stroke.
function wing(s:number,outer:boolean){
  const b=new Batch()
  const rows=outer?[[0,.008,-.096,.095],[.148,.031,-.06,.12],[.302,.034,.014,.149],[.444,.011,.146,.183]]:
    [[.018,-.015,-.086,.099],[.17,.018,-.077,.116],[.339,.009,-.096,.095]]
  const at=(j:number,u:number):XYZ=>{
    const [x,y,a,z]=rows[j]
    return [s*x,y+.026*sin(Math.PI*u),a+(z-a)*u]
  }
  for(let j=1;j<rows.length;j++)for(let k=0;k<3;k++){
    const u=k/3,v=(k+1)/3
    b.quad(at(j-1,u),at(j,u),at(j,v),at(j-1,v),outer&&j===3?ink:k===2?white:grey)
  }
  if(outer)for(let j=0;j<4;j++){
    const x=.234+j*.053
    b.quad([s*x,.03,.093],[s*(x+.04),.03,.105],[s*(x+.085),.014,.178],[s*(x+.05),.019,.174],j>1?ink:white)
  }
  return b.geometry()
}
export class Gulls {
  root=new T.Group()
  private material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  private body=this.flock(bodyShape())
  private wings=[-1,1].map(s=>({s,arm:this.flock(wing(s,false)),tip:this.flock(wing(s,true))}))
  private transform=new T.Object3D()
  private bend=new T.Matrix4()
  private joint=new T.Matrix4()
  private block=new T.Matrix4()
  private flock(shape:T.BufferGeometry){
    const m=new T.InstancedMesh(shape,this.material,gulls.length)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false
    m.name='Laughing gulls'
    this.root.add(m)
    return m
  }
  update(g:Game,q:QualityControl,night:number){
    const max=q.cheap?89:146
    this.root.visible=night<.75&&g.p.x<max-58
    if(!this.root.visible)return
    let n=0
    const {transform:t,bend,joint,block}=this
    for(const group of gulls){
      if(distSq(g.p,group)>sq(max+43))continue
      const p=glide(group,g.time,g.rain)
      // Scatter away from low rotor passes without touching the simulation.
      if(g.flight.active&&g.flight.y<21){
        const rise=(1-smooth(17,21,g.flight.y))*(1-smooth(125,1800,distSq(g.flight,p)))
        p.y+=rise*Math.max(0,g.flight.y+8-p.y)
      }
      if(distSq(p,g.p)>sq(max)||!q.visible(p,p.y,1.15))continue
      t.position.set(p.x,p.y,p.z)
      t.rotation.set(p.pitch,-p.h,p.roll,'YXZ')
      t.updateMatrix()
      this.body.setMatrixAt(n,t.matrix)
      for(const w of this.wings){
        bend.makeRotationZ(w.s*p.arm)
        block.multiplyMatrices(t.matrix,bend)
        w.arm.setMatrixAt(n,block)
        joint.makeRotationZ(w.s*p.tip)
        joint.setPosition(.331*w.s,0,0)
        block.multiply(joint)
        w.tip.setMatrixAt(n,block)
      }
      n++
    }
    this.root.visible=n>0
    if(!n)return
    for(const child of this.root.children){
      const group=child as T.InstancedMesh
      group.count=n
      group.castShadow=!q.cheap
      group.instanceMatrix.needsUpdate=true
    }
  }
}
