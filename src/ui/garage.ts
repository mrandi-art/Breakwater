import {clamp,mod,round} from '../core/math'
import {stopping} from '../sim/tuning'
import {shopTabs} from '../sim/garage'
import type {Game} from '../sim/game'
import type {Controls} from '../core/input'

const el=(id:string)=>document.getElementById(id)!
const put=(id:string,t:string)=>{el(id).textContent=t}
const cash=(n:number)=>'$'+n.toLocaleString('en-US')
const button=(id:string)=>el(id) as HTMLButtonElement

export class GarageHUD {
  private revision=-1
  private pad=false
  private get touch(){return !this.controls.gamepad&&matchMedia('(pointer:coarse)').matches}
  constructor(readonly g:Game,readonly controls:Controls,readonly canvas:HTMLCanvasElement){
    button('bayExit').onclick=()=>this.close()
    button('bayBuy').onclick=()=>this.activate()
    for(const name of shopTabs){
      const tab=document.createElement('button')
      tab.textContent=name
      tab.onclick=()=>{g.garage.chooseTab(name);this.refresh()}
      el('bayTabs').append(tab)
    }
  }
  private close(){
    this.g.garage.close()
    this.controls.clear()
    this.draw()
    this.canvas.focus({preventScroll:true})
  }
  private get unlockRace(){
    const item=this.g.garage.selectedOffer
    return item?.kind==='coupe'&&this.g.fleet.locked(this.g,item.kind)
  }
  private activate(){
    if(this.unlockRace){
      this.close()
      this.g.jobs.track(this.g.jobs.race)
      this.g.say('Twin Bridges','Finish the race to unlock the Vela GT.')
      this.g.cue('notice')
    }else{
      this.g.garage.buy()
      this.refresh()
    }
  }
  command(k:string){
    const shop=this.g.garage
    if(['KeyM','Escape','KeyP','PadB','KeyX','KeyF'].includes(k)){this.close();return}
    const tab=shopTabs.indexOf(shop.tab)
    const stride=shop.tab==='Paint'?6:1
    switch(k){
      case 'KeyQ':case 'PadLB': shop.chooseTab(shopTabs[mod(tab-1,shopTabs.length)]);break
      case 'KeyR':case 'PadRB': shop.chooseTab(shopTabs[(tab+1)%shopTabs.length]);break
      case 'KeyA':case 'ArrowLeft':case 'PadLeft': shop.select(shop.selected-1);break
      case 'KeyD':case 'ArrowRight':case 'PadRight': shop.select(shop.selected+1);break
      case 'KeyW':case 'ArrowUp':case 'PadUp': shop.select(shop.selected-stride);break
      case 'KeyS':case 'ArrowDown':case 'PadDown': shop.select(shop.selected+stride);break
      case 'KeyE':case 'Enter':case 'PadA': this.activate();return
    }
    this.refresh()
  }
  private refresh(){
    const shop=this.g.garage
    if(!shop.active)return
    if(this.revision===shop.revision&&this.pad===this.controls.gamepad)return
    this.revision=shop.revision
    this.pad=this.controls.gamepad
    const car=shop.current
    put('bayCash',cash(this.g.funds))
    put('bayModel',car.model.name)
    put('bayCondition',Math.round(car.health)+'%   ·   '+(car.owner?'Personal':'Guest'))
    const catalogue=shop.tab==='Tune'||shop.tab==='Cars'
    el('servicePanel').classList.toggle('catalogue',catalogue)
    el('servicePanel').classList.toggle('showroom',shop.tab==='Cars')
    const tabs=el('bayTabs')
    Array.from(tabs.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(shopTabs[i]===shop.tab)))
    const choices=el('bayChoices')
    const offers=shop.offers
    choices.hidden=offers.length<=1
    choices.classList.toggle('swatches',shop.tab==='Paint')
    choices.replaceChildren()
    if(!choices.hidden)offers.forEach((item,i)=>{
      const btn=document.createElement('button')
      btn.title=item.name
      btn.setAttribute('aria-label',item.name)
      btn.setAttribute('aria-pressed',String(i===shop.selected))
      if(item.color!==undefined)btn.style.setProperty('--swatch','#'+item.color.toString(16).padStart(6,'0'))
      if(item.caption){
        const label=document.createElement('span')
        const extra=document.createElement('b')
        label.textContent=item.name
        extra.textContent=item.caption
        btn.append(label,extra)
        btn.dataset.code=item.kind??item.system
      }
      btn.onclick=()=>{shop.select(i);this.refresh()}
      choices.append(btn)
    })
    const ratings=el('bayRatings')
    ratings.hidden=!catalogue
    ratings.replaceChildren()
    if(catalogue&&shop.preview){
      const p=shop.preview
      const fields:[string,number,number,number][]=[
        ['Power',car.model.power,p.model.power,16.1],
        ['Grip',car.model.grip,p.model.grip,1.48],
        ['Braking',stopping[car.tune.brakes],stopping[p.tune.brakes],24.12],
      ]
      for(const [label,before,after,peak] of fields){
        const s=document.createElement('span')
        const bar=document.createElement('i')
        const score=round(100*clamp(after/peak))
        const was=round(100*clamp(before/peak))
        s.textContent=label
        s.setAttribute('aria-label',label+' '+score+' out of 100')
        bar.style.setProperty('--base',Math.min(was,score)+'%')
        bar.style.setProperty('--tip',Math.max(was,score)+'%')
        bar.style.setProperty('--change',score>=was?'var(--ice)':'var(--coral)')
        s.append(bar)
        ratings.append(s)
      }
    }
    const item=offers[shop.selected]
    put('bayTitle',item.name)
    put('bayPrice',item.installed&&!this.unlockRace||item.price===0?'':cash(item.price))
    const guest=car.owner?'':item.kind?'  Guest car moves outside.':'  Guest cars are temporary.'
    put('bayDetail',item.detail+guest)
    const buy=button('bayBuy')
    buy.disabled=!!item.installed&&!this.unlockRace
    const verb=this.unlockRace?'Route to race':item.label??(shop.tab==='Paint'?'Apply finish':'Repair car')
    buy.textContent=buy.disabled?item.installed!:verb+(this.pad?'   ·   A':this.touch?'':'   ·   E')
    put('bayReceipt',shop.receipt)
    // Only the model list scrolls. Keep the price and action visible on a phone.
    if(shop.tab==='Cars'){
      const row=choices.children[shop.selected] as HTMLElement
      const y=row.offsetTop
      if(y<choices.scrollTop)choices.scrollTop=y
      else if(y+row.offsetHeight>choices.scrollTop+choices.clientHeight)
        choices.scrollTop=y+row.offsetHeight-choices.clientHeight
    }
    put('bayHelp',this.pad?'D-pad  Choose     LB / RB  Tabs     Right stick  Orbit     B  Leave':
      this.touch?'Drag the car to look around':'Arrows  Choose     Q / R  Tabs     Drag  Orbit     Esc  Leave')
  }
  draw(){
    const active=this.g.garage.active
    const ui=el('motorWorks')
    if(active===ui.hidden){
      this.controls.clear()
      ui.hidden=!active
      el('interface').hidden=active
    }
    if(active)this.refresh()
    return active
  }
}
