import { abs, ceil, dist, distSq, min, round, sq } from '../core/math'
import type {Point} from '../core/math'
import type {City} from './city'
import {openWater} from './roads'

interface Node extends Point {
  index:number
  score:number
  value:number
  parent:Node|null
  closed:boolean
}

/** A short-range walking route. The coarse road graph is unsuitable for aisles,
 * covered forecourts and side doors. Resolve only cells the search visits. */
export function footpath(city:City,start:Point,end:Point,step=.5,pad=7,r=.37,clearance?:(p:Point)=>boolean):Point[] {
  if(distSq(start,end)>sq(102))return []
  const valid=(p:Point)=>city.isFree(p,r)&&!openWater(p)&&(!clearance||clearance(p))
  function clear(a:Point,b:Point){
    if(clearance){
      const count=ceil(dist(a,b)/.26)
      for(let i=1;i<=count;i++){
        if(!clearance({x:a.x+(b.x-a.x)*i/count,z:a.z+(b.z-a.z)*i/count}))return false
      }
    }
    return city.trace(a,b,.37,r)>=.99999&&(!openWater({x:(a.x+b.x)*.5,z:(a.z+b.z)*.5}))
  }
  if(clear(start,end))return [{x:start.x,z:start.z},end]
  const x0=min(start.x,end.x)-pad,z0=min(start.z,end.z)-pad
  const w=ceil((abs(end.x-start.x)+2*pad)/step)+1
  const h=ceil((abs(end.z-start.z)+2*pad)/step)+1
  const cells=new Array<Node|null|undefined>(w*h)
  function find(x:number,y:number){
    if(x<0||y<0||x>=w||y>=h)return null
    const index=x+y*w
    if(cells[index]!==undefined)return cells[index]!
    const point={x:x0+step*x,z:z0+step*y}
    return cells[index]=valid(point)?{...point,index,score:Infinity,value:Infinity,parent:null,closed:false}:null
  }
  function nearest(p:Point){
    const x=round((p.x-x0)/step),z=round((p.z-z0)/step)
    let candidate:Node|null=null,score=Infinity
    for(let k=0;k<=4&&!candidate;k++)for(let j=-k;j<=k;j++)for(let i=-k;i<=k;i++){
      const cell=find(x+i,z+j)
      if(!cell)continue
      const d=distSq(p,cell)
      if(d<score){candidate=cell;score=d}
    }
    return candidate
  }
  const s=nearest(start),e=nearest(end)
  if(!s||!e)return []
  s.score=0
  s.value=dist(s,e)
  const open=new Set([s])
  let budget=3200
  while(open.size&&budget-->0){
    let a:Node=s,best=Infinity
    for(const n of open)if(n.value<best){best=n.value;a=n}
    if(a===e){
      let q:Node|null=e
      const path:Point[]=[]
      while(q){path.push({x:q.x,z:q.z});q=q.parent}
      if(distSq(end,e)>.00001&&clear(end,e))path.unshift({x:end.x,z:end.z})
      if(distSq(start,s)>.00001)path.push({x:start.x,z:start.z})
      // String-pull across free cells, preserving clearance at convex corners.
      const out=[path.pop()!]
      while(path.length){
        let k=0
        while(k<path.length-1&&!clear(out[out.length-1],path[k]))k++
        out.push(path[k]);path.length=k
      }
      return out
    }
    open.delete(a)
    a.closed=true
    const x=a.index%w,y=(a.index-x)/w
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(i||j){
      const b=find(x+i,y+j)
      if(!b||b.closed)continue
      const cost=a.score+step*(i&&j?1.41421:1)
      if(cost>=b.score)continue
      if(i&&j&&(!find(x+i,y)||!find(x,y+j)))continue
      b.parent=a
      b.score=cost
      b.value=cost+dist(b,e)*1.08
      open.add(b)
    }
  }
  return []
}
