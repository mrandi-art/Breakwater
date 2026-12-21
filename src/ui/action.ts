import './action.css'
import {angle,bearing,clamp,PI} from '../core/math'
import type {Controls} from '../core/input'
import type {Game} from '../sim/game'
import {EquipmentHUD} from './equipment'
import {onFoot} from '../sim/action/combat'

const part=(id:string)=>document.getElementById(id)!

/** Screen-space cues share the simulation clock, including during replays. */
export class ActionHUD {
  private equipment=new EquipmentHUD()
  private focus=document.createElement('div')
  private dial=document.createElement('div')
  private warning=document.createElement('div')
  private cells:HTMLElement[]=[]
  private meter:HTMLElement
  constructor(){
    this.focus.id='pulseFocus'
    this.focus.innerHTML='<svg viewBox="-24 -24 48 48" aria-label="Reticle">'+
      '<circle r="2.1"/><path d="M0 -16v6 M0 16v-6 M-16 0h6 M16 0h-6"/>'+
      '<path class="confirm" d="M-9 -9l5 5 M9 9l-5 -5 M-9 9l5 -5 M9 -9l-5 5"/></svg>'+
      '<div>'+('<i></i>'.repeat(6))+'</div>'
    this.cells=Array.from(this.focus.querySelectorAll('i'))
    this.dial.id='pulseDirection'
    this.dial.innerHTML='<svg viewBox="0 0 110 110" aria-hidden="true"><path d="M29 14Q55 -1 81 14L55 9Z"/><path d="M49 16h12l-6 7Z"/></svg>'
    this.warning.id='pulseWarning'
    this.warning.innerHTML='<b></b><span><i></i></span>'
    this.meter=this.warning.querySelector('i')!
    this.warning.hidden=this.focus.hidden=this.dial.hidden=true
    part('interface').append(this.focus,this.dial,this.warning)
  }
  draw(g:Game,input:Controls,yaw:number){
    const c=g.combat,w=c.warning
    const aiming=!!c.aim
    this.focus.hidden=!aiming
    if(aiming){
      this.focus.classList.toggle('tag',c.aim?.kind==='officer')
      this.focus.classList.toggle('confirm',c.hit>0)
      this.focus.classList.toggle('empty',c.charge===0)
      this.focus.style.setProperty('--kick',String(c.kick))
      for(let i=0;i<this.cells.length;i++)this.cells[i].classList.toggle('on',i*c.kit.item.capacity<c.charge*6)
      this.focus.dataset.item=c.kit.item.id
    }
    const lock=g.law.tanks.warning,shot=g.effects.flights.find(f=>f.type==='tank')
    const source=lock?.unit.car??shot?.source??w?.officer
    this.warning.hidden=!source
    this.warning.classList.toggle('tank',!!lock||!!shot)
    if(source)this.warning.firstElementChild!.textContent=lock?'Tank fire':shot?'Incoming':w?.attack==='baton'?'Baton':'Gunfire'
    this.dial.hidden=!source&&c.hurt<=0
    if(!this.dial.hidden){
      const direction=source?bearing(g.p,source):c.hurtFrom
      const progress=lock?clamp((g.time-lock.at)/lock.span):w?clamp(w.elapsed/w.duration):1
      this.meter.style.transform='scaleX('+progress+')'
      const turn=angle(direction-yaw-(input.has('KeyB')?PI:0))
      this.dial.style.transform='translate(-50%,-50%) rotate('+turn+'rad)'
      this.dial.style.opacity=String(source ? .68+.32*progress : clamp(c.hurt*4))
    }
    const ready=onFoot(g)&&!g.hotel.upstairs(g)&&!c.defeated
    this.equipment.draw(g,input,ready)
    if(!ready&&(g.hero.swimming||g.driving||g.access||g.falls.has(g.hero)||g.jobs.busy||g.wheel.active))input.touchAim=false
    const touch=ready&&input.touchAim
    const toggle=part('aimTouch')
    toggle.hidden=!ready
    if(toggle.getAttribute('aria-pressed')!==String(touch)){
      toggle.setAttribute('aria-pressed',String(touch))
      toggle.textContent=touch?'Lower':'Aim'
    }
    part('fireTouch').hidden=!touch
    part('sprint').hidden=!!g.roadVehicle||touch
    if(aiming){
      part('hints').hidden=part('prompt').hidden=true
      part('objective').hidden=true
    }
  }
}
