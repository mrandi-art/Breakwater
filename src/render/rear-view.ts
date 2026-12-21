import * as T from 'three'

// Both road and motorcycle mirrors borrow the main renderer. Do not update
// shadow maps, sample the screen being filled or expose the player's face.
export function renderRearView(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,target:T.WebGLRenderTarget,hide:T.Object3D[]){
  const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
  const visibility=hide.map(o=>o.visible)
  try{
    for(const o of hide)o.visible=false
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
  }finally{
    renderer.setRenderTarget(previous)
    renderer.shadowMap.autoUpdate=shadows
    hide.forEach((o,i)=>o.visible=visibility[i])
  }
}
