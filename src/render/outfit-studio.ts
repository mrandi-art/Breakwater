import * as T from 'three'
import type {Outfit} from '../sim/outfit'
import {PlayerMesh} from './people'
import type {WorldView} from './view'

const width=384,height=640

/** Render a separate rig through the existing context. The paused game,
 * current camera, reflection maps and player animation remain untouched.
 * Only redraw on a selection or view change. */
export class OutfitStudio {
  private scene=new T.Scene()
  private rig:PlayerMesh
  private camera=new T.PerspectiveCamera(33,width/height,.1,10)
  private target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,samples:4})
  private pixels=new Uint8Array(width*height*4)
  private image=new ImageData(width,height)
  private ctx:CanvasRenderingContext2D
  constructor(private world:WorldView,canvas:HTMLCanvasElement){
    canvas.width=width;canvas.height=height
    this.ctx=canvas.getContext('2d')!
    const rig=this.rig=new PlayerMesh(world.m)
    rig.seated.out.visible=false
    rig.head.rotation.set(.026,-.12,.028)
    for(const q of rig.limbs){
      q.leg.rotation.set(q.s*.095,0,q.s*.097)
      q.shin.rotation.x=-.038
      q.foot.rotation.set(-q.leg.rotation.x+.038,-q.s*.21,-q.s*.097)
      q.arm.rotation.set(-.076,0,q.s*.192)
      q.fore.rotation.set(.224,0,-q.s*.088)
      q.hand.relax()
    }
    rig.fit()
    const sun=new T.DirectionalLight(0xfff3d7,2.02)
    sun.position.set(2,3,-4)
    const rim=new T.DirectionalLight(0x91fffe,2.68)
    rim.position.set(-3,2,3)
    this.scene.add(rig.root,sun,rim,new T.HemisphereLight(0xfffefe,0xc9aca0,1.72))
  }
  show(style:Outfit,angle:number,detail:boolean){
    const {rig,scene,camera,target,world:{renderer:r}}=this
    rig.dress(style)
    rig.root.rotation.y=angle
    camera.position.set(0,detail?1.39:1.16,detail?-2.12:-3.52)
    camera.lookAt(0,detail?1.233:.92,0)
    const old=r.getRenderTarget(),colour=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    try{
      r.setRenderTarget(target)
      r.setClearColor(0,0)
      r.clear()
      r.render(scene,camera)
      r.readRenderTargetPixels(target,0,0,width,height,this.pixels)
    }finally{
      r.setRenderTarget(old)
      r.setClearColor(colour,alpha)
    }
    // WebGL returns the bottom scanline first. CSS flips the display canvas.
    this.image.data.set(this.pixels)
    this.ctx.putImageData(this.image,0,0)
  }
}
