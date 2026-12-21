import './gallery.css'
import {ceil,max,round} from '../core/math'
import type {Controls} from '../core/input'
import {arcadePoint,board} from '../sim/action/gallery'
import type {Game} from '../sim/game'
import {GalleryDisplay} from '../render/action/gallery'

const el=(id:string)=>document.getElementById(id)!
const set=(id:string,text:string)=>{
  const node=el(id)
  if(node.textContent!==text)node.textContent=text
}
const points=(v:number)=>v.toLocaleString('en-US')

export class GalleryHUD {
  private route=document.createElement('button')
  private root=document.createElement('section')
  private canvas:HTMLCanvasElement
  private display?:GalleryDisplay
  constructor(private game:Game,private controls:Controls,pause:(v:boolean)=>void){
    this.route.id='arcadeRoute'
    this.route.innerHTML='<span>★</span> Star Arcade · Lido Pier'
    this.route.onclick=()=>{
      game.jobs.customRoute({...arcadePoint})
      pause(false)
    }
    el('garageRoute').after(this.route)
    this.root.id='arcade'
    this.root.hidden=true
    this.root.setAttribute('aria-label','Prism Tide at Star Arcade')
    this.root.innerHTML=`
      <div class="cabinet">
        <div class="arcadeTop">
          <div class="arcadeLogo">Prism Tide<small>★ STAR ARCADE ★</small></div>
          <div class="arcadeLine">
            <div><small>Score</small><b id="arcadeScore"></b></div>
            <div><small>Streak</small><b id="arcadeChain"></b></div>
            <div><small>Time</small><b id="arcadeClock"></b></div>
          </div>
        </div>
        <div class="arcadeGlass">
          <canvas id="arcadeBoard" aria-label="Moving stars above two rows of fish and shells"></canvas>
          <div class="arcadeSplash" id="arcadeReady" role="status" hidden>
            <small>Hit the moving lights</small>
            <strong id="arcadeCount"></strong>
            <p>Stars score double. Chain hits for up to 4×.</p>
          </div>
          <div class="arcadeSplash" id="arcadeResult" role="status" hidden>
            <small id="arcadeRank"></small>
            <strong id="arcadeTotal"></strong>
            <p id="arcadeStats"></p>
            <button id="arcadeReplay"></button>
          </div>
          <div class="arcadeChainTime"><i></i></div>
        </div>
        <div class="arcadeControls">
          <button id="arcadeExit"></button>
          <span id="arcadeGuide"></span>
          <button id="arcadePause"></button>
        </div>
      </div>`
    el('interface').append(this.root)
    const canvas=this.canvas=el('arcadeBoard') as HTMLCanvasElement
    const point=(e:PointerEvent,fire:boolean)=>{
      if(!e.isPrimary||game.gallery.phase==='result')return
      const b=canvas.getBoundingClientRect()
      controls.pointAt({x:(e.clientX-b.left)*board.w/b.width,y:(e.clientY-b.top)*board.h/b.height},fire)
    }
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onpointerdown=e=>{
      e.preventDefault()
      if(e.button===0)point(e,true)
    }
    canvas.onpointermove=e=>point(e,false)
    for(const [button,key] of [['arcadeReplay','KeyE'],['arcadeExit','KeyX']]){
      el(button).onclick=()=>{
        controls.down(key);controls.up(key)
        controls.canvas.focus({preventScroll:true})
      }
    }
    el('arcadePause').onclick=()=>pause(true)
  }
  refresh(){
    this.route.hidden=this.game.jobs.busy||this.game.gallery.active
  }
  guide(touch:boolean){
    const pad=this.controls.gamepad
    return [
      ['Aim',pad?'Right stick':touch?'Tap a light':'Mouse / arrows'],
      ['Light pulse',pad?'RT':touch?'Tap':'Click / K'],
      ['Play again',pad?'RB':touch?'Play again':'E'],
      ['Leave the arcade',pad?'B / left stick':touch?'Leave':'X / W A S D'],
      ['Stars','200 points'],['Fish and shells','100 points'],
      ['Chain hits within 2.5 seconds','Up to 4×'],
    ]
  }
  draw(touch:boolean){
    const a=this.game.gallery,pad=this.controls.gamepad
    if(!a.active){
      if(this.display){
        this.root.hidden=true
        el('interface').classList.remove('inArcade')
        this.display=undefined
        this.canvas.width=this.canvas.height=1
      }
      return false
    }
    if(!this.display){
      this.root.hidden=false
      el('interface').classList.add('inArcade')
      this.display=new GalleryDisplay(this.canvas)
    }
    const ready=a.phase==='ready',done=a.phase==='result'
    el('arcadeReady').hidden=!ready
    el('arcadeResult').hidden=!done
    if(ready)set('arcadeCount',String(ceil(-a.elapsed-1e-8)))
    if(done){
      set('arcadeRank',a.newBest?'New best':'Time’s up')
      set('arcadeTotal',points(a.score))
      set('arcadeStats',a.hits+' hits   ·   '+round(100*a.hits/max(1,a.shots))+'% accuracy   ·   Best streak '+a.longest)
      set('arcadeReplay',pad?'RB   Play again':touch?'Play again':'E   Play again')
    }
    set('arcadeScore',points(a.score))
    set('arcadeClock',String(ceil(a.remaining-1e-8))+'s')
    el('arcadeClock').classList.toggle('low',a.remaining<5.01)
    set('arcadeChain',a.streak+'  /  ×'+a.multiplier)
    const bar=this.root.querySelector<HTMLElement>('.arcadeChainTime i')!
    bar.style.transform='scaleX('+a.chain/board.chain+')'
    set('arcadeExit',pad?'B   Leave':touch?'Leave':'X   Leave')
    set('arcadePause',pad?'Start   Pause':touch?'Pause':'Esc   Pause')
    set('arcadeGuide',done?'Session best   ·   '+points(a.best):pad?'Right stick to aim   ·   RT to pulse':
      touch?'Tap a light to pulse':'Click a light   ·   Or aim with arrows and press K')
    this.display.draw(a,touch)
    return true
  }
}
