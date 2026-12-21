import {stations} from '../audio/sound'
import type {Controls} from '../core/input'
import {smooth} from '../core/math'
import type {Game} from '../sim/game'
import {clockFace,roomCost,tripTime,wakeHours} from '../sim/hotel'
import type {HotelPage} from '../sim/hotel'
import {inSuite} from '../world/orla'
import {SetHUD} from './skyline-set'
import './hotel.css'

type Option=[id:string,label:string,hint:string]

export class HotelHUD {
  private dialog=document.createElement('dialog')
  private shade=document.createElement('div')
  private options:HTMLButtonElement[]=[]
  private page:HotelPage|null=null
  private set:SetHUD
  constructor(private g:Game,private controls:Controls,pauseSet:()=>void){
    this.set=new SetHUD(controls)
    this.dialog.id='orlaMenu'
    this.dialog.setAttribute('aria-labelledby','orlaTitle')
    this.dialog.oncancel=e=>{e.preventDefault();this.dismiss()}
    this.shade.id='orlaTransit'
    this.shade.hidden=true
    document.body.append(this.dialog,this.shade)
    const loseFocus=()=>{
      const round=this.g.hotel.round
      if(!round)this.dismiss()
      else if(!round.paused)pauseSet()
    }
    window.addEventListener('blur',loseFocus)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()})
  }
  private dismiss(){
    if(this.g.hotel.page)this.g.hotel.cancel()
    if(this.page)this.draw()
  }
  command(k:string){
    if(!this.g.hotel.page)return false
    if(['Escape','KeyX','PadB','KeyM','KeyP','KeyR'].includes(k)){
      this.dismiss()
      return k!=='KeyM'&&k!=='KeyP'&&k!=='KeyR'
    }
    const buttons=this.options
    const i=buttons.findIndex(b=>b===document.activeElement)
    const back=['PadLeft','PadUp','KeyW','ArrowUp','ArrowLeft'].includes(k)
    if(buttons.length&&(back||['PadDown','PadRight','KeyS','ArrowDown','ArrowRight'].includes(k))){
      buttons[(i+(back?-1:1)+buttons.length)%buttons.length].focus()
    }
    if(k==='PadA'||k==='Enter')buttons[i]?.click()
    return true
  }
  private show(page:HotelPage){
    const {g}=this,panel=this.dialog
    const options:Option[]=[]
    let title='',detail=''
    if(page==='key'){
      title='Suite 1801'
      detail='A permanent key to the west suite. Rest here, play records and return whenever you like. You have $'+g.funds.toLocaleString('en-US')+'.'
      options.push(['buy','Buy the key',roomCost])
    }else if(page==='lift'){
      const suite=inSuite(g.hero),roof=g.hotel.terrace(g)
      title=roof?'Alta rooftop':suite?'Floor 18':'Ground floor'
      detail=g.hotel.owned?'Choose a destination.':'The rooftop is free. Mar sells suite keys at reception.'
      if(suite||roof)options.push(['lobby','Lobby & Luma Street','G'])
      if(!suite&&g.hotel.owned)options.push(['suite','Suite 1801','18'])
      if(!roof)options.push(['roof','Alta rooftop  ·  Free','R'])
    }else if(page==='set'||page==='score'){
      const r=page==='score'?g.hotel.result:null
      const touch=matchMedia('(pointer:coarse)').matches&&!this.controls.gamepad
      const keys=this.controls.gamepad?'X for drum, RB for bell. B to exit.':touch?'Tap Drum or Bell.':'Space for drum, E for bell. X to exit.'
      const best='Best  '+g.hotel.best.toLocaleString('en-US')
      title=r?(r.practice?'Practice':r.best?'New best':'Your set')+'  ·  '+r.points.toLocaleString('en-US'):'Skyline Set'
      detail=r?r.hits+' of '+r.notes.length+' notes  ·  '+r.perfect+' perfect  ·  Longest streak '+r.streak+'. '+best+'.':
        'Play when a shape meets its outline on the line. '+keys+' '+best+'.'
      if(!r)options.push(['practice','Practice','75 bpm'])
      options.push(['play',r&&!r.practice?'Play again':'Play full set','100 bpm'])
      if(r)options.push(['practice',r.practice?'Repeat practice':'Practice','75 bpm'])
    }else if(page==='rest'){
      title='Wake up at…'
      detail=clockFace(g.clock)+' now  ·  '+(g.hero.health===100?'Full health. Rest to change the time.':'A rest restores all your health.')
      wakeHours.forEach((h,i)=>options.push(['at-'+h,clockFace(h),['Dawn','Noon','Sunset','Night'][i]]))
    }else{
      title='The record cabinet'
      const current=stations[g.hotel.station]
      detail=current?'Playing  ·  '+current.song:'Choose a record for your suite.'
      stations.forEach((s,i)=>options.push(['record-'+i,s.song,s.name]))
      options.push(['off','Stop the music','Off'])
    }
    panel.innerHTML='<header>H O T E L &nbsp; O R L A</header><h2 id="orlaTitle"></h2><p></p><div></div><footer></footer>'
    panel.querySelector('h2')!.textContent=title
    panel.querySelector('p')!.textContent=detail
    panel.querySelector('footer')!.textContent=this.controls.gamepad?'D-pad to browse  ·  A to choose  ·  B to leave':
      matchMedia('(pointer:coarse)').matches?'Tap a choice':'↑ ↓ to browse  ·  Enter to choose  ·  Esc to leave'
    options.push(['cancel',page==='key'?'Maybe later':page==='score'?'Leave the stage':'Back','×'])
    this.options=options.map(([id,label,hint])=>{
      const b=document.createElement('button')
      b.type='button'
      b.id='orla-'+id
      const extra=document.createElement('small')
      extra.textContent=hint
      b.append(label,extra)
      b.onclick=()=>{
        this.g.hotel.choose(g,page,id)
        this.draw()
      }
      panel.querySelector('div')!.append(b)
      return b
    })
    panel.showModal()
    this.options[page==='key'?this.options.length-1:0].focus({preventScroll:true})
  }
  draw(){
    const {page,ride,round}=this.g.hotel
    this.set.draw(round)
    if(this.page!==page){
      this.controls.clear()
      if(this.dialog.open)this.dialog.close()
      this.page=page
      if(page)this.show(page)
      else {
        this.options=[]
        if(round)this.controls.canvas.focus({preventScroll:true})
      }
    }
    this.shade.hidden=!ride
    if(ride){
      const t=ride.time/tripTime
      this.shade.style.opacity=String(smooth(0,.33,t)*smooth(1,.69,t))
      this.shade.textContent=ride.to==='roof'?'↑   R   ·   Alta':ride.to==='suite'?'↑   18   ·   Orla':'↓   G   ·   Orla'
    }
    return !!(ride||page||round)
  }
}
