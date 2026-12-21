import * as T from 'three'
import {WetGlass} from './wet-glass'

// Share the existing rear capture with both pieces of door glass. Each
// curved insert sees its own side of the road, with a small centre overlap.
// Retain the normal city coating everywhere else in the chrome batch.
function mirrorFinish(base:T.MeshPhongMaterial,rear:{value:T.Texture|null}){
  const m=base.clone()
  m.customProgramCacheKey=()=>base.customProgramCacheKey()+' door mirrors'
  m.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer)
    shader.uniforms.wingRear=rear
    const varying='varying vec2 vWing;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vWing=uv;
    `)
    shader.fragmentShader=varying+'uniform sampler2D wingRear;\n'
      +shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(vWing.y<-.5){
          float side=sign(vWing.x);
          vec2 p=vWing-vec2(side,-1.5);
          float r=dot(p,p);
          vec2 glass=p*(.935+.22*r);
          vec2 sampleAt=vec2(.5-.204*side-.456*glass.x,.49+.90*glass.y);
          vec3 road=texture2D(wingRear,sampleAt).rgb;
          outgoingLight=road*vec3(.89,.96,1.)*(1.-.32*r)+vec3(.006,.01,.014)*r;
        }
        #include <opaque_fragment>
      `)
  }
  return m
}

// The exterior cube map includes facades behind the driver. It should
// never compete with road signs through the driver's own windscreen.
// Swap the material only for the main draw. The same mesh may be used
// by an external view, a passenger door or a pooled car on the next draw.
export class InteriorGlass {
  private tint=new T.MeshBasicMaterial({color:0x72a3b4,transparent:true,opacity:.045,depthWrite:false,side:T.DoubleSide})
  private saved=new Map<T.Mesh,T.Material|T.Material[]>()
  private rear={value:null as T.Texture|null}
  private finishes=new WeakMap<T.MeshPhongMaterial,T.MeshPhongMaterial>()
  private wet?:WetGlass
  private paneMaterial=this.tint
  constructor(){this.tint.forceSinglePass=true}
  weather(amount:number,night:number,time:number,speed:number){
    this.paneMaterial=amount>.01?(this.wet??=new WetGlass(this.tint)).update(amount,night,time,speed):this.tint
  }
  enter(body:T.Group,rear?:T.Texture){
    for(const name of ['wind','door-wind']){
      const pane=body.getObjectByName(name)
      if(pane instanceof T.Mesh){
        this.saved.set(pane,pane.material)
        pane.material=this.paneMaterial
      }
    }
    if(!rear)return
    this.rear.value=rear
    for(const name of ['chrome','door-chrome']){
      const trim=body.getObjectByName(name)
      if(!(trim instanceof T.Mesh&&trim.material instanceof T.MeshPhongMaterial))continue
      const base=trim.material
      this.saved.set(trim,base)
      let finish=this.finishes.get(base)
      if(!finish){
        finish=mirrorFinish(base,this.rear)
        this.finishes.set(base,finish)
      }
      trim.material=finish
    }
  }
  restore(){
    this.rear.value=null
    for(const [pane,material] of this.saved)pane.material=material
    this.saved.clear()
  }
}
