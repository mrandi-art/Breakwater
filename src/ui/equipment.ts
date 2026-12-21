import {equipment} from '../sim/action/loadout'
import type {Item} from '../sim/action/loadout'
import type {Controls} from '../core/input'
import type {Game} from '../sim/game'

// Original silhouettes share a view box so the selector stays still as the
// player cycles between the five weapon silhouettes.
const icons:Record<Item,string>={
  revolver:'M14 7h6V5h4v2h9v2h17v6H33v3h-4l-4 5h-4l-2-4h-2l-2 10H6l4-13v-5H7V7zm7 11v3h3l2-3z',
  shotgun:'M2 20l12-6 4-4h36v4H38v4H23l-6 2-2-2-3 5-10 4zM30 7h21v2H30z',
  rifle:'M2 12h12l3-3h11V5h8v4h9v2h9v3h-9v2H34l3 9-7 2-4-10h-4l-2 8h-6l2-9-6 2-8 3z',
  rpg:'M1 8l7 3h30l3-3h6l8 6-8 5h-6l-3-2H26v5h-4v-5h-4l-1 8h-6l1-8H8l-7 3z',
  molotov:'M19 28v-9l5-5v-4h7v4l5 5v9zM26 8c-4-5 4-4 3-8 2 2 3 3 3 5l3-2q-.1 6-9 5zM22 20v4h11v-4z',
}
const svg=(id:Item)=>'<svg viewBox="0 0 56 32" aria-hidden="true"><path fill-rule="evenodd" d="'+icons[id]+'"/></svg>'
export class EquipmentHUD {
  private card=document.createElement('button')
  private strip=document.createElement('div')
  private icon=document.createElement('span')
  private title=document.createElement('strong')
  private count=document.createElement('b')
  private label=document.createElement('small')
  private slot=-1
  private pad=false
  constructor(){
    this.card.id='equipment'
    this.card.hidden=true
    this.card.append(this.icon,this.title,this.count,this.label)
    this.card.onpointerdown=e=>e.preventDefault()
    this.strip.id='equipmentStrip'
    this.strip.hidden=true
    this.strip.innerHTML=equipment.map((e,i)=>'<span>'+svg(e.id)+'<i>'+(i+1)+'</i></span>').join('')
    document.getElementById('info')!.append(this.card)
    document.getElementById('interface')!.append(this.strip)
  }
  draw(g:Game,input:Controls,ready:boolean){
    const kit=g.combat.kit
    this.card.hidden=!ready
    this.strip.hidden=!ready||kit.reveal<=0
    if(!ready)return
    if(this.slot!==kit.slot||this.pad!==input.gamepad){
      this.slot=kit.slot
      this.pad=input.gamepad
      this.card.onclick=()=>{
        input.down('TouchCycle')
        input.up('TouchCycle')
        input.canvas.focus({preventScroll:true})
      }
      this.title.textContent=kit.item.name
      this.card.setAttribute('aria-label',kit.item.name+' · Select next item')
      this.icon.innerHTML=svg(kit.item.id)
      this.strip.classList.toggle('pad',this.pad)
      for(const [i,el] of [...this.strip.children].entries())el.classList.toggle('selected',i===kit.slot)
    }
    const label=!kit.count?'Reloading':this.pad?'D-pad  ←  →':'Equipment   '+(this.slot+1)+' / '+equipment.length
    if(this.label.textContent!==label)this.label.textContent=label
    const count=kit.count+' / '+kit.item.capacity
    if(this.count.textContent!==count)this.count.textContent=count
    this.card.style.setProperty('--stock',String(kit.count?kit.count/kit.item.capacity:kit.refill))
    this.card.classList.toggle('refill',!kit.count)
  }
}
