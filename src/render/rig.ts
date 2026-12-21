import * as T from 'three'
import {abs,clamp,max} from '../core/math'

export interface Limb {s:number;arm:T.Group;fore:T.Group;leg:T.Group;shin:T.Group;foot:T.Group}
export interface Rig {root:T.Group;body:T.Group;head:T.Group;limbs:Limb[]}

const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),joint=new T.Vector3(),pole=new T.Vector3(),unit=new T.Vector3()
const first=new T.Quaternion(),second=new T.Quaternion(),inverse=new T.Quaternion()

/** Two-bone solution in torso space. The pole selects the forward knee or outer
 * elbow. Clamp unreachable targets and fall back to a stable bend plane if the
 * joint direction is parallel to the pole. This never scales either bone. */
export function solve(upper:T.Group,lower:T.Group,end:T.Vector3,b:number,guide:T.Vector3,weight=1) {
  const a=lower.position.length()
  axis.subVectors(end,upper.position)
  const t=clamp(axis.length(),abs(a-b)+.001,a+b-.0001)
  if(axis.lengthSq()<1e-10)axis.copy(down)
  else axis.normalize()
  const u=(a*a+t*t-b*b)/(2*t)
  const height=Math.sqrt(max(0,a*a-u*u))
  pole.copy(guide).addScaledVector(axis,-guide.dot(axis))
  if(pole.lengthSq()<1e-9){
    if(abs(axis.z)<.91)pole.set(0,0,-1)
    else pole.set(0,1,0)
    pole.addScaledVector(axis,-pole.dot(axis))
  }
  joint.copy(axis).multiplyScalar(u).addScaledVector(pole.normalize(),height)
  first.setFromUnitVectors(down,unit.copy(joint).normalize())
  second.setFromUnitVectors(down,axis.multiplyScalar(t).sub(joint).normalize())
  second.premultiply(inverse.copy(first).invert())
  if(weight>=1){upper.quaternion.copy(first);lower.quaternion.copy(second)}
  else{upper.quaternion.slerp(first,weight);lower.quaternion.slerp(second,weight)}
}
