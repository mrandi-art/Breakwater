import * as T from 'three'
import {cos,sin} from '../../core/math'
import type {Fallen} from '../../sim/action/street-debris'
import type {LightPost,StreetLamp} from '../../world/street'
import type {Game} from '../../sim/game'
import type {Batch} from '../mesh'

const axis=new T.Vector3(),yaw=new T.Matrix4()
export function tipped(matrix:T.Matrix4,f:Fallen){
  axis.set(-cos(f.direction),0,-sin(f.direction))
  return matrix.makeRotationAxis(axis,f.lean).multiply(yaw.makeRotationY(-f.h)).setPosition(f.x,f.y,f.z)
}

// A round proxy is useful for tracing a trajectory. A rectangular news
// box can land on either side or on a corner. Project the actual profile
// onto the downhill axis and preserve the simulation's bounce and slope.
export function supportOffset(f:Fallen,shape:T.BufferGeometry){
  const p=shape.getAttribute('position')
  const dx=sin(f.direction-f.h),dz=-cos(f.direction-f.h)
  let extent=0
  for(let i=0;i<p.count;i++)extent=Math.max(extent,dx*p.getX(i)+dz*p.getZ(i))
  return (extent-f.radius)*sin(f.lean)
}

// The street-name panels share one atlas and draw call. Move only the four
// vertices belonging to a tipped gantry. Keep the original mesh for recovery.
export class StreetLabels {
  readonly first=new Map<LightPost,number>()
  private moved=new Map<LightPost,number>()
  private pose=new T.Matrix4()
  private point=new T.Vector3()
  private up=new T.Vector3(0,1,0)
  private positions?:T.BufferAttribute
  bind(batch:Batch,root:T.Group){
    const mesh=batch.finish(root,{cast:false,receive:false})
    if(!mesh)return
    this.positions=mesh.geometry.getAttribute('position') as T.BufferAttribute
    this.positions.setUsage(T.DynamicDrawUsage)
  }
  update(g:Game,batch:Batch){
    const {fallen}=g.effects.debris,attr=this.positions
    if(!attr||!fallen.size&&!this.moved.size)return
    let dirty=false
    for(const [p,start] of this.first){
      const f=fallen.get(p)
      if(f?.lean===this.moved.get(p))continue
      if(f){
        tipped(this.pose,f)
        this.moved.set(p,f.lean)
      }else this.moved.delete(p)
      for(let i=start;i<start+4;i++){
        const v=this.point.fromArray(batch.pos,i*3)
        if(f)v.set(v.x-p.x,v.y-.14,v.z-p.z).applyAxisAngle(this.up,p.h).applyMatrix4(this.pose)
        attr.setXYZ(i,v.x,v.y,v.z)
      }
      dirty=true
    }
    if(dirty)attr.needsUpdate=true
  }
}

// The light map stores the product of inverse lighting in blue. Divide out
// the two soft circles of each dark lamp, preserving overlapping shop light.
export const outageShader=`
  for(int i=0;i<12;i++){
    if(i>=outageCount)break;
    vec3 lamp=outages[i];
    vec2 d=(vGround.xz-lamp.xy)*lamp.z;
    float r2=dot(d,d);
    if(r2<2.37*2.37){
      float r=sqrt(r2);
      float inv=(r/2.37)*mix(.48,1.,min(1.,r/.87));
      lighting.b=min(1.,max(.015,lighting.b)/max(.015,inv));
    }
  }`

export class Outages {
  // Rebuild the coloured street field only when a lamp actually changes.
  // The small shader list below removes the remaining warm baked pools.
  readonly dark=new Set<StreetLamp>()
  readonly lamps={value:Array.from({length:12},()=>new T.Vector3())}
  private range=new Float32Array(12)
  readonly count={value:0}
  update(g:Game,night:number){
    const slots=this.lamps.value
    this.count.value=0
    if(night<=.001)return false
    let changed=false
    const fallen=g.effects.debris.fallen
    for(const lamp of this.dark)if(!fallen.has(lamp)){
      this.dark.delete(lamp)
      changed=true
    }
    for(const p of g.effects.debris.fallen.keys()){
      if(!('bulb' in p))continue
      if(!this.dark.has(p)){
        this.dark.add(p)
        changed=true
      }
      const dx=p.x-g.p.x,dz=p.z-g.p.z
      const d2=dx*dx+dz*dz
      if(d2>186*186)continue
      // Prefer the nearest outages if a long chase crosses several blocks.
      let i=this.count.value
      while(i>0&&this.range[i-1]>d2){
        if(i<slots.length){
          this.range[i]=this.range[i-1]
          slots[i].copy(slots[i-1])
        }
        i--
      }
      if(i===slots.length)continue
      this.range[i]=d2
      slots[i].set(p.bulb.x,p.bulb.z,1/p.height)
      if(this.count.value<slots.length)this.count.value++
    }
    return changed
  }
}
