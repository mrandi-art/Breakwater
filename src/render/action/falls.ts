import * as T from 'three'
import {abs,clamp,cos,max,mix,mixAngle,PI,sin,smooth} from '../../core/math'
import type {Pos} from '../../core/math'
import type {Ragdoll} from '../../sim/action/ragdoll'
import type {Rig} from '../rig'
import {solve} from '../rig'

const right=new T.Vector3(),up=new T.Vector3(),back=new T.Vector3()
const origin=new T.Vector3(),axis=new T.Vector3(),down=new T.Vector3(0,-1,0)
const basis=new T.Matrix4(),torso=new T.Quaternion(),parent=new T.Quaternion(),target=new T.Quaternion()
const inverse=new T.Quaternion(),yaw=new T.Quaternion()
const standing=new T.Quaternion(),local=new T.Quaternion()
const hip=new T.Vector3()
const press=new T.Euler()
const v=(out:T.Vector3,p:Pos)=>out.set(p.x,p.y,p.z)
const vertical=new T.Vector3(0,1,0)

interface BodyRig {
  body:T.Object3D
  limbs:{s:number;arm:T.Object3D;fore:T.Object3D;leg:T.Object3D;shin:T.Object3D;foot:T.Object3D}[]
}

/** Match world-space particle directions to parent-relative bones. Preserve
 * segment lengths and blend back through a low crouch into the live gait. */
function point(bone:T.Object3D,a:Pos,b:Pos,weight:number){
  axis.set(b.x-a.x,b.y-a.y,b.z-a.z).normalize().applyQuaternion(inverse.copy(parent).invert())
  target.setFromUnitVectors(down,axis)
  bone.quaternion.slerp(target,weight)
  // The lower joint is relative to the physical parent, not the partially
  // blended one. Otherwise the elbow can flip mid-way through the rise.
  parent.multiply(target)
}
function pose(rig:BodyRig,f:Ragdoll){
  const {body,limbs}=rig,{actor,sides,blend}=f
  const [l,r]=sides
  const lift=sin(PI*f.rise)
  v(origin,l.hip).lerp(v(axis,r.hip),.5)
  v(right,r.shoulder).sub(v(axis,l.shoulder)).normalize()
  v(up,l.shoulder).lerp(v(axis,r.shoulder),.5).sub(origin).normalize()
  back.crossVectors(right,up).normalize()
  right.crossVectors(up,back).normalize()
  yaw.setFromAxisAngle(vertical,-actor.h)
  inverse.copy(yaw).invert()
  torso.setFromRotationMatrix(basis.makeBasis(right,up,back))
  body.position.y-=.27*lift
  origin.sub(v(axis,actor)).applyQuaternion(inverse)
  origin.set(origin.x/f.width,origin.y/f.height,origin.z/f.width)
  body.position.lerp(origin,blend)
  // Roll onto the supporting knee before extending the legs. Keep the yaw
  // target fixed in world space throughout the transition.
  standing.setFromAxisAngle(vertical,-(f.rise?f.facing:actor.h)).multiply(body.quaternion)
  const upright=f.rise?smooth(0,.76,f.rise):1-blend
  local.copy(torso).slerp(standing,upright)
  body.quaternion.copy(local.premultiply(inverse))
  // Keep the targets stable for the whole interpolation. Adding the
  // crouch before slerp can flip the shortest arc as it crosses 180°.
  body.rotateX(-(back.y>0?.64:.39)*lift*upright)
  for(const [i,q] of limbs.entries()){
    const s=sides[i]
    if(!f.rise){
      parent.copy(torso)
      point(q.leg,s.hip,s.knee,blend)
      point(q.shin,s.knee,s.ankle,blend)
    }
    parent.copy(torso)
    point(q.arm,s.shoulder,s.elbow,blend)
    point(q.fore,s.elbow,s.hand,blend)
    q.arm.rotateX((back.y>0?1.12:.69)*lift*f.rise)
    q.arm.rotateZ(.19*q.s*lift*f.rise)
  }
}

function palm(q:BodyRig['limbs'][number],player:boolean){
  return player?axis.set(0,-.332,0):axis.set(-.02*q.s,-.285,-.097)
}

// The elbows, fingertips and toes sweep beyond the settled joints during
// a rise. Slide the supporting hip away from the nearest face as the limbs
// unfold. All probes use the current pose in actor space, including the
// differing hand offsets and proportions of the two skeletons.
function clearEdges({body,limbs}:BodyRig,f:Ragdoll,player:boolean){
  if(f.age<f.rest-.21)return
  const c=cos(f.actor.h),s=sin(f.actor.h)
  const weight=smooth(f.rest-.21,f.rest,f.age)
  const handRadius=player?.102:.09
  // A wrist can roll under the street even when its particle is at rest.
  // Raise the hand around the shoulder, retaining the original elbow bend.
  for(const q of limbs){
    parent.copy(body.quaternion).multiply(q.arm.quaternion)
    const shoulder=body.position.y+origin.copy(q.arm.position).applyQuaternion(body.quaternion).y
    origin.copy(q.fore.position).applyQuaternion(parent)
    parent.multiply(q.fore.quaternion)
    origin.add(palm(q,player).applyQuaternion(parent))
    const y=handRadius-shoulder
    if(origin.y>=y)continue
    axis.copy(origin).setY(0)
    if(axis.lengthSq()<1e-6)axis.set(q.s,0,-1)
    axis.setLength(Math.sqrt(max(0,origin.lengthSq()-y*y))).y=y
    inverse.copy(body.quaternion).invert()
    target.setFromUnitVectors(origin.applyQuaternion(inverse).normalize(),axis.applyQuaternion(inverse).normalize())
    q.arm.quaternion.premultiply(local.identity().slerp(target,weight))
  }
  f.recoveryFaces(({nx,nz,depth},top)=>{
    // A person lying on top of a car needs to step off it, not slide
    // sideways across the entire roof.
    if(depth>1)return
    const x=c*nx+s*nz,z=c*nz-s*nx,space=(1-depth)/f.width
    let push=0
    function probe(p:T.Vector3,r:number){
      const y=f.actor.y+(body.position.y+p.y)*f.height
      const overlap=r-space-(p.x+body.position.x)*x-(p.z+body.position.z)*z
      push=max(push,overlap*smooth(top+.12,top,y-r))
    }
    for(const q of limbs){
      parent.copy(body.quaternion).multiply(q.arm.quaternion)
      origin.copy(q.arm.position).applyQuaternion(body.quaternion)
      probe(origin,.105)
      origin.add(axis.copy(q.fore.position).applyQuaternion(parent))
      probe(origin,.075)
      parent.multiply(q.fore.quaternion)
      probe(origin.add(palm(q,player).applyQuaternion(parent)),handRadius)
      parent.copy(body.quaternion).multiply(q.leg.quaternion)
      origin.copy(q.leg.position).applyQuaternion(body.quaternion)
      origin.add(axis.copy(q.shin.position).applyQuaternion(parent))
      probe(origin,.092)
      parent.multiply(q.shin.quaternion)
      origin.add(axis.copy(q.foot.position).applyQuaternion(parent))
      parent.multiply(q.foot.quaternion)
      for(const offset of [.011,player?-.137:-.113]){
        probe(axis.set(0,-.04,offset).applyQuaternion(parent).add(origin),.082)
      }
    }
    const shift=Math.min(push,.56)*weight
    body.position.x+=shift*x
    body.position.z+=shift*z
  })
}

export function fallPose(rig:Rig,f:Ragdoll){
  pose(rig,f)
  rig.head.rotation.x+=.24*f.blend+.27*sin(PI*f.rise)
  for(const [i,q] of rig.limbs.entries()){
    if(!f.rise){
      q.foot.rotation.x-=.27*f.blend
      parent.copy(rig.body.quaternion).multiply(q.leg.quaternion).multiply(q.shin.quaternion)
      q.foot.quaternion.slerp(parent.invert(),smooth(f.rest-.21,f.rest,f.age))
      continue
    }
    plant(q,rig.body,f,i,.098)
    if(f.rise<=.74)continue
    // Interpolate the planted ankle, since blending the joint angles can
    // lower the shoe through the floor between two valid poses.
    const planted=smooth(.74,1,f.rise)
    const goal=hip.lerp(axis.set(q.s*.117,.096,-.06*q.s),planted)
      .sub(rig.body.position).applyQuaternion(inverse.copy(rig.body.quaternion).invert())
    solve(q.leg,q.shin,goal,q.foot.position.length(),right.set(q.s*.113,0,-1).applyQuaternion(inverse))
    parent.copy(rig.body.quaternion).multiply(q.leg.quaternion).multiply(q.shin.quaternion)
    q.foot.quaternion.copy(parent).invert()
    q.foot.rotateY(-q.s*.104*planted)
  }
  clearEdges(rig,f,true)
}

function bone(parent:T.Object3D,x:number,y:number,z=0){
  const child=new T.Bone()
  child.position.set(x,y,z)
  parent.add(child)
  return child
}

/** Interpolate the direction of each leg in the horizontal plane. Blending
 * the joint rotations directly can send a prone knee under the pavement or
 * take opposite arcs either side of 180 degrees on consecutive frames. */
function plant(q:BodyRig['limbs'][number],body:T.Object3D,f:Ragdoll,i:number,sole=.08){
  const {hip:pelvis,knee,ankle}=f.sides[i],t=f.rise
  const pull=smooth(0,q.s<0?.68:.57,t)
  hip.copy(q.leg.position).applyQuaternion(body.quaternion).add(body.position)
  const upper=-q.shin.position.y,lower=-q.foot.position.y
  const bend=Math.acos(clamp((hip.y-sole)/(upper+lower)))
  const support=smooth(0,.33,t)*(1-smooth(.39,.86,t))
  const seated=smooth(.05,-.64,back.y)*support
  const footOffset=q.s*.22*sin(PI*t)+.54*seated
  const turn=f.facing-f.actor.h
  function segment(bone:T.Object3D,a:Pos,b:Pos,pitch:number,azimuth:number,floor:number,reach:number){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    const yaw=mixAngle(Math.atan2(dx,-dz)-f.facing,azimuth,pull)+turn
    const slope=mix(dy/max(.001,Math.hypot(dx,dy,dz)),-cos(pitch),pull)
    const y=clamp(max(slope,(floor-hip.y)/reach),-1,1)
    const length=Math.sqrt(1-y*y)
    axis.set(length*sin(yaw),y,-length*cos(yaw))
    hip.addScaledVector(axis,reach)
    axis.applyQuaternion(inverse.copy(parent).invert())
    bone.quaternion.setFromUnitVectors(down,axis)
    parent.multiply(bone.quaternion)
  }
  parent.copy(body.quaternion)
  segment(q.leg,pelvis,knee,bend+footOffset,.2*q.s,.088,upper)
  segment(q.shin,knee,ankle,bend-footOffset,PI+.2*q.s,sole,lower)
  q.foot.quaternion.copy(parent).invert()
  // A person lying on their back sits up on a palm before drawing the
  // second leg underneath.
  if(!seated)return

  const shoulder=axis.copy(q.arm.position).applyQuaternion(body.quaternion).y+body.position.y
  const elbow=Math.acos(clamp((shoulder-.11)/.615,.28,1))
  target.setFromEuler(press.set(-elbow-.06,0,.22*q.s))
  target.premultiply(inverse.copy(body.quaternion).invert())
  const weight=seated*(q.s>0?.46:.9)*smooth(.01,.68,abs(target.dot(q.arm.quaternion)))
  q.arm.quaternion.slerp(target,weight)
  target.setFromEuler(press.set(elbow*1.83,0,-q.s*.1))
  q.fore.quaternion.slerp(target,weight*smooth(.01,.68,abs(target.dot(q.fore.quaternion))))
}

// Rotate a bone until its endpoint matches the solved height. Preserve its
// length and horizontal direction, including the bend of the elbow or knee.
function restJoint(joint:T.Bone,offset:T.Vector3,y:number,weight:number){
  origin.copy(offset).applyQuaternion(joint.quaternion).applyQuaternion(parent)
  axis.copy(origin).setY(0)
  if(axis.lengthSq()<.00001)return origin.y
  axis.setLength(Math.sqrt(max(0,origin.lengthSq()-y*y))).y=y
  const height=mix(origin.y,y,weight)
  inverse.copy(parent).invert()
  target.setFromUnitVectors(origin.applyQuaternion(inverse).normalize(),axis.applyQuaternion(inverse).normalize())
  joint.quaternion.premultiply(local.identity().slerp(target,weight))
  return height
}

/** The crowd normally uses a single instanced stride shader. Only displaced
 * characters borrow a skeleton, using the same clothes, colour and face. */
class LooseWalker {
  readonly mesh:T.SkinnedMesh
  readonly body:T.Bone
  private neck:T.Bone
  private grip:T.Bone
  readonly limbs
  constructor(geometry:T.BufferGeometry,material:T.Material){
    this.mesh=new T.SkinnedMesh(geometry,material)
    this.mesh.name='Fallen pedestrian'
    this.mesh.frustumCulled=false
    this.mesh.castShadow=this.mesh.receiveShadow=true
    this.body=bone(this.mesh,0,.84)
    const bones=[this.body]
    this.limbs=[-1,1].map(s=>{
      const arm=bone(this.body,s*.19,.55)
      const fore=bone(arm,s*.04,-.283,.031)
      const leg=bone(this.body,s*.089,0)
      const shin=bone(leg,0,-.38)
      const foot=bone(shin,0,-.38)
      bones.push(arm,leg,shin,fore)
      return {s,arm,fore,leg,shin,foot}
    })
    for(const q of this.limbs)bones.push(q.foot)
    this.neck=bone(this.body,0,.64)
    this.grip=bone(this.limbs[1].fore,0,-.285,-.097)
    bones.push(this.neck,this.grip)
    this.mesh.bind(new T.Skeleton(bones))
  }
  private rest(f:Ragdoll){
    const {body,neck,grip}=this,{chest,palmX,propEnd}=this.mesh.geometry.userData
    const up=right.copy(vertical).applyQuaternion(inverse.copy(body.quaternion).invert())
    const weight=smooth(.39,.18,f.head.y-f.actor.y)*smooth(.24,.5,f.age)
    // Turn the face clear of the ground, leaving room for the visor and
    // collar. Match the real hand and shoe centres to the resting joints.
    neck.rotation.y=(sin(f.heading-f.actor.h)<0?-1:1)*1.24*weight*smooth(.25,.94,up.z)
    neck.position.set(0,.64,0).addScaledVector(up,.013*weight)
    body.position.y+=max(0,chest-body.position.y)*weight
    for(const [i,q] of this.limbs.entries()){
      const s=f.sides[i],y=f.actor.y
      const shoulder=body.position.y+up.dot(q.arm.position)
      parent.copy(body.quaternion)
      const elbow=shoulder+restJoint(q.arm,q.fore.position,(s.elbow.y-y)/f.height-shoulder,weight)
      parent.multiply(q.arm.quaternion)
      const tip=hip.set(palmX*q.s,-.285,-.097)
      restJoint(q.fore,tip,(s.hand.y-y)/f.height-.016-elbow,weight)
      if(i===1&&propEnd){
        // Release the prop from the right hand. Rotate its narrow axis
        // upright so the whole baton or pistol can lie on its side.
        parent.multiply(q.fore.quaternion)
        axis.copy(vertical).applyQuaternion(inverse.copy(parent).invert())
        target.setFromUnitVectors(origin.set(1,0,0),axis)
        grip.quaternion.slerp(target,weight)
        origin.set(-palmX,-.16,.08).applyQuaternion(target).addScaledVector(axis,-.018)
        origin.x+=palmX
        grip.position.addScaledVector(origin,weight)
      }
      parent.copy(body.quaternion).multiply(q.leg.quaternion)
      const knee=body.position.y+up.dot(q.leg.position)+origin.copy(q.shin.position).applyQuaternion(parent).y
      restJoint(q.shin,q.foot.position,(s.ankle.y-y)/f.height-.005-knee,weight)
    }
  }
  update(f:Ragdoll){
    const a=f.actor
    this.mesh.visible=true
    this.mesh.position.set(a.x,a.y,a.z)
    this.mesh.rotation.y=-a.h
    this.mesh.scale.set(f.width,f.height,f.width)
    // Match poseWalker in people.ts at the hand-off, including the stride
    // phase, asymmetric heel lift and torso lean of the instanced actor.
    const walk=f.walk*(1-smooth(0,.12,f.age))
    const stumble=f.mode==='stumble'?smooth(0,.16,f.age)*(1-f.rise):0
    const lateral=sin(f.heading-a.h)*stumble,forward=cos(f.heading-a.h)*stumble
    const lean=-.066*walk
    this.body.position.set(0,.84-.079*abs(sin(a.stride))*walk-.092*stumble,0)
    this.body.rotation.set(lean-.38*forward,0,-.3*lateral)
    this.neck.rotation.set(0,0,0)
    this.neck.position.set(0,.64,0)
    this.grip.quaternion.identity()
    this.grip.position.set(0,-.285,-.097)
    for(const q of this.limbs){
      const stride=sin(a.stride)*walk*q.s,lift=max(0,-cos(a.stride)*q.s)*walk
      const step=q.s*sin(f.age*14)*stumble
      q.arm.rotation.set(-stride*.55+.67*forward-.41*step,0,.85*stumble*q.s)
      q.fore.rotation.set(.38*walk+.62*stumble,0,0)
      q.leg.rotation.set(stride*.53+lift*.27-lean+.45*stumble+.51*forward+.32*step,0,.32*lateral+.18*stumble*q.s)
      q.shin.rotation.set(-lift*.81-.9*stumble,0,0)
      q.foot.rotation.set(0,0,0)
    }
    if(f.mode==='stumble')return
    pose(this,f)
    if(f.fatal)this.rest(f)
    for(const [i,q] of this.limbs.entries()){
      if(f.rise>0)plant(q,this.body,f,i)
      else{
        parent.copy(this.body.quaternion).multiply(q.leg.quaternion).multiply(q.shin.quaternion)
        const level=smooth(.38,.09,f.sides[i].ankle.y-a.y)*f.blend
        q.foot.quaternion.slerp(parent.invert(),f.fatal?level:max(level,smooth(f.rest-.21,f.rest,f.age)))
      }
    }
    if(!f.fatal)clearEdges(this,f,false)
  }
}

export class CrowdFalls {
  private pool:LooseWalker[]=[]
  private used=0
  private skins=new Map<T.BufferGeometry,T.BufferGeometry>()
  private material=new T.MeshLambertMaterial({vertexColors:true})
  begin(){
    for(let i=0;i<this.used;i++)this.pool[i].mesh.visible=false
    this.used=0
  }
  show(f:Ragdoll,source:T.BufferGeometry,root:T.Group){
    let geometry=this.skins.get(source)
    if(!geometry){
      geometry=source.clone()
      geometry.deleteAttribute('phase')
      const limb=geometry.getAttribute('limb')
      const position=geometry.getAttribute('position')
      const {propStart,propEnd}=geometry.userData
      const indices=new Uint16Array(4*limb.count),weights=new Float32Array(4*limb.count)
      for(let i=0;i<limb.count;i++){
        const id=limb.getX(i)
        const y=position.getY(i)
        const bone=i>=propStart&&i<propEnd?12:id===0&&y>1.48?11:0
        indices[4*i]=bone||(abs(id)===3&&y<.14?(id>0?10:9):id>0?id+4:-id)
        weights[4*i]=1
        if((abs(id)===1||abs(id)===4)&&abs(y-1.107)<.042){
          indices[4*i+1]=(id>0?4:0)+(abs(id)===1?4:1)
          weights[4*i+1]=.5*(1-abs(y-1.107)/.042)
          weights[4*i]-=weights[4*i+1]
        }
      }
      geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
      geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
      this.skins.set(source,geometry)
    }
    let actor=this.pool[this.used++]
    if(!actor){
      actor=new LooseWalker(geometry,this.material)
      this.pool.push(actor)
      root.add(actor.mesh)
    }
    actor.mesh.geometry=geometry
    actor.update(f)
  }
}
