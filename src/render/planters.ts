import { cos, Random, sin, TAU } from '../core/math'
import { Batch, shade } from './mesh'

/** Fan of cupped leaves. The two triangles meet on a bright central vein.
 * Two-sided faces here keep the large shared masonry batch single-sided. */
export function rosette(b:Batch,r:Random,x:number,y:number,z:number,size:number,count:number,flowers=false){
  const angle=r.range(0,TAU)
  const palette=r.pick([[0x486d37,0x6a8c3a,0x849d48],[0x276348,0x549950,0x739c4d],[0x3c704a,0x507638,0x698434]])
  for(let i=0;i<count;i++){
    const a=angle+i*2.4,dx=sin(a),dz=cos(a)
    const raised=(i+r.next())/count
    const reach=(.53-raised*.32)*size*r.range(.82,1.15)
    const h=(.18+raised*.71)*size
    const width=(flowers&&raised>.81?.049:.109)*size
    const tip=flowers&&raised>.81?r.pick([0xff653b,0xfec541,0xe64540]):r.pick(palette)
    const mid=shade(tip,.64),base=shade(0x264326,.65)
    const root=b.vertex(x,y,z,dx*.8,.6,dz*.8,base)
    for(const dir of [-1,1]){
      b.vertex(x+dx*reach*.52+dir*width*dz,y+h*.67+size*.071,z+dz*reach*.52-dir*width*dx,
        dx*.48+dir*.36*dz,.8,dz*.48-dir*.36*dx,dir===1?tip:mid)
    }
    b.vertex(x+dx*reach,y+h,z+dz*reach,dx*.6,.8,dz*.6,tip)
    b.idx.push(root,root+1,root+3,root,root+3,root+2,root,root+3,root+1,root,root+2,root+3)
  }
}

export function windowBox(b:Batch,r:Random,x:number,w:number,paint:number,compact:boolean){
  b.box(x,.37,.31,w,.43,.51,shade(paint,.43),paint)
  b.panel(x,.542,.578,w,.04,shade(paint,.35))
  b.box(x,.613,.31,w+.065,.068,.556,paint)
  if(!compact)b.plane(x,.651,.32,w-.096,.44,0x33251e)
  const count=compact?2:4
  for(let i=0;i<count;i++){
    const cx=x+((i+.5)/count-.5)*(w-.22)
    rosette(b,r,cx,.625,.31,r.range(.51,.71),compact?5:10,i%2===0)
  }
}
