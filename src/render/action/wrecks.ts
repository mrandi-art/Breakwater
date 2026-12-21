import * as T from 'three'
import {cos,max,sin,smooth} from '../../core/math'
import type {Vehicle} from '../../sim/vehicle'
import type {CarLibrary} from '../car-model'
import type {Materials} from '../materials'
import {tankBody} from './reinforcements'
import {combustionField} from './combustion'
import {wreckShell} from './wreck-shell'

const capacity=64

// Anchor blistered paint and exposed metal to the shell. The fissures
// keep their shape as the embers gradually cool, even after the gas is gone.
function scorchedMetal(m:Materials){
  const soot=new T.MeshPhongMaterial({vertexColors:true,shininess:12,specular:0x3e362d})
  soot.customProgramCacheKey=()=> 'Cooling wreckage'
  soot.onBeforeCompile=s=>{
    s.uniforms.charClock=m.time
    s.uniforms.cinders={value:combustionField()}
    const varying='varying vec3 shell; varying float age;\n'
    s.vertexShader=varying+'attribute float wrecked; uniform float charClock;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        shell=position;
        age=max(0.,charClock-wrecked);
      `)
    s.fragmentShader=varying+'uniform highp sampler3D cinders;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec4 scorch=texture(cinders,shell*.418);
        vec4 blister=texture(cinders,shell*2.83+scorch.rgb*.16);
        float crust=scorch.r+.39*(blister.g-.5)+.22*(blister.a-.5);
        float oxide=smoothstep(.49,.68,crust);
        diffuseColor.rgb*=mix(vec3(.39,.46,.57),vec3(2.13,1.63,1.29),oxide);
        diffuseColor.rgb+=vec3(.11,.106,.1)*smoothstep(.64,.8,crust);
      `).replace('#include <opaque_fragment>',`
        float residual=1.-smoothstep(2.1,8.97,age+scorch.b*1.41);
        float split=1.-smoothstep(.0,.025,abs(scorch.r+.15*blister.g-.55));
        float exposed=smoothstep(.48,.82,scorch.g+.34*(blister.r-.5));
        float heat=split*exposed*(.78+.22*sin(6.8*age+13.*scorch.b));
        float panel=smoothstep(.14,.53,shell.y)*(1.-smoothstep(.76,2.18,shell.z));
        outgoingLight+=vec3(1.12,.097,.011)*heat*residual*panel;
        #include <opaque_fragment>
      `)
  }
  m.fireLights.receive(soot,true)
  return soot
}

// Deform and blacken a copy of each silhouette only once. Never edit the
// geometry shared by live traffic or bring its lights along with the wreck.
function charred(source:T.BufferGeometry){
  const geo=source.clone()
  geo.deleteAttribute('trafficLights')
  const {position:p,color:c,surfaceId:id}=geo.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const fade=smooth(.31,1.44,y)
    const kink=sin(x*7+z*3)+cos(z*9-y*5)*.63
    p.setXYZ(i,x+.077*kink*fade,max(.012,y*(.94-.23*fade)+fade*.112*kink),z+.095*fade*sin(x*5+z*12))
    const ash=.061+.036*sin(x*5.8-y*2+z*3.9)+.017*cos(y*6-z*14)
    const v=ash*(id?.getX(i)===2?.12:.4+.35*c.getX(i))
    c.setXYZ(i,v*1.24,v*.92,v*.79)
  }
  geo.computeVertexNormals()
  return geo
}

export class Wrecks {
  readonly root=new T.Group()
  private batches=new Map<string,T.InstancedMesh[]>()
  private pose=new T.Matrix4()
  private soot?:T.MeshPhongMaterial
  private detailed=0
  start(){
    this.detailed=0
    for(const group of this.batches.values())for(const batch of group)batch.count=0
  }
  add(c:Vehicle,library:CarLibrary,close=false){
    const kind=c.service==='tank'?'tank':c.kind
    const detail=close&&kind!=='tank'&&this.detailed<3
    if(detail)this.detailed++
    const key=detail?kind+' close':kind
    let group=this.batches.get(key)
    if(!group){
      const templates:T.BufferGeometry[]=[]
      if(kind==='tank'){
        const root=new T.Group()
        tankBody(library.m,root)
        root.traverse(node=>{
          if(node instanceof T.Mesh&&node.material===library.m.detail)templates.push(charred(node.geometry))
        })
      }else if(detail){
        const body=library.template(kind)
        templates.push(wreckShell(body,library.simple.get(kind)!,c.model))
      }else templates.push(charred(library.distant(kind)))
      group=templates.map(geo=>{
        const limit=detail?3:capacity
        geo.setAttribute('wrecked',new T.InstancedBufferAttribute(new Float32Array(limit),1).setUsage(T.DynamicDrawUsage))
        const batch=new T.InstancedMesh(geo,this.soot??=scorchedMetal(library.m),limit)
        batch.name='Wrecked '+key
        batch.count=0
        batch.castShadow=batch.receiveShadow=true
        batch.frustumCulled=false
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        this.root.add(batch)
        return batch
      })
      this.batches.set(key,group)
    }
    this.pose.makeRotationY(-c.h).setPosition(c.x,c.y,c.z)
    for(const batch of group)if(batch.count<batch.instanceMatrix.count){
      batch.geometry.getAttribute('wrecked').setX(batch.count,c.wreckedAt!)
      batch.setMatrixAt(batch.count++,this.pose)
    }
  }
  finish(){
    for(const group of this.batches.values())for(const batch of group){
      batch.visible=batch.count>0
      if(batch.visible){
        batch.instanceMatrix.needsUpdate=true
        batch.geometry.getAttribute('wrecked').needsUpdate=true
      }
    }
  }
}
