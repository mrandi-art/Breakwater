import {clamp,dist,hypot,max} from '../core/math'
import type {Game} from '../sim/game'
import {ChartCamera,nearestPin,placePins,type Exclusion,type Pixel} from './chart-layout'
import {destinations,paintPins,type ChartPin} from './chart-pins'

const el=(id:string)=>document.getElementById(id)!
const middle=(a:Pixel,b:Pixel)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5})
const gap=(a:Pixel,b:Pixel)=>hypot(a.x-b.x,a.y-b.y)
const keyPan:Record<string,[number,number]>={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}

/** The pause screen is static. Redraw the chart when a gesture, target or
 * menu setting changes. All pointer coordinates are in CSS pixels. */
export class CityChart {
  readonly camera=new ChartCamera()
  pins:ChartPin[]=[]
  pad=false
  private blocked:Exclusion[]=[]
  private pointers=new Map<number,Pixel>()
  private first:Pixel|null=null
  private drag=false
  private hovered=''
  private readonly tip=el('chartTip')
  private readonly buttons=el('chartTools')
  private readonly home=el('chartHome')
  constructor(private game:Game,private canvas:HTMLCanvasElement,private redraw:()=>void){
    el('chartIn').onclick=()=>this.zoom(1.55)
    el('chartOut').onclick=()=>this.zoom(1/1.55)
    this.home.onclick=()=>this.locate()
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      const delta=e.deltaY*(e.deltaMode===0?1:20)
      if(this.game.jobs.cut.active)return
      this.zoom(Math.exp(-clamp(delta,-230,230)*.003),this.pixel(e))
    },{passive:false})
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0)return
      canvas.setPointerCapture(e.pointerId)
      const p=this.pixel(e)
      if(!this.pointers.size){this.first=p;this.drag=false}
      else this.drag=true
      this.pointers.set(e.pointerId,p)
    })
    canvas.addEventListener('pointermove',e=>this.move(e))
    canvas.addEventListener('pointerup',e=>{
      const prev=this.pointers.get(e.pointerId)
      if(prev&&gap(prev,this.pixel(e))>0)this.move(e)
      this.pointers.delete(e.pointerId)
      if(!this.pointers.size)canvas.classList.remove('dragging')
    })
    canvas.addEventListener('pointercancel',()=>this.release())
    canvas.addEventListener('lostpointercapture',e=>{
      if(this.pointers.has(e.pointerId))this.release()
    })
    canvas.addEventListener('pointerleave',()=>this.hover(null))
    window.addEventListener('blur',()=>this.release())
  }
  private pixel(e:MouseEvent){
    const rect=this.canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  private release(){
    this.drag=true;this.first=null;this.pointers.clear()
    this.canvas.classList.remove('dragging')
  }
  open(){
    this.release()
    this.drag=false
    this.camera.focus()
    this.hovered=''
    this.tip.hidden=true
    this.canvas.style.cursor=''
  }
  private move(e:PointerEvent){
    const p=this.pixel(e),last=this.pointers.get(e.pointerId)
    if(!last){
      if(!this.pointers.size&&e.pointerType==='mouse')this.hover(nearestPin(this.pins,p))
      return
    }
    if(!this.drag&&this.first&&gap(this.first,p)<5)return
    this.drag=true
    if(this.game.jobs.cut.active)return
    this.canvas.classList.add('dragging')
    this.pointers.set(e.pointerId,p)
    const other=[...this.pointers.values()].find(q=>q!==p)
    if(other){
      const ratio=max(6,gap(other,p))/max(6,gap(other,last))
      this.camera.change(ratio,middle(other,last),middle(other,p))
    }else this.camera.change(1,last,p)
    this.changed()
  }
  private changed(){
    this.hovered=''
    this.tip.hidden=true
    this.canvas.style.cursor=''
    this.redraw()
  }
  private zoom(ratio:number,point?:Pixel){
    const v=this.camera
    this.camera.change(ratio,point??{x:v.w*.5,y:v.h*.5})
    this.changed()
  }
  private locate(){
    this.camera.focus(this.camera.factor===1?this.game.p:undefined)
    this.changed()
  }
  panStick(x:number,y:number,dt:number){
    if(this.camera.factor===1||this.game.jobs.cut.active)return
    const step=dt*400
    this.pad=true
    this.camera.change(1,{x:0,y:0},{x:-x*step,y:-y*step})
    this.changed()
  }
  pickCenter(){
    if(this.game.jobs.racing||this.camera.factor===1)return false
    return this.select({x:this.camera.w*.5,y:this.camera.h*.5})
  }
  key(k:string){
    if(this.game.jobs.cut.active)return false
    if(k==='Equal'||k==='NumpadAdd'||k==='PadRB')this.zoom(1.5)
    else if(k==='Minus'||k==='NumpadSubtract'||k==='PadLB')this.zoom(1/1.5)
    else if(k==='Home'||k==='Digit0'||k==='PadY')this.locate()
    else if(k in keyPan&&this.camera.factor>1){
      const [x,y]=keyPan[k]
      this.camera.change(1,{x:0,y:0},{x:x*84,y:y*84})
      this.changed()
    }else return false
    return true
  }
  pick(x:number,y:number){
    if(this.drag||this.pointers.size)return false
    if(this.game.jobs.racing)return true
    const rect=this.canvas.getBoundingClientRect()
    return this.select({x:x-rect.left,y:y-rect.top})
  }
  private select(p:Pixel){
    const g=this.game
    const pin=nearestPin(this.pins,p)
    if(pin)pin.anchor.choose()
    else{
      const s=g.city.roads.nearest(this.camera.world(p))
      g.jobs.customRoute({x:s.x,z:s.z,name:s.road.name})
    }
    return true
  }
  private hover(pin:ChartPin|null){
    const name=pin?.anchor.key??''
    if(name===this.hovered)return
    this.hovered=name
    this.canvas.style.cursor=pin?'pointer':''
    this.redraw()
  }
  layout(w:number,h:number){
    const v=this.camera
    v.resize(w,h)
    this.buttons.hidden=this.game.jobs.cut.active
    if(this.buttons.hidden){this.pins=[];this.tip.hidden=true;return}
    const overview=v.factor===1
    this.home.classList.toggle('overview',!overview)
    const label=overview?'Zoom to your position':'Show the whole city'
    this.home.title=label
    this.home.setAttribute('aria-label',label)
    this.canvas.classList.toggle('zoomed',!overview)
    el('chartOut').setAttribute('aria-disabled',String(overview))
    el('chartIn').setAttribute('aria-disabled',String(v.factor===7))
    const base=this.canvas.getBoundingClientRect()
    const blocked=this.blocked=[this.buttons,el('mapHelp')].filter(node=>node.getClientRects().length).map(node=>{
      const b=node.getBoundingClientRect()
      return {x:b.x-base.x-4,y:b.y-base.y-4,w:b.width+8,h:b.height+8}
    })
    this.pins=placePins(destinations(this.game,v),v.project(this.game.p),w,h,blocked)
  }
  labelFits(p:Pixel,w:number,h:number){
    if(p.x-w<4||p.y-h<4||p.x+w>this.camera.w-4||p.y+h>this.camera.h-4)return false
    if(this.blocked.some(b=>p.x+w>b.x&&p.x-w<b.x+b.w&&p.y+h>b.y&&p.y-h<b.y+b.h))return false
    if(this.pins.some(b=>Math.abs(b.x-p.x)<w+b.radius&&Math.abs(b.y-p.y)<h+b.radius))return false
    const player=this.camera.project(this.game.p)
    return Math.abs(player.x-p.x)>w+13||Math.abs(player.y-p.y)>h+13
  }
  /** A street name is printed between two intersections. Skip text where
   * it would sit under the player, a destination or a map control. */
  streets(c:CanvasRenderingContext2D){
    const v=this.camera
    if(v.zoom<.85)return
    const drawn=new Map<string,Pixel[]>()
    const size=clamp(v.zoom*9,10,13)
    c.save()
    c.font='600 '+size+'px "Archivo Variable",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle='#10262f';c.strokeStyle='#bdc9c9';c.lineWidth=2.4;c.lineJoin='round'
    for(const r of this.game.city.roads.roads){
      const p=v.project(r)
      if(p.x<0||p.y<0||p.x>v.w||p.y>v.h)continue
      const fw=c.measureText(r.name).width/2+5,fh=size*.54+2
      if(fw>(r.len/2-8)*v.zoom)continue
      const x=r.vertical?fh:fw,y=r.vertical?fw:fh
      if(!this.labelFits(p,x,y))continue
      const same=drawn.get(r.name)??[]
      if(same.some(a=>gap(a,p)<290))continue
      same.push(p);drawn.set(r.name,same)
      c.save()
      c.translate(p.x,p.y)
      if(r.vertical)c.rotate(-Math.PI/2)
      c.strokeText(r.name,0,0);c.fillText(r.name,0,0)
      c.restore()
    }
    c.restore()
  }
  paint(c:CanvasRenderingContext2D){
    const v=this.camera
    const reticle=this.pad&&v.factor>1&&!this.game.jobs.racing
    const center={x:v.w*.5,y:v.h*.5}
    const pin=reticle?nearestPin(this.pins,center):this.pins.find(p=>p.anchor.key===this.hovered)??null
    if(!this.game.jobs.cut.active&&v.w>460&&v.h>240){
      const length=[500,250,100,50,25,10].find(n=>n*v.zoom<=v.w*.16&&n*v.zoom<112)??10
      const x=19,y=21,end=x+length*v.zoom
      if(this.labelFits({x:(x+end)*.5,y:26},length*v.zoom*.5+6,18)){
        c.save()
        c.lineJoin='round';c.lineCap='round'
        c.beginPath();c.moveTo(x,y-4);c.lineTo(x,y);c.lineTo(end,y);c.lineTo(end,y-4)
        c.strokeStyle='#0a1a23aa';c.lineWidth=4;c.stroke()
        c.strokeStyle='#deeff2';c.lineWidth=1.7;c.stroke()
        c.font='600 11px "Archivo Variable", sans-serif'
        c.textBaseline='top';c.textAlign='left';c.fillStyle='#e0f0f0'
        c.strokeStyle='#132a32';c.lineWidth=2.4
        c.strokeText(length+' m',x,y+5);c.fillText(length+' m',x,y+5)
        c.restore()
      }
    }
    paintPins(c,this.pins,pin)
    if(reticle){
      c.save();c.translate(center.x,center.y)
      c.beginPath()
      for(let i=0;i<4;i++){
        c.moveTo(0,8);c.lineTo(0,15);c.rotate(Math.PI/2)
      }
      c.lineCap='round';c.strokeStyle='#12252f';c.lineWidth=4;c.stroke()
      c.strokeStyle='#fff9e4';c.lineWidth=2;c.stroke();c.restore()
    }
    this.tip.hidden=!pin
    if(pin){
      const p=this.camera.world(pin.anchor),m=dist(this.game.p,p)
      this.tip.textContent=pin.anchor.label+' · '+(m<1000?Math.round(m)+' m':(m*.001).toFixed(1)+' km')
      const w=this.tip.offsetWidth,h=this.tip.offsetHeight
      this.tip.style.left=clamp(pin.x-w/2,5,this.camera.w-w-5)+'px'
      this.tip.style.top=(pin.y>h+24?pin.y-h-18:pin.y+18)+'px'
    }
  }
}
