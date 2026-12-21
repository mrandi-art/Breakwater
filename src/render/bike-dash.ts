import * as T from 'three'
import {renderRearView} from './rear-view'
import {abs,clamp,cos,mix,PI,sin,translate} from '../core/math'
import type {Bike} from '../sim/motorcycles'
import type {QualityControl} from './quality'

/** One real dial, attached to the handlebars, with large strokes so the
 * scale remains legible on a small screen. Update only on indication changes. */
function instrument(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const c=canvas.getContext('2d')!
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  const face=new T.Mesh(new T.CircleGeometry(.065,32),new T.MeshBasicMaterial({map:texture}))
  face.rotation.x=-Math.atan2(1,.8)
  face.name='Instrument cluster'
  let prev=''
  function draw(b:Bike,mph:number){
    const sport=b.kind==='sport'
    const gear=mph===0?'N':b.speed<0?'R':b.gear
    const rev=Math.round(clamp(b.rpm/b.model.redline)*40)
    const key=b.kind+' '+gear+' '+mph+' '+rev
    if(key===prev)return
    prev=key
    const theme=sport?'#8bf5ff':'#ffcd82'
    c.fillStyle=sport?'#112333':'#201d1c'
    c.fillRect(0,0,192,192)
    c.save()
    c.translate(96,96)
    const start=PI*.76,span=1.48*PI
    for(let i=0;i<40;i++){
      c.strokeStyle=i>=rev?'#58615f':i<33?theme:'#ff4b38'
      c.lineWidth=12
      c.beginPath()
      c.arc(0,0,83,start+span*i/40,start+span*(i+.8)/40)
      c.stroke()
    }
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillStyle='#f6f8f0'
    c.font='700 88px "Barlow Condensed"'
    c.fillText(''+mph,0,-9,137)
    c.font='700 20px "Archivo Variable"'
    c.fillStyle=theme
    c.fillText('MPH',0,34)
    c.fillStyle=gear==='N'?'#56ffaf':theme
    c.font='700 37px "Barlow Condensed"'
    c.fillText(''+gear,0,65)
    c.restore()
    texture.needsUpdate=true
  }
  return {face,draw}
}

function glass(side:number,material:T.Material){
  const geometry=new T.CircleGeometry(1,24)
  const uv=geometry.getAttribute('uv')
  // The two mirrors overlap slightly down the middle of a single wide
  // rear view. Reverse horizontal coordinates as in a real reflection.
  for(let i=0;i<uv.count;i++){
    uv.setX(i,.5-side*.18-(uv.getX(i)-.5)*.62)
  }
  const mirror=new T.Mesh(geometry,material)
  mirror.scale.set(.071,.042,1)
  mirror.rotation.set(-.225,-side*.51,0,'YXZ')
  return mirror
}

export class BikeDash {
  private dial=instrument()
  private texture=new T.WebGLRenderTarget(320,104,{type:T.HalfFloatType})
  private material=new T.MeshBasicMaterial({map:this.texture.texture,color:0xd2e4eb})
  private glass=[glass(-1,this.material),glass(1,this.material)]
  private camera=new T.PerspectiveCamera(36,320/104,.149,142)
  private next=0
  private facing=0
  private last?:Bike
  private capture=false
  root=new T.Group()
  constructor(){
    this.root.name='Rider view'
    this.root.add(this.dial.face,...this.glass)
  }
  prepare(b:Bike,parent:T.Group,mph:number,time:number,q:QualityControl){
    const sport=b.kind==='sport'
    if(this.root.parent!==parent){
      parent.add(this.root)
      this.dial.face.position.set(0,(sport?.921:1.023)+.095,.024)
      const grip=b.model.gripPoint
      for(const [i,mirror] of this.glass.entries()){
        const s=i?1:-1
        mirror.position.set(s*(grip.x-.017),sport?1.144:grip.y+.171,-.026)
      }
    }
    this.root.visible=true
    this.dial.draw(b,mph)
    const live=q.level==='balanced'||q.level==='cinematic'
    for(const mirror of this.glass)mirror.visible=live
    this.capture=live&&(time>=this.next||time<this.next-.125||abs(this.facing-b.h)>.082||b!==this.last)
    if(!this.capture)return
    this.last=b
    this.next=time+(q.level==='cinematic'?.05:.091)
    this.facing=b.h
    const eye=translate(b,b.h,-.51,sin(b.lean)*.72)
    this.camera.position.set(eye.x,b.y+mix(1.12,1.375,cos(b.lean)),eye.z)
    this.camera.rotation.set(-.058,-b.h+PI,b.lean*.38,'YXZ')
    this.camera.updateMatrixWorld()
    return this.camera
  }
  hide(){
    this.root.visible=false
    this.capture=false
    this.last=undefined
  }
  render(renderer:T.WebGLRenderer,scene:T.Scene,hide:T.Object3D[]){
    if(!this.capture)return
    this.capture=false
    renderRearView(renderer,scene,this.camera,this.texture,hide)
  }
}
