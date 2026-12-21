import type {Controls} from '../core/input'
import type {Game} from '../sim/game'
import {chapters,firstChapter,streetPage} from './street-pages'
import type {Chapter,Device} from './street-pages'
import './street-guide.css'

export class StreetGuide {
  private openButton=document.createElement('button')
  private panel=document.createElement('dialog')
  private chapter:Chapter='Gear'
  private tabs:HTMLButtonElement[]=[]
  private list:HTMLElement
  private caption:HTMLElement
  constructor(private g:Game,private controls:Controls){
    const b=this.openButton,p=this.panel
    b.id='streetGuide'
    b.textContent='Street guide'
    b.setAttribute('aria-haspopup','dialog')
    b.setAttribute('aria-controls','streetBook')
    document.getElementById('tow')!.parentElement!.after(b)
    b.onclick=()=>{
      this.controls.clear()
      p.querySelector('#bookBack')!.textContent=this.device==='pad'?'B · Back to map':this.device==='touch'?'Back to map':'Esc · Back to map'
      p.showModal()
      this.show(firstChapter(g))
    }
    p.id='streetBook'
    p.setAttribute('aria-labelledby','bookTitle')
    p.innerHTML='<div class="bookHead"><div><small>S U N P O R T</small><h2 id="bookTitle">Street guide</h2></div>'+
      '<button id="bookBack">Back to map</button></div><nav aria-label="Street guide"></nav>'+
      '<section tabindex="0"><p aria-live="polite"></p><div></div></section>'
    document.body.append(p)
    this.list=p.querySelector('section div')!
    this.caption=p.querySelector('p')!
    p.querySelector<HTMLButtonElement>('#bookBack')!.onclick=()=>this.close()
    p.oncancel=e=>{e.preventDefault();this.close()}
    this.tabs=chapters.map(name=>{
      const tab=document.createElement('button')
      tab.id='book'+name
      tab.textContent=name
      tab.onclick=()=>this.show(name)
      p.querySelector('nav')!.append(tab)
      return tab
    })
  }
  get device():Device{
    return this.controls.gamepad?'pad':matchMedia('(pointer:coarse)').matches?'touch':'keys'
  }
  close(){
    if(!this.panel.open)return
    this.panel.close()
    this.controls.clear()
    this.openButton.focus({preventScroll:true})
  }
  private show(name:Chapter){
    this.chapter=name
    const index=chapters.indexOf(name)
    this.tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    this.tabs[index].focus({preventScroll:true})
    const page=streetPage(this.g,name,this.device)
    this.caption.textContent=page.caption
    this.list.replaceChildren()
    for(const e of page.entries){
      const target=e.route?document.getElementById(e.route):null
      const go=target instanceof HTMLButtonElement&&!target.disabled&&target.getClientRects().length>0
      const row=document.createElement(go?'button':'div')
      row.className='bookRow'+(e.selected?' selected':'')
      row.innerHTML='<b></b><div><strong></strong><span></span></div>'
      row.querySelector('b')!.textContent=e.symbol
      row.querySelector('strong')!.textContent=e.title
      row.querySelector('span')!.textContent=e.detail
      if(go){
        const arrow=document.createElement('small')
        arrow.textContent='Route ↗'
        row.append(arrow)
        row.onclick=()=>{
          this.close()
          target.click()
        }
      }
      this.list.append(row)
    }
    this.list.parentElement!.scrollTop=0
    if(name==='Jobs'&&this.g.jobs.busy)this.list.querySelector('.selected')?.scrollIntoView({block:'nearest'})
  }
  command(key:string){
    if(!this.panel.open)return false
    if(['Escape','PadB','KeyM','KeyP'].includes(key))this.close()
    else if(['ArrowLeft','ArrowRight','PadLeft','PadRight'].includes(key)){
      const n=chapters.length,delta=key.endsWith('Left')?-1:1
      this.show(chapters[(chapters.indexOf(this.chapter)+delta+n)%n])
    }else if(['ArrowUp','ArrowDown','PadUp','PadDown'].includes(key)){
      const step=key.endsWith('Up')?-1:1
      const rows=Array.from(this.list.querySelectorAll('button'))
      const area=this.list.parentElement!
      if(!rows.length)area.scrollTop+=step*area.clientHeight*.7
      else{
        const next=rows.indexOf(document.activeElement as HTMLButtonElement)+step
        const b=rows[next]??this.tabs[chapters.indexOf(this.chapter)]
        b.focus({preventScroll:true})
        if(rows.includes(b))b.scrollIntoView({block:'nearest'})
        else area.scrollTop=0
      }
    }else if(key==='PadA'&&document.activeElement instanceof HTMLButtonElement&&this.panel.contains(document.activeElement)){
      document.activeElement.click()
    }
    return true
  }
}
