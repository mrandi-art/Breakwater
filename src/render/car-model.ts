import * as T from 'three'
import { trafficGeometry } from './vehicle-traffic'
import { accessLayout } from '../sim/access'
import type { CarKind } from '../sim/vehicle'
import { bodyHeight, columnPosition, vehicleShape } from './vehicle-shape'
import type { Door, Sections } from './vehicle-shape'
import { coachwork } from './coachwork'
import { cabin } from './vehicle-cabin'
import { entrances } from './vehicle-doors'
import { fittings } from './vehicle-faces'
import { vehicleWheel } from './vehicle-wheels'
import { vehiclePaint } from './vehicle-finish'
import { plateAtlas } from './registration'
import { Batch } from './mesh'
import type { Materials } from './materials'

export { bodyHeight }

function sections(m:Materials,inside=false):Sections {
  return {
    body:new Batch(m.paint),trim:new Batch(m.detail),glass:new Batch(m.glass),wind:new Batch(m.windshield),
    metal:new Batch(m.metal),chrome:new Batch(m.chrome),cabin:new Batch(inside?m.cockpit:m.interior),lights:new Batch(m.matte),tail:new Batch(m.matte)
  }
}

// Rear privacy film uses vertex alpha on the existing windshield batch.
// Keep the front pane and moving door glass clear for both occupants.
const films=new WeakMap<T.Material,T.Material>()
function privacyFilm(mesh:T.Mesh,back:number){
  const g=mesh.geometry,col=g.attributes.color,p=g.attributes.position
  const rgba=new T.Float32BufferAttribute(new Float32Array(4*p.count),4)
  for(let i=0;i<p.count;i+=4){
    const rear=i===4||i>=8&&p.getZ(i)>=back
    const alpha=rear?(i===4?.69:.84):.38
    for(let j=i;j<i+4;j++)rgba.setXYZW(j,col.getX(j),col.getY(j),col.getZ(j),alpha)
  }
  g.setAttribute('color',rgba)
  const base=mesh.material as T.Material
  let film=films.get(base)
  if(!film){
    film=base.clone()
    film.opacity=1
    film.onBeforeCompile=(shader,renderer)=>{
      base.onBeforeCompile(shader,renderer)
      // Attenuate reflected sky as well as transmitted light on the dark panes.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight*=mix(vec3(1.),vec3(.139,.203,.28),smoothstep(.41,.76,diffuseColor.a));
        #include <opaque_fragment>
      `)
    }
    film.customProgramCacheKey=()=> 'Aureline privacy glass'
    films.set(base,film)
  }
  mesh.material=film
}

// The body geometry is independent of the DOM texture atlas.
export function vehicleBody(m:Materials,kind:CarKind,side=0,inside=false){
  const q=sections(m,inside)
  const door:Door|undefined=side?{side,q:sections(m,inside)}:undefined
  const shape=vehicleShape(kind)
  coachwork(q,shape,door)
  entrances(q,shape,door,inside)
  const wheel=inside?new Batch(m.cockpit):undefined
  cabin(q,shape,wheel)
  fittings(q,shape)
  const group=new T.Group()
  for(const [k,b] of Object.entries(q) as [keyof Sections,Batch][]) {
    const mesh=b.finish(group,{name:k,cast:k!=='wind'&&k!=='lights'&&k!=='tail'&&k!=='chrome'&&k!=='metal'})
    if(mesh&&k==='wind'&&kind==='limo')privacyFilm(mesh,shape.l.back)
  }
  if(wheel){
    const {x,y,z}=columnPosition(kind,shape.l)
    const rim=wheel.finish(group,{name:'Steering wheel'})!
    rim.geometry.translate(-x,-y,-z)
    rim.position.set(x,y,z)
  }
  if(door) {
    const hinge=new T.Group()
    const l=accessLayout(kind)
    hinge.position.set(l.hingeX*side,0,l.front)
    hinge.name='Hinge'
    for(const [name,b] of Object.entries(door.q) as [keyof Sections,Batch][]){
      const mesh=b.finish(hinge,{name:'door-'+name,cast:name!=='wind'&&name!=='chrome'})
      if(mesh)mesh.position.copy(hinge.position).negate()
    }
    group.add(hinge)
  }
  return group
}

export class CarLibrary {
  plate=new T.MeshLambertMaterial({map:plateAtlas(),alphaTest:.275,alphaToCoverage:true,vertexColors:true})
  detailed=new Map<string,T.Group>()
  wheels=new Map<CarKind,T.Group>()
  simple=new Map<CarKind,T.Group>()
  far=new Map<CarKind,T.BufferGeometry>()
  paints=new Map<number,T.MeshPhongMaterial>()
  constructor(public m:Materials) {}
  paint(color:number){
    if(!this.paints.has(color))this.paints.set(color,vehiclePaint(this.m,color))
    return this.paints.get(color)!
  }
  template(kind:CarKind,side=0,inside=false) {
    const key=kind+(inside?'-driver':'')+side
    if(this.detailed.has(key))return this.detailed.get(key)!
    const group=vehicleBody(this.m,kind,side,inside)
    this.detailed.set(key,group)
    if(!this.wheels.has(kind))this.wheels.set(kind,vehicleWheel(this.m,kind))
    if(!this.simple.has(kind))this.simple.set(kind,vehicleWheel(this.m,kind,true))
    return group
  }
  distant(kind:CarKind) {
    if(!this.far.has(kind))this.far.set(kind,trafficGeometry(kind,false))
    return this.far.get(kind)!
  }
}

export function skylineCar(kind:CarKind){
  return trafficGeometry(kind,true)
}
