import * as T from 'three'
import { abs, clamp, cos, distSq, mix, PI, Random, sin, sq, TAU } from '../core/math'
import type { Game } from '../sim/game'
import type { Contacts } from './cars'
import type { QualityControl } from './quality'
import type { City, Palm } from '../world/city'
import type { Materials } from './materials'
import { Batch, shade } from './mesh'
import { broadleaf } from './broadleaf'
import {GroundCover} from './ground-cover'
import type { XYZ } from './mesh'

function palm(seed:number,detail:boolean) {
  const r=new Random(seed*3217+74)
  const bark=new Batch(),leaves=new Batch()
  const lean=r.range(.41,1.94)
  const bend=r.range(-.83,.83)
  const H=11
  function center(t:number):XYZ {return [lean*t*t,H*t,bend*sin(t*PI*.75)]}
  const steps=detail?10:3, sides=detail?8:5
  for(let j=0;j<=steps;j++){
    const t=j/steps
    const [x,y,z]=center(t)
    const rad=.24+.137*Math.exp(-t*19)-.064*t+.071*t**11
    const shade0=shade(0xfff9ec,clamp(.65+1.2*t,.65,1.1)*(j%2?.97:1.04))
    for(let i=0;i<=sides;i++){
      const a=TAU*i/sides
      const dx=sin(a),dz=cos(a)
      const id=bark.vertex(x+rad*dx,y,z+rad*dz,dx,-dx*t*lean*.14,dz,shade0,i/sides,t*7)
      if(i&&j)bark.idx.push(id-sides-2,id-sides-1,id,id-sides-2,id,id-1)
    }
  }
  const [x,y,z]=center(1)
  if(detail){
    bark.tube([x,y-.72,z],[x,y+.31,z],.39,0xaab057,9,.19,false)
    const fruit=new Random(seed*73+21)
    for(let j=0;j<5;j++){
      const a=j*2.4
      bark.sphere(x+sin(a)*.305,y+fruit.range(-.44,.08),z+cos(a)*.305,.124,.174,.123,fruit.pick([0xb78442,0x7e8f27,0xb1a341]),4)
    }
  }
  // Thin alternate fronds at distance without changing the surviving arcs.
  const count=25
  for(let j=0;j<count;j++){
    const a=2.39996*j+r.range(-.17,.17)
    const level=j/count
    const len=r.range(3.64,5.35)*(1-.32*level)
    const lift=mix(.29,3.51,level)+r.range(-.33,.34)
    const droop=mix(3.13,1.16,level)+r.range(-.39,.34)
    const spread=mix(1.0,.53,level)
    const lateral=r.range(-.64,.64)
    const sa=sin(a),ca=cos(a)
    const roll=r.range(-.88,.88)
    const color=level<.11?r.pick([0xa08c4f,0xc29f69,0x9c994a]):r.pick([0x9bb66a,0xadc477,0xa0c152,0xafc784,0x91bc75,0xbae28c])
    if(!detail&&j%2)continue
    const segments=detail?6:3
    const cross=detail?2:1
    for(let k=0;k<=segments;k++) {
      const t=k/segments,q=t*len*spread
      const h=lift*t*1.46-droop*t*t*1.21
      const u=lift*1.46-droop*t*2.42
      const side=lateral*t*t,twist=roll*(.6+.75*t)
      const shade0=shade(color,mix(.43,1.36,Math.sqrt(t)))
      for(let edge=0;edge<=cross;edge++){
        const w=(edge/cross-.5)*len*.43*(.67+.33*sin(t*PI))
        const offset=side+w*cos(twist)
        const px=x+sa*q+ca*offset
        const py=y+h+w*sin(twist)-(detail?abs(w)*.41:.095)-.12
        const pz=z+ca*q-sa*offset
        const slope=(sin(twist)-w*.54)*len*spread
        const n=new T.Vector3(-sa*u-ca*slope,len*spread+1.4,-ca*u+sa*slope).normalize()
        const id=leaves.vertex(px,py,pz,n.x,n.y,n.z,shade0,t,edge/cross)
        if(k&&edge)leaves.idx.push(id-cross-2,id-1,id,id-cross-2,id,id-cross-1)
      }
    }
  }
  return {bark:bark.geometry(),leaves:leaves.geometry()}
}

interface TreeBatch {
  trunks:T.InstancedMesh
  fronds:T.InstancedMesh
}
interface Grove {
  close:TreeBatch
  far:TreeBatch
  trees:{p:Palm;matrix:T.Matrix4}[]
}
export class Trees {
  root=new T.Group()
  groves:Grove[]=[]
  private cover:GroundCover
  constructor(city:City,m:Materials) {
    this.cover=new GroundCover(city,m)
    this.root.add(this.cover.root)
    for(const kind of ['palm','canopy'] as const) {
      const trees=city.trees.filter(t=>t.kind===kind)
      for(let v=0;v<3;v++) {
        const objects=trees.filter(t=>t.seed%3===v).map(t=>{
          const matrix=new T.Matrix4()
          const scale=t.h/11
          const width=(.85+(t.seed%17)*.019)*Math.sqrt(scale)
          matrix.makeRotationY(t.seed*.079).scale(new T.Vector3(width,scale,width))
          matrix.setPosition(t.x,city.ground(t)-.1,t.z)
          return {p:t,matrix}
        })
        const batch=(detail:boolean)=>{
          const parts=kind==='palm'?palm(v,detail):broadleaf(v,detail)
          const trunks=new T.InstancedMesh(parts.bark,kind==='palm'?m.bark:m.hardwood,objects.length)
          const fronds=new T.InstancedMesh(parts.leaves,kind==='palm'?m.leaf:m.canopy,objects.length)
          // The bark and leaves always draw the same instances.
          fronds.instanceMatrix=trunks.instanceMatrix
          if(detail)fronds.customDepthMaterial=kind==='palm'?m.leafDepth:m.canopyDepth
          for(const mesh of [trunks,fronds]) {
            mesh.castShadow=detail
            mesh.receiveShadow=detail
            mesh.frustumCulled=false
            mesh.name=kind+(detail?' close':' far')
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
            this.root.add(mesh)
          }
          return {trunks,fronds}
        }
        this.groves.push({close:batch(true),far:batch(false),trees:objects})
      }
    }
  }
  update(game:Game,quality:QualityControl,contacts:Contacts) {
    const p=game.p
    this.cover.update(game,quality)
    const near=sq(quality.settings.treeNear),limit=sq(quality.settings.treeFar)
    for(const g of this.groves) {
      g.close.trunks.count=g.far.trunks.count=0
      for(const t of g.trees) {
        const d=distSq(t.p,p)
        if(d>limit||!quality.visible(t.p,t.p.h*.56,t.p.h*.81+1,quality.cheap?0:29))continue
        if(d<sq(42)){
          const w=t.p.kind==='palm'?1.61:2.48
          contacts.add(t.p.x,t.matrix.elements[13]+.1,t.p.z,0,w,w)
        }
        const {trunks}=d<near?g.close:g.far
        trunks.setMatrixAt(trunks.count,t.matrix)
        trunks.count++
      }
      for(const {trunks,fronds} of [g.close,g.far]){
        fronds.count=trunks.count
        trunks.visible=fronds.visible=trunks.count>0
        if(!trunks.count)continue
        const matrix=trunks.instanceMatrix
        matrix.clearUpdateRanges()
        matrix.addUpdateRange(0,trunks.count*16)
        matrix.needsUpdate=true
      }
    }
  }
}
