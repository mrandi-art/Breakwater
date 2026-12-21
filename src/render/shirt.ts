import * as T from 'three'
import {abs,clamp,max,min,smooth,sq} from '../core/math'

type Thigh={leg:T.Group}
const x=new T.Vector3(),axis=new T.Vector3(),z=new T.Vector3()
const a=new T.Vector3(),b=new T.Vector3(),normal=new T.Vector3()

/** The moving thighs are approximated by elliptical cylinders. Intersect
 * vertical lines at the hem with each tilted cylinder, then ease the fabric
 * over the upper contact. No cloth state feeds back into locomotion. */
export class Shirt {
  private pos:T.BufferAttribute
  private norm:T.BufferAttribute
  private rest:Float32Array
  private profile:Float32Array
  private lift:Float32Array
  private last=[new T.Quaternion(0,0,0,0),new T.Quaternion(0,0,0,0)]
  constructor(mesh:T.Mesh,private first:number,private sides:number,private rows:number){
    this.pos=(mesh.geometry.getAttribute('position') as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
    this.norm=(mesh.geometry.getAttribute('normal') as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
    this.rest=new Float32Array(this.pos.array.slice(first*3,(first+rows*(sides+1))*3))
    this.profile=new Float32Array(sides)
    this.lift=new Float32Array(sides)
  }
  update(limbs:Thigh[]){
    if(limbs.every((q,i)=>1-abs(q.leg.quaternion.dot(this.last[i]))<1e-7))return
    const {sides:n,first,rest,pos,norm,rows,profile,lift}=this
    profile.fill(0)
    for(let limb=0;limb<limbs.length;limb++){
      const {quaternion:q,position:p}=limbs[limb].leg
      this.last[limb].copy(q)
      x.set(1/.096,0,0).applyQuaternion(q)
      z.set(0,0,1/.117).applyQuaternion(q)
      axis.set(0,1,0).applyQuaternion(q)
      const A=x.y*x.y+z.y*z.y
      if(A<1.25)continue
      for(let i=0;i<n;i++){
        const dx=rest[i*3]-p.x,dz=rest[i*3+2]-p.z
        const u=dx*x.x+dz*x.z,v=dx*z.x+dz*z.z
        const B=u*x.y+v*z.y,C=u*u+v*v-1
        const root=B*B-A*C
        if(root<=0)continue
        const extent=Math.sqrt(root)
        let hi=(extent-B)/A
        const lo=(-extent-B)/A
        // Trim the cylinder at the hip and knee. Its extension through the
        // torso must never push up the opposite side of the shirt.
        const dot=axis.x*dx+axis.z*dz
        if(axis.y>.0001)hi=min(hi,(.012-dot)/axis.y)
        else if(axis.y<-.0001)hi=min(hi,(-.37-dot)/axis.y)
        if(hi<=lo||hi*axis.y+dot>.0121||hi*axis.y+dot<-.371)continue
        const rise=clamp(p.y+hi-rest[i*3+1]+.013,0,.318)
        profile[i]=max(profile[i],rise*smooth(1.25,6,A)*smooth(0,.145,root/A))
      }
    }
    // A short shoulder to each fold keeps the edge off the thigh between
    // samples, including the seam where the final two vertices coincide.
    for(let i=0;i<n;i++){
      let height=profile[i]
      for(let j=1;j<=8;j++){
        const support=max(profile[(i+j)%n],profile[(i+n-j)%n])
        height=max(height,support*(1-smooth(0,9,j)))
      }
      lift[i]=height
    }
    const k=n+1
    for(let i=0;i<=n;i++){
      const height=lift[i%n]
      for(let j=0;j<rows;j++){
        const offset=j*k+i,t=offset*3
        const y=rest[t+1],f=clamp((.274-y)/.355)
        // Let a high knee tuck under the tank during a sideways vault.
        // At ordinary running angles the cloth just flares over the hip.
        const drape=1+(.047+min(.073,height*.72)-.197*smooth(.198,.318,height))*sq(f)
          -.29*smooth(.274,.318,height)*smooth(.34,.72,f)
        pos.setXYZ(first+offset,rest[t]*drape,y+height*f,rest[t+2]*drape)
      }
    }
    for(let j=0;j<rows;j++)for(let i=0;i<=n;i++){
      const hi=first+j*k+(i+1)%n,lo=first+j*k+(i+n-1)%n,index=first+j*k+i
      a.fromBufferAttribute(pos,hi).sub(normal.fromBufferAttribute(pos,lo))
      b.fromBufferAttribute(pos,index+k).sub(normal.fromBufferAttribute(pos,j?index-k:index))
      normal.crossVectors(a,b).normalize()
      norm.setXYZ(index,normal.x,normal.y,normal.z)
    }
    for(const attr of [pos,norm]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(first*3,rows*k*3)
      attr.needsUpdate=true
    }
  }
}
