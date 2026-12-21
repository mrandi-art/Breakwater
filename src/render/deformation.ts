import * as T from 'three'
import {fracturedGlass} from './cracks'
import type {Panels} from '../sim/damage'
import type {Model,Vehicle} from '../sim/vehicle'
import {abs,clamp,mix,sign,sin,smooth} from '../core/math'

interface Mould {
  mesh:T.Mesh<T.BufferGeometry>
  source:T.BufferGeometry
  deformed:T.BufferGeometry
}
const sample=new T.Vector3(),base=new T.Vector3(),normal=new T.Vector3()

/** All vehicle meshes use the same original local coordinates including the
 * removable door leaf and number plate. Fold these panels around a protected
 * passenger compartment. Never feed a previously bent vertex into this map. */
export function deformPoint(out:T.Vector3,x:number,y:number,z:number,model:Model,panels:Panels){
  const w=x*2/model.width,l=z*2/model.length
  const a=l<0?0:4
  const along=abs(l),left=panels[a],right=panels[a+1]
  const end=mix(left,right,clamp(.5+w*.5))
  const side=mix(panels[2],panels[3],smooth(-.69,.69,w))
  const height=1-smooth(.708,.989,y/model.height)
  const fold=smooth(.47,.951,along)*height
  const sideBand=smooth(.41,1,abs(w))*(1-smooth(.33,.79,along))
  const amount=end*fold
  const crush=side*sideBand*height
  // The bumper, grille, lenses and plate each have different tessellations.
  // Keep their end face affine so even very thin, overlapping parts stay in
  // the same order. Confine irregular buckling to the bonnet and fenders.
  const ripple=1-smooth(.822,.94,along)
  const crease=sin(z*12.9+y*10.4+x*2.8)+.46*sin(y*24.2-z*5.3)
  const bend=sin(x*8+z*14.5)*.66+sin(z*24.8+y*8.7)*.31
  const pinch=(.031*w*(left+right)+.019*(right-left))*fold
  out.x=x-pinch-sign(x)*crush*(.177+.027*crease)
  out.z=z-sign(z)*amount*(.353+.031*crease*ripple)+.018*crush*bend
  out.y=y+amount*(.067+ripple*(.143+.105*bend+.048*sin(x*4.2)))+.037*crush*crease
  return amount+crush
}
function stamp({source,deformed,mesh}:Mould,c:Vehicle){
  const p=source.getAttribute('position'),n=source.getAttribute('normal')
  const q=deformed.getAttribute('position'),m=deformed.getAttribute('normal')
  const before=source.getAttribute('color'),after=deformed.getAttribute('color')
  const paint=mesh.name==='body'||mesh.name==='door-body'
  const eps=.003
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const strength=deformPoint(base,x,y,z,c.model,c.panels)
    q.setXYZ(i,base.x,base.y,base.z)
    normal.fromBufferAttribute(n,i)
    if(strength>.0001){
      // First order inverse transpose of the deformation gradient. Highlights
      // follow the creases on smooth panels without welding unrelated parts.
      deformPoint(sample,x+eps,y,z,c.model,c.panels)
      const dx=sample.sub(base).dot(normal)/eps
      deformPoint(sample,x,y+eps,z,c.model,c.panels)
      const dy=sample.sub(base).dot(normal)/eps
      deformPoint(sample,x,y,z+eps,c.model,c.panels)
      const dz=sample.sub(base).dot(normal)/eps
      normal.set(2*normal.x-dx,2*normal.y-dy,2*normal.z-dz).normalize()
    }
    m.setXYZ(i,normal.x,normal.y,normal.z)
    if(paint){
      const scrape=1-.44*clamp(strength)*(1+.37*sin(y*55+z*29))
      after.setXYZ(i,before.getX(i)*scrape,before.getY(i)*scrape,before.getZ(i)*scrape)
    }
  }
  q.needsUpdate=m.needsUpdate=true
  if(paint)after.needsUpdate=true
  deformed.computeBoundingSphere()
}

/** Only a visibly damaged close car ever allocates a writable copy. The source
 * geometries are shared among the entire fleet and left untouched. */
export class DamageSkin {
  private parts:Mould[]=[]
  private cracks:T.LineSegments[]=[]
  private clearGlass(){
    for(const crack of this.cracks){
      crack.removeFromParent()
      crack.geometry.dispose()
    }
    this.cracks.length=0
  }
  private panels:Panels|null=null
  private template:T.Group|null=null
  clear(){
    this.clearGlass()
    for(const p of this.parts){
      p.mesh.geometry=p.source
      p.deformed.dispose()
    }
    this.parts.length=0
    this.panels=null
    this.template=null
  }
  sync(c:Vehicle,body:T.Group,plate:T.Mesh){
    if(this.panels===c.panels&&body===this.template)return
    if(body!==this.template)this.clear()
    if(!c.panels.some(n=>n>0)){
      if(this.parts.length)this.clear()
      this.template=body
      this.panels=c.panels
      return
    }
    if(!this.parts.length){
      const collect=(o:T.Object3D)=>{
        // The moving wheel uses local coordinates around the column pivot.
        if(!(o instanceof T.Mesh)||o.name==='Steering wheel')return
        const source=o.geometry as T.BufferGeometry
        const deformed=source.clone()
        o.geometry=deformed
        this.parts.push({mesh:o,source,deformed})
      }
      body.traverse(collect)
      collect(plate)
      this.template=body
    }
    this.clearGlass()
    for(const part of this.parts){
      stamp(part,c)
      if(part.mesh.name==='wind'||part.mesh.name==='door-wind'){
        const crack=fracturedGlass(part.mesh,c)
        if(crack)this.cracks.push(crack)
      }
    }
    this.panels=c.panels
  }
}
