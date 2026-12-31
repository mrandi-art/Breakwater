import * as T from 'three'
import { abs, angle, bearing, clamp, dist, floor, max, min, PI, round } from '../core/math'
import type { Game } from '../sim/game'
import type { Controls } from '../core/input'
import type { WorldView } from '../render/view'
import { Sound, stations } from '../audio/sound'
import { preferences } from '../render/quality'
import { ProgressPanel } from './progress-panel'
import type { Saves } from '../core/saves'
import { paintBeat } from './beat'
import { clockText } from '../sim/director'
import {cutMedal} from '../sim/jobs/cut-through'
import { RaceHUD } from './race'
import { responseNames } from '../sim/action/response'
import { ActionHUD } from './action'
import { GarageHUD } from './garage'
import {FlightHUD} from './flight'
import {HotelHUD} from './hotel'
import {Outfits} from './outfits'
import {StreetGuide} from './street-guide'
import {setGuide} from './street-pages'
import {orlaPoint} from '../world/orla'
import {fruitStand} from '../world/pomelo'
import { GalleryHUD } from './gallery'
import {boardPoint} from '../sim/surf'
import {bikePoint} from '../sim/motorcycles'
import { garagePoint } from '../sim/garage'
import { MapUI } from './map'

export const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
function put(id:string,text:string) {
  const e=el(id)
  if(e.textContent!==text)e.textContent=text
}
export function readableDistance(m:number) {
  return m>=1000?(m*.001).toFixed(1)+' km':round(max(0,m))+' m'
}
function clock(t:number) {return String(floor(t)).padStart(2,'0')+':'+String(floor((t%1)*60)).padStart(2,'0')}
const guide=[
  ['Drive or move','W A S D'],['Look around','Move mouse'],['Camera view','C'],['Look back','B'],
  ['Choose equipment','1 – 5 / [ ]'],['Hold to aim on foot','Right click / Z'],['Fire while aiming','Left click / K'],
  ['Enter, ride or exit','F'],['Use or talk','E'],['Skip bonus','X'],['Handbrake, jump or vault','Space'],['Sprint','Shift'],['Horn','H'],['Radio','Q'],['Mute','J'],['Recover on road','R'],
  ['Board boost / jump','Shift / Space'],['360 at 21+ mph','Steer + Space'],
  ['Fly up / down','Space / Shift'],['Land here or at chosen pad','F'],
  ['Map zoom','Wheel or + / −'],['Pan map','Drag or arrows'],['Locate / overview','Home or 0'],
  ['Tumble or bail from bike','G'],['Map or pause','M / Esc'],['Weather','T'],['Time of day','N'],
  ['Game speed · 1× / 10×','O'],
]
const touchGuide=[
  ['Steer / walk','Left stick'],['Move camera','Drag scenery'],['Drive / reverse','Go / Rev'],['Handbrake','Brake'],
  ['Next item','Tap equipment'],['Toggle aim on foot','Aim / Lower'],['Shoot and adjust aim','Drag Fire'],
  ['Camera view','Camera icon'],['Look back driving','Hold mirror'],['Sprint','Full stick or Run'],['Jump or vault','Jump / Vault'],['Use or talk','Use'],['Enter, ride or exit','Enter / Ride / Exit'],
  ['Board boost / jump','Boost / Jump'],['360 at 21+ mph','Steer + Jump'],
  ['Fly up / down','Up / Down'],['Land here or at chosen pad','Land'],
  ['Map','Tap radar'],['Zoom / pan','Pinch / drag'],['Pause','Pause icon']
]
const padGuide=[
  ['Accelerate / reverse','RT / LT'],['Walk or steer','Left stick'],['Look around','Right stick'],['Camera view','D-pad ↑'],
  ['Change equipment','D-pad ← / →'],['Aim and fire on foot','LT + RT'],
  ['Board boost / jump','A / X'],['360 at 21+ mph','Steer + X'],
  ['Fly up / down','A / X'],['Land here or at chosen pad','Y'],
  ['Look back','R3'],['Enter, ride or exit','Y'],['Use or talk','RB'],['Skip bonus','B'],['Handbrake or sprint','A'],
  ['Map zoom / pan','LB, RB / right stick'],['Locate / route','Y / X'],
  ['Jump or vault','X'],['Horn','L3'],['Radio','LB'],['Map or pause','Start / View'],['Menu navigation','D-pad'],['Select','A']
]
export class HUD {
  private action=new ActionHUD()
  private race=new RaceHUD()
  map:MapUI
  progress:ProgressPanel
  garage:GarageHUD
  private flight:FlightHUD
  private hotel:HotelHUD
  private book:StreetGuide
  private outfits:Outfits
  private gallery:GalleryHUD
  paused=false
  private lastMap=-1
  private lastRoom:string|null=null
  private lastDrive=true
  private lastFlight=false
  private lastSurf=false
  private lastPad=false
  private mirrorBounds?:{x:number,y:number,width:number,height:number}
  private get touch(){return matchMedia('(pointer:coarse)').matches&&!this.control.gamepad}
  private screen=new T.Vector3()
  constructor(readonly g:Game,readonly control:Controls,readonly view:WorldView,readonly sound:Sound,readonly saves:Saves) {
    this.book=new StreetGuide(g,control)
    this.hotel=new HotelHUD(g,control,()=>this.pause(true))
    this.garage=new GarageHUD(g,control,view.canvas)
    this.flight=new FlightHUD(g,()=>this.pause(false))
    this.gallery=new GalleryHUD(g,control,v=>this.pause(v))
    this.progress=new ProgressPanel(g,saves)
    this.outfits=new Outfits(g,control,view,()=>{saves.save(g);this.progress.refresh()})
    this.map=new MapUI(g,el('mini'),el('chart'))
    view.mediaSource={
      map:(c,w,h)=>this.map.dashboard(c,w,h),
      station:()=>sound.muted?'Muted':stations[sound.station]?.name??'Radio off'
    }
    this.hints()
    control.onMouseEscape=()=>this.pause(true)
    control.onPadLook=(x,y,dt)=>{
      if(this.paused&&!document.querySelector('dialog[open]'))this.map.cityChart.panStick(x,y,dt)
    }
    control.onCommand=k=>{
      if(this.outfits.command(k)||this.book.command(k)||this.hotel.command(k))return
      if(g.garage.active){this.garage.command(k);return}
      if(k==='KeyM'||k==='Escape'||k==='KeyP'||this.paused&&k==='PadB'){this.pause(!this.paused);return}
      if(this.paused){this.menuCommand(k);return}
      if((g.gallery.active||g.hotel.round)&&k!=='KeyJ')return
      if(k==='KeyQ'||k==='PadLB')sound.cycle(g)
      if(k==='KeyJ')sound.toggle(g)
      if(k==='KeyT')g.wetWeather()
      if(k==='KeyN')this.nextTime()
      if(k==='KeyO'){
        g.toggleSpeed()
        g.say('Game speed '+g.timeScale+'×',clock(g.clock),1.25*g.timeScale)
      }
      if(k==='KeyC'||k==='KeyV'||k==='PadUp')view.camera.nextMode()
    }
    el('quality').onclick=()=>{
      const index=preferences.indexOf(view.quality.preference)
      const next=preferences[(index+1)%preferences.length]
      view.applySettings(next)
      this.refresh()
    }
    el('mute').onclick=()=>{sound.toggle(g);this.refresh()}
    el('station').onclick=()=>{sound.cycle(g);this.refresh()}
    for(const name of ['volume','music','sirens'] as const) {
      const slider=el<HTMLInputElement>(name)
      slider.value=String(round(sound[name]*100))
      slider.oninput=()=>{
        sound[name]=Number(slider.value)/100
        sound.save()
      }
    }
    el('resume').onclick=()=>this.pause(false)
    el('pause').onclick=()=>{this.control.gamepad=false;this.pause(true)}
    el('radar').onclick=()=>this.pause(true)
    el('chart').onclick=e=>{if(this.map.pick(e.clientX,e.clientY))this.pause(false)}
    el('clearRoute').onclick=()=>{
      if(g.jobs.racing)return
      this.g.jobs.customRoute(null)
      this.refresh()
    }
    for(const b of g.bikes.all){
      const button=document.createElement('button')
      button.id=bikePoint(b).key
      button.title='Route to '+b.model.name
      button.innerHTML='<span>'+(b.kind==='sport'?'Sport bike':'Cruiser')+'</span>'+b.model.name
      button.onclick=()=>{
        g.jobs.customRoute(bikePoint(b))
        this.pause(false)
      }
      el('bikeRoutes').append(button)
    }
    el('surfRoute').onclick=()=>{
      g.jobs.customRoute(boardPoint(g.surf.active??g.surf.closest(g.p)))
      this.pause(false)
    }
    el('orlaRoute').onclick=()=>{
      g.jobs.customRoute({...orlaPoint})
      this.pause(false)
    }
    el('yardRoute').onclick=()=>{
      g.jobs.customRoute({...fruitStand})
      this.pause(false)
    }
    el('garageRoute').onclick=()=>{
      g.jobs.customRoute({...garagePoint})
      this.pause(false)
    }
    el('tow').onclick=()=>{this.g.recover();this.pause(false)}
    el('day').onclick=()=>{this.nextTime();this.refresh()}
    el('gameSpeed').onclick=()=>{control.onActivity();g.toggleSpeed();this.refresh()}
    el('weather').onclick=()=>{g.wetWeather();this.refresh()}
  }
  private menuCommand(k:string){
    const chart=this.map.cityChart
    chart.pad=this.control.gamepad
    if(k==='PadX'&&chart.pickCenter()){this.pause(false);return}
    if(chart.key(k))return
    if(!k.startsWith('Pad'))return
    const buttons=Array.from(el('pauseMenu').querySelectorAll<HTMLElement>('button:not(:disabled), input[type=range]'))
      .filter(b=>!b.closest('#chartTools')&&b.getClientRects().length>0)
    const i=buttons.indexOf(document.activeElement as HTMLElement)
    const f=buttons[i]
    if(k==='PadA'){if(f&&f.tagName==='BUTTON')f.click();return}
    if(!['PadUp','PadDown','PadLeft','PadRight'].includes(k))return
    const delta=k==='PadUp'||k==='PadLeft'?-1:1
    if(f instanceof HTMLInputElement&&(k==='PadLeft'||k==='PadRight')){
      f.value=String(clamp(Number(f.value)+delta*6,0,100))
      f.dispatchEvent(new Event('input'))
      return
    }
    const b=buttons[i<0?0:(i+delta+buttons.length)%buttons.length]
    if(b){
      b.focus({preventScroll:true})
      b.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  }
  hints() {
    const d=this.g.driving
    this.lastDrive=d;this.lastPad=this.control.gamepad
    const pad=this.control.gamepad
    const defs=pad?[[d?'RT':'L','Move'],['Y',d?'Exit':'Enter'],['View','Map']]:[['W A S D',d?'Drive':'Move'],['F',d?'Exit':'Enter'],['M','Map']]
    if(!pad&&d)defs.splice(1,0,['Mouse','Look'])
    this.lastRoom=this.g.hotel.getName(this.g)
    if(this.lastRoom)defs[1]=[pad?'RB':'E','Use']
    if(this.g.hotel.terrace(this.g))defs.splice(2,0,[pad?'X':'Space','Jump'])
    else if(this.g.hotel.upstairs(this.g))defs.splice(2,0,[pad?'LB':'Q','Records'])
    else if(!d)defs.splice(2,0,[pad?'← / →':'1 – 5','Equipment'],[pad?'LT + RT':'RMB + LMB','Aim & fire'])
    el('hints').innerHTML=defs.map(([k,label])=>'<kbd>'+k+'</kbd><span>'+label+'</span>').join('')
    const flying=this.lastFlight=this.g.flight.active
    const surfing=this.lastSurf=!!this.g.surf.active
    el('interface').classList.toggle('surfing',surfing)
    el('gas').hidden=!d;el('reverse').hidden=!d;el('sprint').hidden=d&&!flying&&!surfing
    el('steerLeft').hidden=!d;el('steerRight').hidden=!d;el('stick').hidden=d
    put('sprint',surfing?'Boost':flying?'Down':'Run')
    put('brake',flying?'Up':d&&!surfing?'Brake':'Jump');put('enter',d?'Exit':'Enter')
  }
  nextTime() {
    const g=this.g
    const options=[5,8.3,12.2,16.05,17.83,21.5]
    g.clock=options.find(t=>t>g.clock+.065)??options[0]
    g.say(clock(g.clock),g.district,2)
  }
  pause(value:boolean) {
    if(!value){this.outfits.close();this.book.close()}
    this.paused=value
    this.syncMouse()
    this.g.hotel.round?.pause(value)
    this.sound.pause(value)
    el('pauseMenu').hidden=!value
    el('interface').hidden=value
    this.control.clear()
    if(value){
      this.map.cityChart.open()
      if(this.g.active)this.saves.save(this.g)
      this.refresh()
      // The destination list collapses during a job. Keep route choices and
      // the exit action in view even after selecting the last item on mobile.
      if(this.g.jobs.cut.active||this.g.jobs.fresh.active)el('jobs').closest('aside')!.scrollTop=0
      el('resume').focus({preventScroll:true})
    }
    else this.view.canvas.focus({preventScroll:true})
  }
  refresh() {
    const g=this.g
    const pad=this.control.gamepad
    el('pauseMenu').classList.toggle('pad',pad)
    el('orlaRoute').hidden=g.jobs.busy
    el('orlaRoute').classList.toggle('tracked',g.goal?.key===orlaPoint.key)
    el('yardRoute').hidden=g.jobs.busy
    el('yardRoute').classList.toggle('tracked',g.goal?.key===fruitStand.key)
    el('garageRoute').hidden=g.jobs.busy
    el('bikeRoutes').hidden=g.jobs.busy
    for(const b of g.bikes.all){
      const key=bikePoint(b).key,button=el<HTMLButtonElement>(key)
      button.disabled=b===g.bikes.active
      button.classList.toggle('tracked',g.goal?.key===key)
    }
    const beach=g.surf.active??g.surf.closest(g.p)
    el('surfRoute').hidden=g.jobs.busy
    el('surfRoute').classList.toggle('tracked',g.goal?.key===boardPoint(beach).key)
    put('surfBeach',(g.surf.active?'Return to ':'Free board · ')+beach.home.name)
    this.flight.menu()
    this.gallery.refresh()
    el('clearRoute').hidden=g.jobs.racing
    put('mapHelp',g.jobs.foam.active?'Gold gates · Jump the striped buoys':g.jobs.cut.active?'Gold lane · Mint bypass':g.jobs.fresh.active?'Choose any numbered delivery':g.jobs.cloud.active?'Follow the gold line to East Point':g.flight.active?'Pick an H to fly to a pad':g.surf.active?'Pick a turquoise flag to ride back to shore':g.jobs.tide.active?'Follow the coral line through the gates':g.jobs.race.active?'Follow the green line to the next gate':pad?'LB / RB zoom · Y locate · X route':this.touch?'Pinch to zoom · Tap to route':'Scroll to zoom · Click to route')
    put('tow',g.jobs.foam.active?'Reset  ·  +4 s':g.hotel.round?'Leave set and recover':g.jobs.cut.active?'Recover and leave race':g.jobs.fresh.active?'Recover and cancel job':g.jobs.cloud.active?'Reset  ·  +4 s':g.flight.active?'Return to pad':g.surf.active?'Return to flag':g.jobs.tide.active?'Recover and leave race':g.jobs.race.active?'Recover  ·  +2.5 s':'Recover')
    const help=g.hotel.round?setGuide(this.book.device):g.gallery.active?this.gallery.guide(this.touch):pad?padGuide:this.touch?touchGuide:guide
    el('guide').innerHTML=help.map(([a,b])=>'<div>'+a+'<kbd>'+b+'</kbd></div>').join('')
    put('weather',g.storm?'Clear skies':'Rain')
    put('day',clock(g.clock)+'  ›')
    put('gameSpeed','Speed · '+g.timeScale+'×')
    el('gameSpeed').setAttribute('aria-pressed',String(g.timeScale===10))
    const pref=this.view.quality.preference
    put('quality','Graphics · '+pref[0].toUpperCase()+pref.slice(1))
    put('mute',this.sound.muted?'Unmute':'Mute')
    el('station').hidden=g.hotel.terrace(g)
    put('station',stations[g.hotel.upstairs(g)?g.hotel.station:this.sound.station]?.name??'Radio off')
    put('stamp','$'+g.funds.toLocaleString('en-US'))
    put('where',g.hotel.round?'Skyline Set  ·  '+g.hotel.round.points.toLocaleString('en-US')+' points':g.street+' · '+g.district)
    this.progress.refresh()
    this.outfits.refresh()
    const jobs=el('jobs')
    jobs.replaceChildren()
    for(const a of g.jobs.displayed){
      if(g.jobs.current&&a!==g.jobs.current)continue
      const button=document.createElement('button')
      button.id='job-'+a.id
      const record=g.jobs.records[a.id]
      const tracked=g.jobs.tracked===a.id
      const active=g.jobs.current===a
      button.classList.toggle('tracked',tracked||active)
      const detail=a===g.jobs.foam?(record?(record.gold?'Gold  ·  ':'')+clockText(record.best,true):'Skimmer  ·  Up to $'+g.jobs.foam.maxPay):
        a===g.jobs.cut?(record?cutMedal(record.best,record.gold)+'  ·  '+clockText(record.best,true):'Park run  ·  $'+g.jobs.cut.maxPay):
        a===g.jobs.fresh&&!record?'Up to $'+g.jobs.fresh.maxPay:
        a===g.jobs.cloud&&!record?'H4  ·  Up to $'+g.jobs.cloud.maxPay:
        a===g.jobs.tide&&!record?'Run + swim  ·  $'+g.jobs.tide.maxPay(false):
        a===g.jobs.sunline?'Ride '+g.jobs.sunline.number+'/10  ·  $'+a.reward+'+':
        record?(a===g.jobs.fresh&&record.gold?'Gold  ·  ':'')+clockText(record.best,true):'$'+a.reward
      button.textContent=a.title+'  ·  '+(active?'Resume':detail)
      button.classList.toggle('sunline',a===g.jobs.sunline)
      button.classList.toggle('tide',a===g.jobs.tide)
      button.classList.toggle('cut',a===g.jobs.cut)
      button.classList.toggle('foam',a===g.jobs.foam)
      button.classList.toggle('cloud',a===g.jobs.cloud)
      button.onclick=()=>{
        if(!active&&a===g.jobs.foam)g.jobs.foam.track(g)
        else if(!active)g.jobs.track(a)
        else {const target=a.marker(g);if(target)g.jobs.guide({...target,name:target.label,job:true},true)}
        this.pause(false)
      }
      jobs.append(button)
    }
    const fresh=g.jobs.fresh
    for(const order of fresh.remaining){
      const button=document.createElement('button')
      button.id='drop-'+order.symbol
      button.className='delivery'
      button.classList.toggle('tracked',g.goal?.key===order.key)
      button.textContent=order.symbol+'  ·  '+order.label+'  ·  '+readableDistance(dist(g.p,order))
      button.onclick=()=>{fresh.select(g,order);this.pause(false)}
      jobs.append(button)
    }
    if(g.jobs.current){
      const quit=document.createElement('button')
      quit.id='leaveJob'
      quit.className='abandon'
      quit.textContent=g.jobs.racing?'Leave race':'Abandon job'
      quit.onclick=()=>{
        if(g.jobs.current)g.jobs.end(false,'You left the event.')
        this.pause(false)
      }
      jobs.append(quit)
    }
    el('workList').hidden=!jobs.childElementCount
    this.map.cityChart.pad=pad
    this.map.draw(0,true)
  }
  private activity(){
    const g=this.g,j=g.jobs
    const speaking=j.talk.remaining>0&&!j.locked
    el('interface').classList.toggle('talking',speaking)
    el('subtitle').hidden=!speaking
    if(speaking){put('speaker',j.talk.who);put('line',j.talk.line)}
    const task=j.task
    el('work').hidden=!task||j.locked||j.racing
    if(task){
      el('work').classList.toggle('first',!g.goal)
      put('jobTitle',task.title);put('jobTime',task.counter??'')
      el('jobTime').classList.toggle('warn',!!task.warn)
      el('jobTime').hidden=!task.counter
      put('directive',task.objective)
      put('secondary',task.aside??'')
      el('secondary').hidden=!task.aside
    }
    const fare=j.sunline.fare
    el('fare').hidden=!fare
    el('work').classList.toggle('sunline',!!fare)
    el('nav').classList.toggle('sunline',!!g.goal?.job&&j.marker?.color==='blue')
    if(fare){
      put('stars','★'.repeat(fare.stars))
      put('lostStars','★'.repeat(5-fare.stars))
      put('fareTotal','$'+fare.total)
      const bar=el('comfort').firstElementChild as HTMLElement
      bar.style.transform='scaleX('+fare.score/100+')'
      bar.style.background=fare.stars<3?'#ff8a75':''
      const label=fare.late?'Late':fare.circuit?'Circuit':fare.connection?'Streak +$'+fare.connection:'Ride '+j.sunline.number+'/10'
      put('fareDetail',label+'  ·  $'+fare.tip+' tip')
    }
    const beat=j.night.beat
    el('interface').classList.toggle('inDeck',beat.active)
    el('deck').hidden=!beat.active
    el('skip').hidden=!beat.active
    const down=g.falls.has(g.hero)
    el('use').hidden=!j.action||down
    const pad=this.control.gamepad
    put('use',beat.active?'Sync':'Use')
    if(beat.active) {
      paintBeat(el<HTMLCanvasElement>('dial'),beat)
      put('beatKey',pad?'RB':this.touch?'Sync':'E')
      put('skipKey',pad?'B':this.touch?'Skip':'X')
      put('tapeTime',clockText(beat.life,true))
      put('beatCaption',beat.feedback>0?beat.good?'On beat':'Missed':'Match the beat')
    }
    const prompt=el('prompt')
    const bike=g.bikes.nearby,f=g.flight,board=g.surf.nearby
    // A street landing can put the cabin inside a job's approach radius.
    // Keep the boarding key visible. The separate Use button still works.
    const atCabin=f.near&&!f.next
    const action=atCabin?null:j.action,vault=j.locked||atCabin?null:g.traversal.hint
    const air=j.cloud.active?'Reset':f.active?f.landed?'Exit':f.auto?'Cancel':'Land':f.next?'Call':'Fly'
    put('enter',board?g.surf.recalling?'Call':'Ride':g.surf.active?j.foam.active?'Reset':'Swim':f.active||f.near?air:g.bikes.active?'Step off':g.ride?'Exit':bike?'Ride':'Enter')
    if(!g.driving)put('brake',vault?'Vault':'Jump')
    prompt.hidden=down||beat.active||f.active&&!action||(!f.near&&!board&&!action&&(!g.nearby&&!bike||j.tide.active||j.cut.active)&&!vault)
    if(!prompt.hidden){
      const key=action?(pad?'RB':this.touch?'Use':'E'):vault?(pad?'X':this.touch?'Tap':'Space'):(pad?'Y':this.touch?board?g.surf.recalling?'Call':'Ride':f.near?air:bike?'Ride':'Enter':'F')
      const label=action?.label??(board?(this.touch?'':g.surf.recalling?'Call ':'Ride ')+'Skimmer':f.near?this.touch?'Aster H4':f.title:vault?'Vault '+(vault.style==='bars'?'rail':vault.style):bike?(this.touch?'':'Ride ')+bike.model.name:(this.touch?'':'Enter ')+g.nearby?.model.name)
      const value='<kbd>'+key+'</kbd> '+label
      if(prompt.innerHTML!==value)prompt.innerHTML=value
    }
    el('hints').style.opacity=speaking||j.busy||action||vault||g.traversal.active||g.access||g.active&&g.time>5.4?'0':'1'
  }
  private syncMouse(){
    const {garage,gallery,hotel}=this.g
    this.control.setPlaying(!this.paused&&!garage.active&&!gallery.active&&!hotel.page&&!hotel.ride&&!hotel.round)
  }
  draw() {
    this.syncMouse()
    if(this.hotel.draw())return
    if(this.garage.draw())return
    if(this.gallery.draw(this.touch))return
    const g=this.g
    if(g.hotel.getName(g)!==this.lastRoom||g.driving!==this.lastDrive||g.flight.active!==this.lastFlight||!!g.surf.active!==this.lastSurf||this.control.gamepad!==this.lastPad)this.hints()
    const racing=g.jobs.racing
    el('enter').hidden=!!g.hotel.getName(g)&&!g.flight.near||!!g.surf.active&&(!g.surf.mounted||g.surf.airborne)||g.falls.has(g.hero)||!!g.access||g.bikes.mounting||!!g.flight.boarding||g.wheel.active||racing&&!g.jobs.cloud.active&&!g.jobs.foam.active||g.jobs.sunline.active
    el('info').hidden=racing
    el('hints').hidden=racing||g.falls.has(g.hero)||g.flight.active||g.flight.near||!!g.surf.active
    const cam=this.view.camera
    const mirror=this.view.rearView,button=el('rearView')
    button.hidden=!cam.carPOV||!mirror||!mirror.active&&!this.control.has('KeyB')
    if(mirror&&mirror.rect!==this.mirrorBounds){
      const r=this.mirrorBounds=mirror.rect
      Object.assign(button.style,{left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'})
    }
    this.race.update(g,cam,this.control.gamepad?'pad':this.touch?'touch':'keyboard')
    if(g.time-this.lastMap>=1/30||g.time===0){
      this.map.draw(cam.yaw+(this.control.has('KeyB')?PI:0))
      this.lastMap=g.time
    }
    el('nav').hidden=!g.goal||g.hotel.upstairs(g)||g.jobs.locked||g.wheel.active||racing
    el('objective').hidden=true
    if(g.goal&&!g.hotel.upstairs(g)&&!g.wheel.active&&!racing){
      put('routeLength',readableDistance(g.distance))
      put('destination',g.goal.name)
      const p=g.route.find(q=>dist(q,g.p)>(g.interior?1.5:12))??g.goal
      const h=angle(bearing(g.p,p)-cam.yaw)
      el('navArrow').style.transform='rotate('+h+'rad)'
      const goal=g.goal
      const q=this.screen.set(goal.x,goal.y??(g.interior?2.19:2.72),goal.z).project(cam.view)
      const d=dist(goal,g.p)
      if(!g.jobs.locked&&q.z<1&&abs(q.x)<.91&&abs(q.y)<.89&&d<76&&d>(g.ride?6.4:1.98)) {
        const flag=el('objective')
        flag.hidden=false
        flag.style.left=(q.x+1)*50+'%'
        flag.style.top=(1-q.y)*50+'%'
        const marker=g.jobs.marker
        const icon=marker&&marker.key===goal.key?marker.symbol:'◆'
        flag.classList.toggle('tide',marker?.key===goal.key&&(marker?.key==='tide-start'||marker?.key==='cut-start'))
        flag.classList.toggle('mint',!!marker&&marker.color==='mint')
        flag.classList.toggle('sunline',marker?.key===goal.key&&marker?.color==='blue')
        const txt='<b>'+icon+'</b>'+readableDistance(d)
        if(flag.innerHTML!==txt)flag.innerHTML=txt
      }
    }
    put('money','$'+g.funds.toLocaleString('en-US'))
    const heat=g.heat?'★'.repeat(g.heat)+'<i>'+'★'.repeat(5-g.heat)+'</i>':''
    if(el('heat').innerHTML!==heat)el('heat').innerHTML=heat
    el('chase').hidden=!g.heat
    if(g.heat) {
      const hold=g.law.arrest>0
      const search=!hold&&g.law.searching
      const state=hold?'Arrest in progress':search?'Losing heat':g.law.closest<Infinity?'In pursuit':'Reported'
      put('responseName',responseNames[g.heat])
      put('pursuitStatus',state)
      const bar=el('pursuitProgress')
      bar.parentElement!.hidden=!hold&&!search
      bar.style.transform='scaleX('+(hold?g.law.arrest:g.law.fade)+')'
      el('chase').style.color=hold?'#ff9380':search?'#a3ffdf':'#fff9ec'
    }
    put('street',g.room??g.street+'  ·  '+g.district)
    el('health').style.transform='scaleX('+g.hero.health*.01+')'
    el('condition').style.transform='scaleX('+g.lastRide.health*.01+')'
    el('condition').hidden=!g.ride
    el('cluster').hidden=!g.driving
    const vehicle=g.ride??g.bikes.active
    if(vehicle){
      const mph=g.mph
      put('mph',String(mph))
      const gear=mph<1?'N':vehicle.speed<0?'R':String(vehicle.gear)
      put('gear',gear)
      const revs=clamp(vehicle.rpm/(g.bikes.active?.model.redline??6520))
      el('revs').firstElementChild!.setAttribute('style','transform:scaleX('+revs+')')
      put('carName',vehicle.model.name)
    }
    const surf=g.surf
    const status=el('surfStatus')
    status.hidden=!surf.active
    if(surf.active){
      const pad=this.control.gamepad
      put('mph',String(surf.mph))
      put('gear',surf.boosting?'⚡':'≈')
      put('carName','Skimmer   ·   '+(surf.exhausted?'Charging':round(100*surf.charge)+'%'))
      el('revs').firstElementChild!.setAttribute('style','transform:scaleX('+surf.charge+')')
      el('cluster').classList.toggle('empty',surf.exhausted)
      const steer=pad?'Steer + X':this.touch?'Steer + Jump':'Steer + Space'
      const boost=pad?'A to boost':this.touch?'Hold Boost':'Shift to boost'
      const note=surf.airborne?abs(surf.spin)>.01?round(abs(surf.spin)*180/PI)+'°':'Air':surf.display>0?surf.result:
        surf.assisting?'Turning · '+(surf.danger||'Steer to take over'):surf.danger||
        (surf.distance<172?(surf.mph>=21?steer+' for 360':boost):'')
      status.hidden=!surf.mounted||!note||g.notice.life>0||g.jobs.foam.active
      status.classList.toggle('trick',surf.display>0||surf.airborne)
      put('surfStatus',note)
    }
    this.flight.draw(!this.touch&&!this.control.gamepad,this.control.gamepad)
    this.activity()
    this.action.draw(g,this.control,cam.yaw)
    const msg=el('message'),n=g.notice
    msg.hidden=n.life<=0
    if(n.life>0) {
      msg.querySelector('strong')!.textContent=n.title
      msg.querySelector('span')!.textContent=n.sub
      msg.style.opacity=String(min(n.life*2.2,1))
    }
    el('damage').style.opacity=String(max(g.shake*.72,g.combat.hurt*1.36))
  }
}
