import * as T from 'three'
import { distSq, min } from '../core/math'
import type { Point } from '../core/math'

export const qualityNames=['economy','performance','balanced','cinematic'] as const
export type Quality = typeof qualityNames[number]
export type Preference = Quality | 'auto'
export const preferences:Preference[]=['auto',...qualityNames]

export interface QualitySettings {
  resolution:number
  shadowSize:number
  detailRadius:number
  treeNear:number
  treeFar:number
  carNear:number
  carFar:number
  peopleFar:number
  skyline:number
  filter:number
  reflection:number
}
const table:Record<Quality,QualitySettings>={
  economy:{resolution:520,shadowSize:0,detailRadius:70,treeNear:27,treeFar:152,carNear:7,carFar:108,peopleFar:46,skyline:253,filter:1,reflection:30},
  // 1600px maximum drawing-buffer dimension targets the phone's native
  // 1600x720 landscape panel. Existing distance-based building/tree LOD
  // keeps distant geometry cheaper; FrameBudget can still step down if needed.
  performance:{resolution:1600,shadowSize:512,detailRadius:70,treeNear:32,treeFar:150,carNear:8,carFar:112,peopleFar:55,skyline:300,filter:1,reflection:120},
  balanced:{resolution:1550,shadowSize:1536,detailRadius:126,treeNear:64,treeFar:273,carNear:15,carFar:174,peopleFar:96,skyline:501,filter:4,reflection:42},
  cinematic:{resolution:2240,shadowSize:2048,detailRadius:166,treeNear:86,treeFar:340,carNear:20,carFar:210,peopleFar:135,skyline:650,filter:8,reflection:22},
}
export function useAntialiasing() {
  const pref=getPreference()
  if(pref==='economy'||(pref==='auto'&&matchMedia('(pointer:coarse)').matches))return false
  if(pref!=='auto')return true
  // Context creation attributes are immutable. Query this once before creating the renderer.
  const gl=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'})
  if(!gl)return false
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const isSoftware=!!ext&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !isSoftware
}
function getPreference() {
  let q=new URLSearchParams(location.search).get('quality')
  try { q??=localStorage.getItem('breakwater.quality') } catch {}
  return preferences.includes(q as Preference)?q as Preference:'auto'
}
/** Use a few stable resolutions so target allocation is rare. A single startup
 * hitch, a slow tab change or a frame-capped 30 Hz device should not trigger
 * progressive downgrades. Keep the HUD at native CSS resolution throughout. */
export class FrameBudget {
  private count=0
  private slow=0
  private elapsed=0
  private cooldown=1
  private steady=0
  scale=1
  private resized(scale:number,cooldown:number){
    this.count=this.elapsed=this.slow=this.steady=0
    this.cooldown=cooldown
    this.scale=scale
    return 'resize' as const
  }
  reset(){this.resized(1,1)}
  sample(dt:number,canDrop:boolean){
    if(dt<=0||dt>.2||!canDrop)return
    if(this.cooldown>0){this.cooldown-=dt;return}
    this.count++
    if(dt>.034)this.slow++
    this.elapsed+=min(dt,.125)
    if(this.elapsed<1.8||this.count<16)return
    const fps=this.count/this.elapsed,share=this.slow/this.count
    this.elapsed=this.count=this.slow=0
    if(fps<28&&share>.27){
      this.steady=0
      // A severe slowdown usually needs a cheaper light and shadow path.
      if(fps<15||this.scale<=.74)return 'preset' as const
      return this.resized(this.scale>.9?.86:.74,.75)
    }
    this.steady=fps>52&&share<.05?this.steady+1:0
    if(this.steady>=3&&this.scale<1)return this.resized(this.scale<.8?.86:1,1)
  }
}

export class QualityControl {
  preference=getPreference()
  level:Quality
  settings:QualitySettings
  automatic:Quality
  standby=false
  software=false
  frustum=new T.Frustum()
  private mirror=new T.Frustum()
  private rear=false
  private matrix=new T.Matrix4()
  private sphere=new T.Sphere()
  private target:Point={x:0,z:0}
  readonly budget=new FrameBudget()
  constructor(renderer:T.WebGLRenderer) {
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    this.software=!!ext&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
    this.automatic=this.software?'economy':matchMedia('(pointer:coarse)').matches?'performance':'cinematic'
    this.standby=this.software&&this.preference==='auto'
    this.level=this.preference==='auto'?this.automatic:this.preference
    // No shader variant switch when a software-rendered player starts moving.
    this.settings=this.standby?{...table.balanced,shadowSize:0,filter:1}:table[this.level]
  }
  set(preference:Preference) {
    this.standby=false
    this.preference=preference
    try { localStorage.setItem('breakwater.quality',preference) } catch {}
    this.switch(preference==='auto'?this.automatic:preference)
  }
  switch(level:Quality) {
    this.level=level
    this.settings=table[level]
    this.budget.reset()
  }
  samples(dt:number) {
    // Keep the mobile performance preset at its native-resolution target.
    // Mobile GPU load is reduced through cheaper shadows, shorter LOD ranges,
    // and lower texture filtering rather than dynamic resolution scaling.
    if(this.preference!=='auto'||this.software||matchMedia('(pointer:coarse)').matches)return
    const i=qualityNames.indexOf(this.level)
    const action=this.budget.sample(dt,i>0)
    if(action==='preset')this.switch(qualityNames[i-1])
    return action
  }
  startFrame(camera:T.Camera,p:Point,rear?:T.Camera) {
    this.rear=!!rear
    if(rear)this.mirror.setFromProjectionMatrix(this.matrix.multiplyMatrices(rear.projectionMatrix,rear.matrixWorldInverse))
    this.target=p
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  visible(p:Point,y:number,r:number,near=0) {
    if(near>0&&distSq(p,this.target)<near*near)return true
    this.sphere.center.set(p.x,y,p.z)
    this.sphere.radius=r
    return this.frustum.intersectsSphere(this.sphere)||this.rear&&this.mirror.intersectsSphere(this.sphere)
  }
  get cheap() {return this.level==='economy'}
}
