import type {Controls} from '../core/input'
import {clamp} from '../core/math'
import type {SkylineSet} from '../sim/skyline-set'
import './skyline-set.css'

// Reuse the four visible markers. Layout shares one coordinate system
// for the targets and approaching notes on every screen shape.
export class SetHUD {
  readonly root=document.createElement('section')
  private chips:HTMLElement[]=[]
  private points:HTMLElement
  private heading:HTMLElement
  private feedback:HTMLElement
  private progress:HTMLElement
  private streak:HTMLElement
  private pads:HTMLButtonElement[]=[]
  constructor(private controls:Controls){
    const e=this.root
    e.id='alta'
    e.hidden=true
    e.setAttribute('aria-label','Skyline Set')
    e.innerHTML='<section><header><span></span><strong></strong></header><div class="elapsed"><b></b></div>'+
      '<div class="track"><div class="runway"><i class="D"></i><i class="B"></i></div></div>'+
      '<div class="pads"><button id="drum" class="D">Drum <kbd></kbd></button><button id="bell" class="B">Bell <kbd></kbd></button></div>'+
      '<footer><b></b><span></span></footer></section><nav><button id="altaMap">Map</button><button id="altaExit">Leave</button></nav>'
    this.points=e.querySelector('strong')!
    this.heading=e.querySelector('header span')!
    this.feedback=e.querySelector('footer b')!
    this.progress=e.querySelector('.elapsed b')!
    this.streak=e.querySelector('footer span')!
    const track=e.querySelector('.runway')!
    for(let i=0;i<4;i++){
      const chip=document.createElement('i')
      track.append(chip)
      this.chips.push(chip)
    }
    const press=(key:string)=>{
      this.controls.gamepad=false
      this.controls.down(key)
      this.controls.up(key)
    }
    this.pads=Array.from(e.querySelectorAll<HTMLButtonElement>('.pads button'))
    this.pads.forEach((b,i)=>{
      const key=i?'KeyE':'Space'
      b.onpointerdown=ev=>{ev.preventDefault();press(key)}
      b.onclick=ev=>{if(!ev.detail)press(key)}
    })
    e.querySelector<HTMLButtonElement>('#altaMap')!.onclick=()=>press('KeyM')
    e.querySelector<HTMLButtonElement>('#altaExit')!.onclick=()=>press('KeyX')
    document.getElementById('interface')!.append(e)
  }
  draw(round:SkylineSet|null){
    this.root.hidden=!round
    if(!round)return
    this.heading.textContent=round.practice?'Practice':'Skyline Set'
    this.points.textContent=round.points.toLocaleString('en-US')
    this.progress.style.transform='scaleX('+clamp(round.time/round.span)+')'
    const pad=this.controls.gamepad,touch=!pad&&matchMedia('(pointer:coarse)').matches
    const keys=pad?['X','RB']:touch?['Tap','Tap']:['Space','E']
    this.pads.forEach((b,i)=>b.querySelector('kbd')!.textContent=keys[i])
    const pulse=round.time/round.period-Math.max(0,round.beat)
    this.root.style.setProperty('--pulse',String(clamp(1-pulse*3.6)))
    for(let i=0;i<this.chips.length;i++){
      const chip=this.chips[i],note=round.notes[round.next+i]
      const distance=note?(note.at-round.time)/(round.period*3):2
      chip.hidden=distance>1.08
      if(!chip.hidden){
        chip.className='note '+note.lane
        chip.style.top=100*(1-distance)+'%'
        chip.style.opacity=String(clamp((1.08-distance)*8))
      }
    }
    this.feedback.textContent=round.count>0?(round.resuming?'Resume in ':'Get ready  ')+round.count:
      round.flash>0&&round.feedback?round.feedback:'Match the shapes'
    this.streak.textContent=round.combo?'Streak  '+round.combo:round.hits+' / '+round.notes.length
  }
}
