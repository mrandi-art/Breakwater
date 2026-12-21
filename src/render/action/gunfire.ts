import * as T from 'three'
import {clamp,cos,dist,max,sin,smooth,TAU} from '../../core/math'
import type {Pulse} from '../../sim/action/combat'
import type {Game} from '../../sim/game'
import type {Rig} from '../rig'
import {solve} from '../rig'
import {HeldItem} from './equipment'

const flinch=new T.Quaternion(),tilt=new T.Vector3()
const goal=new T.Vector3(),pole=new T.Vector3(),inverse=new T.Quaternion()
/** Keep the normal foot solver and layer a two-arm reach over the gait. */
export function focusPose(rig:Rig,g:Game){
  const {body,head,limbs}=rig,{aim,focus,kick}=g.combat
  const {hurt,hurtFrom}=g.combat
  if(hurt>0&&g.hero.grounded&&!g.hero.swimming&&!g.traversal.active){
    const t=.49-hurt,direction=hurtFrom-g.hero.h
    const weight=smooth(0,.083,t)*(1-smooth(.087,.42,t))*(1-.51*focus)
    flinch.setFromAxisAngle(tilt.set(cos(direction),0,sin(direction)),.208*weight)
    body.quaternion.multiply(flinch)
    head.rotation.x-=.127*weight
    flinch.invert()
    for(const q of limbs){
      // The legs keep the normal gait while the upper body recoils.
      q.leg.quaternion.premultiply(flinch)
      q.arm.rotation.z+=q.s*.26*weight
      q.fore.rotation.x+=.49*weight
    }
  }
  if(!focus)return
  const p=aim?.point,h=g.hero
  const pitch=p?clamp(Math.atan2(p.y-h.y-1.36,max(.3,dist(h,p))),-.94,.56):0
  const id=g.combat.kit.item.id
  const long=id==='rifle'||id==='shotgun'||id==='rpg'
  const torso=long?-.273:.194
  body.rotation.x-=(.073-.094*kick)*focus
  body.rotation.y+=torso*focus
  head.rotation.x+=(.065+pitch*.54)*focus
  head.rotation.y-=torso*focus
  inverse.copy(body.quaternion).invert()
  for(const q of limbs){
    const raised=q.s>0
    const reach=(long?(raised?.297:.529):(raised?.52:id==='revolver'?.498:.43))-.086*kick
    const support=raised?0:long?.012-kick*(id==='shotgun'?.046:.022):.063
    const height=(id==='rpg'?.462:long?.41:.455)+reach*sin(pitch)+.056*kick-support
    if(id==='molotov'){
      const t=g.combat.toss/.56
      const swing=smooth(.12,.66,t)
      if(raised)goal.set(.309-.142*swing,.598-.312*swing,-.232-.32*swing)
      else goal.set(-.296,.224,-.328)
    }else goal.set(raised?id==='rpg'?.298:.153:id==='rpg'?.202:long?.142:.078,height,-reach*cos(pitch))
    goal.applyQuaternion(inverse)
    pole.set(q.s*.64,-1,.21).applyQuaternion(inverse)
    solve(q.arm,q.fore,goal,.308,pole,focus)
  }
}

const axis=new T.Vector3(0,1,0),colour=new T.Color()
const dir=new T.Vector3(),at=new T.Vector3(),scale=new T.Vector3(),quat=new T.Quaternion(),matrix=new T.Matrix4()
const spark=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),velocity=new T.Vector3()

/** One bounded batch of short muzzle flashes, dust and droplets. The
 * invisible line-of-sight test never gets drawn across the street. */
export class GunfireView {
  readonly root=new T.Group()
  private held=new HeldItem()
  readonly particles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({toneMapped:false}),224)
  constructor(){
    this.particles.frustumCulled=false
    this.particles.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.particles.name='Muzzle and impact particles'
    this.particles.count=0
    this.root.add(this.particles,this.held.root)
  }
  private particle(point:T.Vector3,alignment:T.Vector3,r:number,length:number,tint:number){
    const n=this.particles.count
    if(n>=this.particles.instanceMatrix.count||r<.001)return
    quat.setFromUnitVectors(axis,dir.copy(alignment).normalize())
    matrix.compose(point,quat,scale.set(r,length,r))
    this.particles.setMatrixAt(n,matrix)
    this.particles.setColorAt(n,colour.setHex(tint))
    this.particles.count++
  }
  private flash(g:Game,e:Pulse,age:number){
    const start=e.gun&&this.held.root.visible&&e.gun===g.combat.kit.item.id?this.held.tip:e.from
    const f=(1-age/.064)*(e.gun==='shotgun'?1.28:e.patrol?.84:1)
    at.set(start.x,start.y,start.z).addScaledVector(forward,e.patrol?.16:.057)
    this.particle(at,forward,.061*f,.089*f,0xfff4cb)
    for(let j=0;j<5;j++){
      const h=j*TAU/5+e.time*3
      velocity.copy(forward).multiplyScalar(.77).addScaledVector(side,.53*cos(h))
      velocity.y+=.5*sin(h)
      spark.copy(at).addScaledVector(velocity,.058*f)
      const size=j%2===0?1:.63
      this.particle(spark,velocity,.025*f,.073*f*size,0xffac45)
    }
  }
  private impact(e:Pulse,age:number){
    const flesh=e.kind==='officer'||e.kind==='pedestrian'||e.kind==='player'
    const t=age/.34
    const fade=1-smooth(.22,1,t)
    const count=flesh?(e.scatter?6:17):e.scatter?2:5
    const seed=e.time*43+e.to.x*.31+e.to.z*.47
    const speed=flesh?1.98:1.53
    for(let j=0;j<count;j++){
      const a=seed+j*2.39996
      const scatter=.58+.42*sin(j*5.26+seed)
      velocity.copy(side).multiplyScalar(cos(a)*scatter*speed)
      velocity.y=sin(a)*scatter*speed+.78
      velocity.addScaledVector(forward,-.29-.68*scatter)
      at.set(e.to.x,e.to.y,e.to.z).addScaledVector(velocity,age+.042)
      at.y-=6.4*age*age
      velocity.y-=12.8*age
      const size=(flesh?.047:.03)*fade*(1.16-.53*scatter)
      const tint=flesh?(j%3===0?0x840e19:j%3===1?0xbe1420:0xe62624):
        e.kind==='car'&&j%2===0?0xffbd61:0xb3a28a
      this.particle(at,velocity,size,size*(1.18+scatter),tint)
    }
  }
  update(rig:Rig,g:Game){
    const batch=this.particles
    batch.count=0
    this.held.update(rig,g)
    for(const e of g.combat.pulses){
      const age=g.time-e.time
      if(age<0||age>=.34)continue
      forward.set(e.to.x-e.from.x,e.to.y-e.from.y,e.to.z-e.from.z).normalize()
      side.set(-forward.z,0,forward.x).normalize()
      if(!e.scatter&&age<.064)this.flash(g,e,age)
      if(e.kind!=='air')this.impact(e,age)
    }
    batch.visible=batch.count>0
    if(batch.visible){
      batch.instanceMatrix.needsUpdate=true
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true
    }
    this.root.visible=batch.visible||this.held.root.visible
  }
}
