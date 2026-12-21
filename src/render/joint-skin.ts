import * as T from 'three'
import type {Batch} from './mesh'
import {abs,cos,max,mod,PI,round,sin,TAU} from '../core/math'

const position=new T.Vector3(),normal=new T.Vector3(),outer=new T.Vector3(),edge=new T.Vector3()
const axis=new T.Vector3(0,1,0),roll=new T.Quaternion(),angle=new T.Quaternion(),half=new T.Quaternion()
const middle=new T.Vector3(),rotated=new T.Vector3(),span=new T.Vector3()
const rows=6
const lookup=(group:T.Group,name:string)=>(group.children[0] as T.Mesh).geometry.getAttribute(name) as T.BufferAttribute

/** A small skin patch inside the upper-limb batch joins two open sections.
 * The terminal rings reuse the exact positions and normals of the rigid
 * segments. Flex at the bisector, absorbing roll with a cyclic ring shift
 * so a large wrist rotation cannot collapse the elbow into a point. */
export class JointSkin {
  readonly start:number
  private pos!:T.BufferAttribute
  private norm!:T.BufferAttribute
  private lowerPos!:T.BufferAttribute
  private lowerNorm!:T.BufferAttribute
  private saved=new T.Quaternion(0,0,0,0)
  private lower!:T.Group
  constructor(b:Batch,readonly count:number,readonly upperStart:number,
    readonly lowerStart:number,private radius:number,color:number){
    this.start=b.count
    for(let j=0;j<=rows;j++)for(let i=0;i<count;i++){
      const k=b.vertex(0,0,0,0,1,0,color,.93,.056)
      if(j){
        const l=i===count-1?k-count+1:k+1
        b.idx.push(k-count,l-count,l,k-count,l,k)
      }
    }
  }
  bind(upper:T.Group,lower:T.Group){
    this.pos=lookup(upper,'position').setUsage(T.DynamicDrawUsage)
    this.norm=lookup(upper,'normal').setUsage(T.DynamicDrawUsage)
    this.lower=lower
    this.lowerPos=lookup(lower,'position')
    this.lowerNorm=lookup(lower,'normal')
    // These bounds include the lower rim in its fully extended pose.
    const y=lower.position.y
    const mesh=upper.children[0] as T.Mesh
    mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,y*.5,0),-y*.5+.137)
    this.update()
  }
  update(){
    const q=this.lower.quaternion,n=this.count
    if(1-abs(q.dot(this.saved))<1e-10)return
    this.saved.copy(q)
    const yaw=2*Math.atan2(q.y,q.w)
    const shift=round(yaw*n/TAU)
    angle.copy(q).multiply(roll.setFromAxisAngle(axis,-yaw))
    half.identity().slerp(angle,.5)
    const bend=1-abs(angle.w)
    middle.copy(axis).applyQuaternion(half)
    rotated.copy(axis).applyQuaternion(q)
    for(let i=0;i<n;i++){
      const tangent=TAU*i/n+PI*.5
      const hi=this.upperStart+i,lo=this.lowerStart+mod(i-shift,n)
      edge.set(sin(tangent),0,cos(tangent)).applyQuaternion(half)
      outer.copy(edge).multiplyScalar(this.radius*(1+.043*bend)).add(this.lower.position)
      for(let j=0;j<=rows;j++){
        const w=abs(2*j/rows-1)
        if(j<rows/2){
          position.fromBufferAttribute(this.lowerPos,lo).applyQuaternion(q).add(this.lower.position)
          normal.fromBufferAttribute(this.lowerNorm,lo).applyQuaternion(q)
        }else{
          position.fromBufferAttribute(this.pos,hi)
          normal.fromBufferAttribute(this.norm,hi)
        }
        const k=this.start+j*n+i
        // Cubic arcs around the outside of the knee and elbow. Clamp the
        // tangents at the inside crease so a full tuck cannot invert a ring.
        const toward=j<rows/2?1:-1
        const along=j<rows/2?rotated:axis
        span.subVectors(outer,position).multiplyScalar(toward)
        const length=span.length()
        const atEdge=max(0,span.dot(along)),atJoint=max(0,span.dot(middle))
        const smooth=toward*w*(1-w)
        position.lerp(outer,1-w*w*(3-2*w))
          .addScaledVector(along,smooth*w*Math.sqrt(atEdge*length))
          .addScaledVector(middle,-smooth*(1-w)*Math.sqrt(atJoint*length))
          .addScaledVector(edge,bend*w*(1-w)*.019)
        normal.lerp(edge,1-w).normalize()
        this.pos.setXYZ(k,position.x,position.y,position.z)
        this.norm.setXYZ(k,normal.x,normal.y,normal.z)
      }
    }
    for(const attr of [this.pos,this.norm]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(this.start*3,(rows+1)*n*3)
      attr.needsUpdate=true
    }
  }
}
