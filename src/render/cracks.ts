import * as T from 'three'
import type {Vehicle} from '../sim/vehicle'
import {clamp,cos,max,min,Random,sin,TAU} from '../core/math'

const etch=new T.LineBasicMaterial({transparent:true,depthWrite:false,opacity:.51,color:0xd4ecec})
type UV=[number,number]

/** Trace a fracture directly on a pair of glass triangles, including their
 * slight twist after deformation. The first two quads are front and rear.
 * There is only the front pane in the open top. */
export function fracturedGlass(mesh:T.Mesh,c:Vehicle){
  const p=mesh.geometry.getAttribute('position')
  const segments:number[]=[]
  const corner=(i:number)=>new T.Vector3().fromBufferAttribute(p,i)
  const temp=new T.Vector3()
  for(let k=0;k<p.count;k+=4){
    const a=corner(k),b=corner(k+1),d=corner(k+2),e=corner(k+3)
    const side=mesh.name==='door-wind'||k>=8
    const left=side?(a.x<0?2:3):k===0?0:4
    const right=side?left:left+1
    const strength=max(c.panels[left],c.panels[right])
    if(strength<.59)continue
    const rng=new Random(c.id*481+left*171+Math.round(a.z*112))
    const width=max(.12,a.distanceTo(b)),height=max(.12,a.distanceTo(e))
    const spread=min(.37,width*.46)*(.53+strength*.45)
    const u0=side?.41:c.panels[left]>c.panels[right]?.221:.762
    const v0=side?.51:rng.range(.23,.44)
    const at=(r:number,theta:number):UV=>[clamp(u0+cos(theta)*r/width,.024,.965),clamp(v0+sin(theta)*r/height,.042,.955)]
    const point=([u,v]:UV)=>{
      temp.copy(a).multiplyScalar(1-max(u,v)).addScaledVector(d,min(u,v))
      temp.addScaledVector(u>v?b:e,Math.abs(u-v))
      segments.push(temp.x,temp.y,temp.z)
    }
    const spoke=rng.int(8,13)
    const angles=Array.from({length:spoke},(_,i)=>(i+rng.range(-.32,.36))*TAU/spoke)
    for(let i=0;i<spoke;i++){
      let theta=angles[i]
      let from:UV=[u0,v0],r=0
      const end=spread*rng.range(.38,1.3)
      while(r<end){
        theta+=rng.range(-.21,.21)
        r+=rng.range(.019,.061)
        const to=at(r,theta)
        point(from);point(to)
        if(r<spread*.44&&rng.chance(.31)){
          point(to)
          point(at(r*rng.range(.74,1.21),angles[(i+1)%spoke]))
        }else if(r<end*.74&&rng.chance(.26)){
          point(to);point(at(r+.055,theta+rng.range(-.6,.6)))
        }
        if(to[0]<=.024||to[0]>=.965||to[1]<=.042||to[1]>=.955)break
        from=to
      }
    }
  }
  if(!segments.length)return null
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(segments,3))
  const lines=new T.LineSegments(geo,etch)
  lines.name='Fractures'
  lines.renderOrder=3
  mesh.add(lines)
  return lines
}
