import type {Controls} from '../core/input'
import type {WorldView} from '../render/view'
import type {OutfitStudio} from '../render/outfit-studio'
import type {Game} from '../sim/game'
import {defaultOutfit,shorts,tops} from '../sim/outfit'
import type {Outfit} from '../sim/outfit'
import './outfits.css'

const collections={top:tops,shorts}
type Piece=keyof Outfit
export class Outfits {
  private launch=document.createElement('button')
  private panel=document.createElement('dialog')
  private studio?:OutfitStudio
  private pending?:Promise<void>
  private selection=defaultOutfit()
  private turn=0
  private detail=false
  private items:{top:HTMLButtonElement[];shorts:HTMLButtonElement[]}={top:[],shorts:[]}
  private canvas=document.createElement('canvas')
  private commands:HTMLButtonElement[]
  private views:HTMLButtonElement[]
  constructor(private game:Game,private controls:Controls,private world:WorldView,private save:()=>void){
    const b=this.launch,p=this.panel
    b.id='outfits'
    b.setAttribute('aria-haspopup','dialog')
    b.setAttribute('aria-controls','outfitPanel')
    document.getElementById('streetGuide')!.after(b)
    b.onclick=()=>this.open()
    p.id='outfitPanel'
    p.setAttribute('aria-labelledby','closetTitle')
    p.innerHTML='<div class="fitting"><div class="figure"><span>Loading…</span></div>'+
      '<div class="outfitViews"><button id="outfitTurn">Turn</button><button id="outfitZoom">Detail</button></div></div>'+
      '<div class="rack"><header><small>S U N P O R T</small><h2 id="closetTitle">Wardrobe</h2></header>'+
      '<div class="garments"></div><div class="outfitActions"><button id="outfitApply">Wear outfit</button>'+
      '<button id="outfitBack">Cancel</button></div></div>'
    document.body.append(p)
    for(const piece of ['top','shorts'] as const){
      const section=document.createElement('section')
      const title=piece==='top'?'Top':'Shorts'
      section.innerHTML='<div><h3>'+title+'</h3><span id="worn-'+piece+'" aria-live="polite"></span></div><div class="samples"></div>'
      p.querySelector('.garments')!.append(section)
      for(const item of collections[piece]){
        const button=document.createElement('button')
        button.type='button'
        button.title=item.name
        button.id='try-'+item.id
        button.setAttribute('aria-label',title+' · '+item.name)
        button.style.setProperty('--base',item.base)
        button.style.setProperty('--thread',item.accent)
        button.onclick=()=>this.choose(piece,this.items[piece].indexOf(button))
        section.querySelector('.samples')!.append(button)
        this.items[piece].push(button)
      }
    }
    this.commands=[this.button('outfitApply',()=>this.close(true)),this.button('outfitBack',()=>this.close())]
    this.views=[this.button('outfitTurn',()=>this.rotate()),this.button('outfitZoom',()=>this.zoom())]
    p.oncancel=e=>{e.preventDefault();this.close()}
    this.canvas.setAttribute('aria-label','Preview. Drag to turn.')
    const holder=p.querySelector('.figure')!
    holder.append(this.canvas)
    let from=0,start=0
    this.canvas.onpointerdown=e=>{
      this.canvas.setPointerCapture(e.pointerId)
      start=e.clientX;from=this.turn
    }
    this.canvas.onpointermove=e=>{
      if(!this.canvas.hasPointerCapture(e.pointerId))return
      const angle=from+Math.round((e.clientX-start)/9)*Math.PI/12
      if(this.turn!==angle){this.turn=angle;this.paint()}
    }
    this.refresh()
  }
  private button(id:string,run:()=>void){
    const b=this.panel.querySelector<HTMLButtonElement>('#'+id)!
    b.onclick=run
    return b
  }
  refresh(){
    const look=this.game.outfit
    const name=tops.find(t=>t.id===look.top)!.name
    this.launch.textContent='Wardrobe · '+name
  }
  private open(){
    this.controls.clear()
    this.selection={...this.game.outfit}
    this.turn=.22
    this.detail=false
    this.panel.showModal()
    this.update()
    this.current('top').focus()
    if(!this.studio&&!this.pending){
      const status=this.panel.querySelector<HTMLElement>('.figure span')!
      status.textContent='Loading…'
      this.pending=import('../render/outfit-studio').then(({OutfitStudio})=>{
        this.studio=new OutfitStudio(this.world,this.canvas)
        if(this.panel.open)this.paint()
        status.hidden=true
      }).catch(error=>{
        console.warn('Wardrobe preview',error)
        status.textContent='Preview offline'
        this.pending=undefined
      })
    }
  }
  close(apply=false){
    if(!this.panel.open)return
    if(apply){
      this.game.outfit={...this.selection}
      this.world.people.hero.dress(this.selection)
      this.save()
      this.refresh()
    }
    this.panel.close()
    this.controls.clear()
    this.launch.focus({preventScroll:true})
  }
  private rotate(){this.turn+=Math.PI;this.paint()}
  private zoom(){this.detail=!this.detail;this.update()}
  private paint(){this.studio?.show(this.selection,this.turn,this.detail)}
  private current(piece:Piece){return this.items[piece].find(b=>b.getAttribute('aria-pressed')==='true')!}
  private update(){
    for(const piece of ['top','shorts'] as const){
      this.items[piece].forEach((b,i)=>{
        const selected=collections[piece][i].id===this.selection[piece]
        b.setAttribute('aria-pressed',String(selected))
        if(selected)this.panel.querySelector('#worn-'+piece)!.textContent=b.title
      })
    }
    const pad=this.controls.gamepad
    this.commands[0].textContent=(pad?'A · ':'')+'Wear outfit'
    this.commands[1].textContent=(pad?'B · ':'')+'Cancel'
    this.views[0].textContent=(pad?'X · ':'')+'Turn'
    this.views[1].textContent=(pad?'Y · ':'')+(this.detail?'Full':'Detail')
    this.views[1].setAttribute('aria-pressed',String(this.detail))
    this.panel.classList.toggle('detail',this.detail)
    this.paint()
  }
  private choose(piece:Piece,index:number){
    if(piece==='top')this.selection.top=tops[index].id
    else this.selection.shorts=shorts[index].id
    this.update()
    this.items[piece][index].focus({preventScroll:true})
  }
  command(k:string){
    if(!this.panel.open)return false
    const rows=[this.items.top,this.items.shorts,this.commands,this.views]
    const b=document.activeElement as HTMLButtonElement
    const line=Math.max(0,rows.findIndex(row=>row.includes(b)))
    const row=rows[line]
    if(['Escape','KeyM','KeyP','PadB'].includes(k))this.close()
    else if(k==='PadX'||k==='KeyR')this.rotate()
    else if(k==='PadY'||k==='KeyZ')this.zoom()
    else if(k==='PadA'){
      if(line<2)this.close(true)
      else b.click()
    }else if(['ArrowLeft','ArrowRight','PadLeft','PadRight'].includes(k)){
      const index=(row.indexOf(b)+row.length+(k.endsWith('Left')?-1:1))%row.length
      if(line<2)this.choose(line===0?'top':'shorts',index)
      else row[index].focus()
    }else if(['ArrowDown','ArrowUp','PadUp','PadDown'].includes(k)){
      const next=(line+(k.endsWith('Up')?-1:1)+rows.length)%rows.length
      const button=next<2?this.current(next===0?'top':'shorts'):rows[next][0]
      button.focus()
    }
    return true
  }
}
