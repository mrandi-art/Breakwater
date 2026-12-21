import * as T from 'three'
import type {Batch,Tint} from './mesh'

/** One textured patch with shared vertices. Positions are in millimetres.
 * UVs use top-left pixel coordinates in a square 1024-pixel atlas.
 * Smooth normals use central differences across grid cells and ring seams. */
export type Sample=[number,number,number,number,number,Tint?]
export function surface(b:Batch,cols:number,rows:number,fn:(i:number,j:number)=>Sample,reverse=false,ring=false){
  const base=b.count,k=cols+1
  const h=new T.Vector3(),v=new T.Vector3(),norm=new T.Vector3()
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,u,t,col]=fn(i,j)
    const index=b.vertex(x*.001,y*.001,z*.001,0,1,0,col??0xffffff,u/1024,1-t/1024)
    if(i&&j){
      if(reverse)b.idx.push(index-k-1,index-1,index,index-k-1,index,index-k)
      else b.idx.push(index-k-1,index-k,index,index-k-1,index,index-1)
    }
  }
  function diff(out:T.Vector3,a:number,c:number){
    const lo=a*3,hi=c*3
    return out.set(b.pos[hi]-b.pos[lo],b.pos[hi+1]-b.pos[lo+1],b.pos[hi+2]-b.pos[lo+2])
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const index=base+j*k+i
    diff(h,i?index-1:ring?index+cols-1:index,i<cols?index+1:ring?index-cols+1:index)
    diff(v,j?index-k:index,j<rows?index+k:index)
    norm.crossVectors(h,v).normalize()
    if(reverse)norm.negate()
    norm.toArray(b.norm,index*3)
  }
}
