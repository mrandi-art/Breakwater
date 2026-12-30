import { clamp, hypot, max, sign } from './math'
import type { Input } from '../sim/game'
import {equipment} from '../sim/action/loadout'
import type { Sight } from '../sim/action/trace'
import type { Cursor, Gallery } from '../sim/action/gallery'

const buttons=[
  [0,'PadA'],[1,'PadB'],[2,'PadX'],[3,'PadY'],[4,'PadLB'],[5,'PadRB'],
  [6,'PadLT'],[7,'PadRT'],
  [8,'KeyM'],[9,'Escape'],[10,'KeyH'],[11,'KeyB'],[12,'PadUp'],[13,'PadDown'],[14,'PadLeft'],[15,'PadRight']
] as const

export class Controls {
  // Physical state survives a menu transition. A held Start must not toggle every frame.
  private physical=new Set<string>()
  private padHeld=new Set<string>()
  private wasConnected=false
  keys=new Set<string>()
  pressed=new Set<string>()
  drag:number|null=null
  lookX=0;lookY=0;wheel=0
  mouseX=0;mouseY=0
  touchMove:{x:number;y:number;id:number}|null=null
  axisX=0;axisY=0
  padX=0;padY=0;padLookX=0;padLookY=0
  gamepad=false
  touchAim=false
  sight?:Sight
  onActivity=()=>{}
  onCommand=(key:string)=>{}
  onPadLook?:(dx:number,dy:number,dt:number)=>void
  private pointer?:Cursor
  private playing=true
  private mouseLook=false
  private requesting=false
  private captured=false
  onMouseEscape=()=>{}
  // Menus need an ordinary pointer. Remember the player's choice across a
  // menu visit so Resume can capture again during the same user gesture.
  setPlaying(value:boolean) {
    if(value===this.playing)return
    this.playing=value
    this.lookX=this.lookY=0
    this.drag=null
    if(value){
      if(this.mouseLook)this.capture()
    }else{
      this.releaseMouse()
    }
  }
  private releaseMouse(){
    this.captured=false
    if(document.pointerLockElement===this.canvas)document.exitPointerLock()
    for(const key of ['Look','Fire']){this.up(key);this.pressed.delete(key)}
  }
  private capture(){
    if(!this.playing||this.requesting||document.pointerLockElement)return
    this.mouseLook=true
    // Sandboxed embeds and some browsers refuse capture. Relative movement
    // inside the canvas still works there, and the next click can retry.
    if(!this.canvas.requestPointerLock)return
    this.requesting=true
    try {
      // A browser can grant and release the lock before either change
      // event arrives. Both events would then report an unlocked canvas.
      this.canvas.requestPointerLock()?.then(()=>{
        if(this.playing&&this.mouseLook&&document.pointerLockElement===this.canvas)this.captured=true
      },()=>{this.requesting=false})
    }catch{this.requesting=false}
  }
  constructor(readonly canvas:HTMLCanvasElement,private gallery?:Gallery) {
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.key==='Tab'||e.code==='F5'||e.code==='F11'||e.code==='F12')return
      if(e.target instanceof HTMLInputElement&&!['Escape','KeyM','KeyP'].includes(e.code))return
      if(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code))return
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
      if(!e.repeat){
        this.gamepad=false
        if(!this.mouseLook&&/^Key[WASD]$/.test(e.code)&&matchMedia('(pointer:fine)').matches)this.capture()
        this.down(e.code)
      }
    })
    window.addEventListener('keyup',e=>this.up(e.code))
    window.addEventListener('blur',()=>{
      this.mouseLook=false
      this.releaseMouse()
      this.clear()
    })
    document.addEventListener('pointerlockerror',()=>{this.requesting=false})
    document.addEventListener('pointerlockchange',()=>{
      this.requesting=false
      if(document.pointerLockElement===canvas){
        if(this.playing&&this.mouseLook)this.captured=true
        else this.releaseMouse()
      }else if(this.captured){
        // Browser Escape can bypass keydown. Pause releases the pointer
        // but Resume still needs the player's desktop look preference.
        this.releaseMouse()
        this.clear()
        this.onMouseEscape()
      }
    })
    canvas.addEventListener('mousemove',e=>{
      if(!this.playing||!this.mouseLook)return
      this.lookX+=e.movementX*.0048
      this.lookY+=e.movementY*.0048*.72
    })
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    // A second mouse button does not generate another pointerdown.
    canvas.addEventListener('mousedown',e=>{
      if(!this.playing)return
      if(e.button===2)this.down('Look')
      if(e.button===0&&this.has('Look','KeyZ'))this.down('Fire')
    })
    window.addEventListener('mouseup',e=>{
      if(e.button===2){this.up('Look');this.up('Fire')}
      if(e.button===0)this.up('Fire')
    })
    const aim=document.getElementById('aimTouch')
    if(aim)aim.onpointerdown=e=>{
      e.preventDefault()
      this.onActivity();this.gamepad=false;this.touchAim=!this.touchAim
    }
    canvas.addEventListener('pointerdown',e=>{
      this.gamepad=false;this.onActivity()
      if(e.pointerType==='mouse'&&this.playing){
        if(e.button===0||e.button===2)this.capture()
        return
      }
      canvas.setPointerCapture(e.pointerId)
      this.drag=e.pointerId
      this.mouseX=e.clientX;this.mouseY=e.clientY
    })
    canvas.addEventListener('pointermove',e=>{
      if(this.drag!==e.pointerId)return
      const scale=e.pointerType==='touch'?.0062:.0048
      this.lookX+=(e.clientX-this.mouseX)*scale
      this.lookY+=(e.clientY-this.mouseY)*scale*.72
      this.mouseX=e.clientX;this.mouseY=e.clientY
    })
    const release=(e:PointerEvent)=>{
      if(this.drag===e.pointerId)this.drag=null
      this.up('Look')
      this.up('Fire')
    }
    canvas.addEventListener('pointerup',release)
    canvas.addEventListener('pointercancel',release)
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.wheel+=sign(e.deltaY)},{passive:false})
    for(const b of document.querySelectorAll<HTMLElement>('[data-bind]')) {
      const key = b.dataset.bind!
      b.onpointerdown=e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId)
        if(key==='TouchFire'){
          this.mouseX=e.clientX;this.mouseY=e.clientY
          b.onpointermove=p=>{
            if(p.pointerId!==e.pointerId)return
            this.lookX+=(p.clientX-this.mouseX)*.0044
            this.lookY+=(p.clientY-this.mouseY)*.0038
            this.mouseX=p.clientX;this.mouseY=p.clientY
          }
        }
        this.gamepad=false;b.classList.add('held');this.down(key)
      }
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{
        if(key==='TouchFire')b.onpointermove=null
        this.up(key);b.classList.remove('held')
      }
    }
    const stick=document.querySelector<HTMLElement>('#stick')
    if(stick) {
      const knob=stick.firstElementChild as HTMLElement
      const move=(e:PointerEvent)=>{
        const a=this.touchMove
        if(!a||a.id!==e.pointerId)return
        const dx=e.clientX-a.x,dy=e.clientY-a.y
        const scale=max(1,hypot(dx,dy)/35)
        this.axisX=dx/scale/35;this.axisY=-dy/scale/35
        if(document.getElementById('interface')?.classList.contains('driving'))stick.style.setProperty('--wheel-angle',(this.axisX*125)+'deg')
        knob.style.transform='translate('+dx/scale+'px,'+dy/scale+'px)'
      }
      stick.onpointerdown=e=>{
        this.gamepad=false;this.onActivity()
        stick.setPointerCapture(e.pointerId)
        const b=stick.getBoundingClientRect()
        this.touchMove={x:b.left+b.width/2,y:b.top+b.height/2,id:e.pointerId}
        move(e)
      }
      stick.onpointermove=move
      stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
        if(e.pointerId!==this.touchMove?.id)return
        this.axisX=this.axisY=0;this.touchMove=null;knob.style.transform='';stick.style.removeProperty('--wheel-angle')
      }
    }
  }
  down(k:string){
    if(this.keys.has(k))return
    this.onActivity();this.keys.add(k);this.pressed.add(k)
    this.onCommand(k)
  }
  up(k:string){this.keys.delete(k)}
  pointAt(pointer:Cursor,pulse=false){
    if(!this.gallery?.active||this.pressed.has('ArcadePulse'))return
    this.gamepad=false
    this.pointer=pointer
    if(pulse){this.onActivity();this.pressed.add('ArcadePulse')}
  }
  clear(){
    this.pointer=undefined
    this.keys.clear();this.pressed.clear();this.padHeld.clear()
    for(const b of document.querySelectorAll<HTMLElement>('#touch .held'))b.classList.remove('held')
    const knob=document.querySelector<HTMLElement>('#stick i')
    if(knob)knob.style.transform=''
    this.lookX=this.lookY=this.wheel=0
    this.axisX=this.axisY=this.padX=this.padY=0
    this.padLookX=this.padLookY=0
    this.drag=null;this.touchMove=null
    this.touchAim=false
  }
  has(...names:string[]){return names.some(n=>this.keys.has(n)||this.padHeld.has(n))}
  private active(...names:string[]){return names.some(n=>this.keys.has(n)||this.padHeld.has(n)||this.pressed.has(n))}
  take(k:string) {return this.pressed.delete(k)}
  poll(dt:number,driving:boolean) {
    const pad=navigator.getGamepads?.()?.find(p=>p?.connected)
    if(!pad) {
      if(this.wasConnected){
        this.physical.clear();this.padHeld.clear()
        this.padX=this.padY=this.padLookX=this.padLookY=0
        this.wasConnected=this.gamepad=false
      }
      return
    }
    this.wasConnected=true
    const axis=(i:number)=>sign(pad.axes[i]||0)*clamp((Math.abs(pad.axes[i]||0)-.16)/.84)
    this.padX=axis(0)
    this.padY=driving?(pad.buttons[7]?.value??0)-(pad.buttons[6]?.value??0):-axis(1)
    this.padLookX=axis(2);this.padLookY=axis(3)
    if(this.padX||this.padY||this.padLookX||this.padLookY){this.gamepad=true;this.onActivity()}
    if(this.padLookX||this.padLookY)this.onPadLook?.(this.padLookX,this.padLookY,dt)
    if(!this.gallery?.active){
      this.lookX+=this.padLookX*dt*3.9
      this.lookY+=this.padLookY*dt*2.4
    }
    for(const [i,k] of buttons) {
      if(pad.buttons[i]?.pressed){
        if(this.physical.has(k))continue
        this.physical.add(k);this.gamepad=true
        this.onActivity();this.padHeld.add(k);this.pressed.add(k)
        this.onCommand(k)
      }else{
        this.physical.delete(k);this.padHeld.delete(k)
      }
    }
  }
  sample(camera:number,driving:boolean):Input {
    const playing=this.gallery?.active
    const move=(key:string,arrow:string)=>this.active(key)||!playing&&this.active(arrow)
    const steer=Number(move('KeyD','ArrowRight'))-Number(move('KeyA','ArrowLeft'))
    const axis=this.axisY+this.padY
    const handbrake=driving&&this.active('Space','PadA')
    const lift=Number(handbrake)-Number(this.active('ShiftLeft','ShiftRight','PadX'))
    const jump=this.take('Space')||this.take('PadX')
    const interact=this.take('KeyF')||this.take('PadY')
    const recover=this.take('KeyR')
    const action=this.take('KeyE')||this.take('PadRB')
    const cancel=this.take('KeyX')||this.take('PadB')
    if(driving||interact||recover||this.gamepad||playing)this.touchAim=false
    const aim=!driving&&!this.has('KeyB')&&(this.touchAim||this.active('Look','KeyZ','PadLT'))
    // A tap between two expensive frames still contributes one fixed simulation tick.
    const result:Input={
      camera,
      gas:move('KeyW','ArrowUp')?1:clamp(axis),
      brake:move('KeyS','ArrowDown')?1:clamp(-axis),
      steer:clamp(steer+this.axisX+this.padX,-1,1),
      handbrake,lift,
      // Leave the other thumb free for a vault or camera drag.
      sprint:this.active('ShiftLeft','ShiftRight','PadA')||
        !driving&&!!this.touchMove&&hypot(this.axisX,this.axisY)>.953,
      // The Skimmer uses the same one-shot jump edge while riding.
      jump,
      interact,
      action,cancel,
      recover,
      horn:this.active('KeyH'),
      tumble:this.take('KeyG'),
      aim,fire:aim&&this.active('Fire','KeyK','PadRT','TouchFire'),
      sight:aim?this.sight:undefined,
    }
    if(!driving&&!playing){
      for(let k=0;k<equipment.length;k++)if(this.take('Digit'+(k+1))||this.take('Numpad'+(k+1)))result.slot=k
      if(this.take('BracketLeft')||this.take('PadLeft'))result.cycle=-1
      if(this.take('BracketRight')||this.take('PadRight')||this.take('TouchCycle'))result.cycle=1
    }
    if(playing){
      result.gallery={
        dx:this.padLookX+Number(this.active('ArrowRight'))-Number(this.active('ArrowLeft')),
        dy:this.padLookY+Number(this.active('ArrowDown'))-Number(this.active('ArrowUp')),
        pointer:this.pointer,
        pulse:jump||this.take('KeyK')||this.take('PadRT')||this.take('ArcadePulse'),
      }
    }
    this.pointer=undefined
    this.pressed.clear()
    return result
  }
}
