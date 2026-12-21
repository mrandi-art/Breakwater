import {Vector3} from 'three'
import type {Game} from '../sim/game'
import type {FollowCamera} from '../render/camera'
import {cloudGates,cloudLength} from '../world/cloudbreak'
import {airPay,foamGold,foamPenalty,foamSilver} from '../sim/jobs/foam-run'
import {goldCentres,goldTime} from '../sim/jobs/cloudbreak'
import {clockText} from '../sim/director'
import {cutGates,detour} from '../world/cut-through'
import {cutGold,cutSilver,cutLimit,cutVaultGoal} from '../sim/jobs/cut-through'
import {courseLength,tideGates} from '../world/high-tide'
import {PI,abs,angle,bearing,clamp,cos,dist,max,min,round,sin} from '../core/math'

const get=(id:string)=>document.getElementById(id)!
const put=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
const dir='M6 28V18Q6 11 13 11H27M20 4L27 11L20 18'
const straight='M16 29V4M7 13L16 4L25 13'
const back='M6 29V13A10 10 0 0 1 26 13V24 M20 18L26 24L31 18'
const check='M4 17L12 25L28 7'
const point=new Vector3()
const directionKeys=['W','WD','D','SD','S','SA','A','WA']
const colors=['#ffcc6f','#7ff8d9','#b5beff']

export class RaceHUD {
  private frame=get('race')
  private clock=get('raceTime')
  private section=get('raceGates')
  private place=get('racePlace')
  private series=get('raceName')
  private field=this.place.nextElementSibling!
  private nav=get('raceRoute')
  private icon=this.nav.querySelector('path')!
  private distance=this.nav.querySelector('span')!
  private key=get('raceKey')
  private count=get('raceCount')
  private number=this.count.querySelector('b')!
  private lights=this.count.querySelectorAll('i')
  private flash=get('raceTiming')
  private bar=get('raceProgress').firstElementChild as HTMLElement
  private labels=get('raceNames').querySelectorAll('span')
  private tip=get('raceTip')
  private lightsAt(grid:boolean,countdown:number,elapsed:number){
    const start=!grid&&elapsed<.94
    this.count.hidden=!grid&&!start
    if(!this.count.hidden){
      const n=Math.ceil(countdown)
      put(this.number,start?'GO':n<=3?String(n):'')
      this.count.classList.toggle('go',start)
      for(let i=0;i<3;i++)this.lights[i].classList.toggle('lit',start||n+i<=3)
      this.count.style.opacity=start?String(clamp((.94-elapsed)*3.5)):'1'
    }
  }
  private water(g:Game,cam:FollowCamera,device:'keyboard'|'touch'|'pad'){
    const r=g.jobs.foam,gate=r.gate,s=g.surf
    const grid=r.stage==='grid',jump=r.jumpNow(g),urgent=r.remaining<15
    const key=device==='keyboard'?'Space':device==='pad'?'X':'Jump'
    const reset=device==='keyboard'?'F':device==='pad'?'Y':'Reset'
    const active=r.flash>0
    for(const label of this.labels)label.hidden=true
    put(this.place,String(r.next+1))
    put(this.field,'/ '+r.course.gates.length)
    put(this.series,'FOAM RUN')
    put(this.clock,clockText(urgent?r.remaining:r.elapsed,true))
    this.clock.classList.toggle('red',urgent)
    this.bar.style.transform='scaleX('+r.progress+')'
    this.flash.classList.toggle('hit',active&&r.note.includes('$'))
    const best=g.jobs.records[r.id]?.best
    const target=r.gold?'GOLD PACE':!r.resets&&r.elapsed<foamGold?'GOLD '+foamGold+' s':
      r.elapsed<foamSilver?'SILVER '+foamSilver+' s':best?'BEST '+clockText(best,true):'FINISH'
    put(this.section,grid?r.course.name.toUpperCase():active?r.note.toUpperCase():
      r.airs+'/3 AIR   '+(r.spins?'360 ✓':'360 –')+'   '+target)
    this.lightsAt(grid,r.countdown,r.elapsed)
    this.nav.hidden=grid
    this.nav.classList.toggle('caution',r.missed||gate.air)
    this.key.hidden=!jump
    if(jump)put(this.key,key)
    if(this.icon.getAttribute('d')!==straight)this.icon.setAttribute('d',straight)
    this.icon.parentElement!.style.transform='rotate('+angle(bearing(g.p,gate)-cam.yaw)+'rad)'
    put(this.distance,(gate.finish?'Finish  ':gate.air?'Air  ':'')+round(dist(g.p,gate))+' m')
    const tip=grid?'Gold · 2 air gates, one 360, no resets · '+foamGold+' s':
      r.missed?'Missed gate · Turn back or '+reset+'  +'+foamPenalty+' s':
      s.airborne?(abs(s.spin)>.01?round(abs(s.spin)*180/PI)+'°':'Air')+(r.pending?'  ·  Land it':''):
      jump?key+' now   ·   Steer for 360':
      gate.air?'Jump between the striped buoys   +$'+airPay:
      r.next===0&&r.elapsed<2.5?'Through the gold buoys':gate.finish?'Through the finish arch':''
    this.tip.hidden=!tip
    this.tip.classList.toggle('missed',r.missed)
    this.tip.classList.toggle('jumpNow',jump)
    put(this.tip,tip)
  }
  private flight(g:Game,cam:FollowCamera,device:'keyboard'|'touch'|'pad'){
    const r=g.jobs.cloud,f=g.flight,gate=r.gate
    const grid=r.stage==='grid',direction=angle(bearing(f,gate)-cam.yaw)
    const dy=gate.y-f.y,height=round(abs(dy)),aligned=height<=2
    const reset=device==='keyboard'?'F':device==='pad'?'Y':'Reset'
    const climb=device==='keyboard'?'Space':device==='pad'?'A':'Up'
    const descend=device==='keyboard'?'Shift':device==='pad'?'X':'Down'
    const ahead=device==='keyboard'?'W':device==='pad'?'RT':'Go'
    for(const label of this.labels)label.hidden=true
    put(this.place,String(r.next+1))
    put(this.field,'/ '+cloudGates.length)
    put(this.series,'CLOUDBREAK')
    const hurry=r.remaining<21
    put(this.clock,clockText(hurry?r.remaining:r.elapsed,true))
    this.clock.classList.toggle('red',hurry)
    this.bar.style.transform='scaleX('+r.progress+')'
    this.flash.classList.toggle('hit',r.flash>.24)
    const best=r.best?'    PB  '+clockText(r.best,true):''
    const clean=r.flash>.18&&r.lastClean
    put(this.section,grid?(cloudLength/1000).toFixed(2)+' KM   /   PEARL TO EAST POINT':
      clean?'BULLSEYE   +$15':r.centres+(r.centres===1?' CENTRE':' CENTRES')+best)
    this.lightsAt(grid,r.countdown,r.elapsed)
    this.nav.hidden=grid
    this.nav.classList.toggle('caution',r.missed||height>12)
    if(this.icon.getAttribute('d')!==straight)this.icon.setAttribute('d',straight)
    this.icon.parentElement!.style.transform='rotate('+direction+'rad)'
    this.key.hidden=aligned
    if(!aligned)put(this.key,dy>0?climb:descend)
    const vertical=aligned?'Level':(dy>0?'↑ ':'↓ ')+height+' m'
    put(this.distance,round(dist(f,gate))+' m    '+vertical)
    this.tip.hidden=!grid&&!r.missed
    this.tip.classList.toggle('missed',r.missed)
    put(this.tip,grid?ahead+' to fly   ·   '+goldCentres+' centres in '+goldTime+' s without resets for gold':
      'Missed ring   ·   Turn back or press '+reset+'   +4 s')
  }
  private park(g:Game,cam:FollowCamera,device:'keyboard'|'touch'|'pad'){
    const r=g.jobs.cut,h=g.hero,grid=r.stage==='grid',split=r.next===1
    const gate=split&&dist(h,detour)<dist(h,r.gate)?detour:r.gate
    const d=dist(h,gate),yaw=angle(bearing(h,gate)-cam.yaw)
    const missed=r.missed&&!grid
    const sprint=device==='keyboard'?'Shift':device==='pad'?'A':'Full stick'
    const jump=device==='keyboard'?'Space':device==='pad'?'X':'Vault'
    const fast=!r.bypass&&r.elapsed<=cutGold&&!(r.next===7&&r.vaults<3)
    const target=fast?'GOLD '+cutGold+' s':r.elapsed<=cutSilver?'SILVER '+cutSilver+' s':'FINISH '+cutLimit+' s'
    put(this.series,'CUT THROUGH')
    put(this.field,'/ '+cutGates.length)
    put(this.place,String(r.next+1))
    put(this.clock,clockText(r.elapsed,true))
    const score=r.vaults+(fast&&r.vaults<cutVaultGoal?'/'+cutVaultGoal:'')
    put(this.section,score+' VAULTS    /    '+target)
    this.clock.classList.toggle('red',cutLimit-r.elapsed<12)
    this.flash.classList.toggle('hit',r.flash>.18)
    this.bar.style.transform='scaleX('+r.next/cutGates.length+')'
    this.lightsAt(grid,r.countdown,r.elapsed)
    const tip=grid?sprint+' to sprint  ·  '+jump+' at the stripes':
      missed?'Missed gate '+gate.number+'  ·  Turn back':
      r.next===0?jump+' at the stripes  ·  Clear '+cutVaultGoal+' on the fast route for gold':
      split?(h.z<413?'Gold lane ahead  ·  Mint bypass to the right':
        gate===detour?'Follow mint to gate 2':'Vault at each striped mark'):
      r.next===3?'Weave around the crates':r.next===7&&fast&&r.vaults<cutVaultGoal?'Vault the last two barriers':''
    this.tip.hidden=!tip
    this.tip.classList.toggle('missed',missed)
    put(this.tip,tip)
    this.key.hidden=device!=='keyboard'||grid||d<3.7
    if(!this.key.hidden)put(this.key,directionKeys[(round(yaw*4/PI)+8)%8])
    this.nav.hidden=grid
    if(!grid){
      if(this.icon.getAttribute('d')!==straight)this.icon.setAttribute('d',straight)
      this.icon.parentElement!.style.transform='rotate('+yaw+'rad)'
      this.nav.classList.toggle('caution',missed)
      put(this.distance,gate.label+'  ·  '+max(1,round(d))+' m')
    }
    for(const label of this.labels)label.hidden=true
    if(grid)return
    for(const [i,target] of (split?[r.gate,detour]:[gate]).entries()){
      if(dist(target,h)<3)continue
      point.set(target.x,3.23,target.z).project(cam.view)
      if(point.z>=1||abs(point.x)>.9||point.y>.56||point.y<-.53)continue
      // Mobile guidance occupies the upper third. Keep the painted number
      // on the post when its floating label would obscure the instructions.
      if(tip&&(device==='touch'||innerWidth<=720)&&point.y>.29)continue
      const label=this.labels[i]
      label.hidden=false
      label.style.left=(1+point.x)*50+'%'
      label.style.top=(1-point.y)*50+'%'
      label.style.opacity='1'
      label.style.color=i?'#73f5c7':'#ffcc63'
      put(label,split?target.label:String(target.number))
    }
  }
  private shore(g:Game,cam:FollowCamera,device:'keyboard'|'touch'|'pad'){
    const r=g.jobs.tide,ivo=r.rival!,gate=r.gate
    const grid=r.stage==='grid'
    const d=dist(g.hero,gate),yaw=angle(bearing(g.hero,gate)-cam.yaw)
    const split=round(abs(r.lead))
    const proximity=ivo.finish?'IVO FINISHED':split<1?'SIDE BY SIDE':split+' m '+(r.lead>0?'AHEAD':'BEHIND')
    put(this.field,'/ 2')
    put(this.series,r.pro?'HIGH TIDE PRO':'HIGH TIDE')
    put(this.place,String(r.position))
    put(this.clock,clockText(r.remaining<15?r.remaining:r.elapsed,true))
    this.clock.classList.toggle('red',r.remaining<15)
    this.bar.style.transform='scaleX('+clamp(r.metres/courseLength)+')'
    this.flash.classList.toggle('hit',r.flash>.21)
    const part=gate.kind==='buoy'?'SWIM':gate.kind==='finish'?'FINISH':'RUN'
    put(this.section,grid?'7 GATES   /   '+round(courseLength)+' m':part+'   '+(r.next+1)+' / '+tideGates.length+'    '+proximity)
    this.lightsAt(grid,r.countdown,r.elapsed)
    const past=(g.hero.x-gate.x)*sin(gate.h)-(g.hero.z-gate.z)*cos(gate.h)
    const missed=past>1.35&&d>2.12
    this.tip.hidden=!grid&&!missed
    this.tip.classList.toggle('missed',missed)
    const sprint=device==='keyboard'?'Shift to sprint':device==='pad'?'Hold A':'Full stick to sprint'
    put(this.tip,grid?sprint+'   ·   Beat Ivo with 3 vaults for gold':'Turn back for the gate')
    this.key.hidden=device!=='keyboard'||grid||d<3.7
    if(!this.key.hidden)put(this.key,directionKeys[(round(yaw*4/PI)+8)%8])
    this.nav.hidden=grid
    if(!grid){
      if(this.icon.getAttribute('d')!==straight)this.icon.setAttribute('d',straight)
      this.icon.parentElement!.style.transform='rotate('+yaw+'rad)'
      this.nav.classList.toggle('caution',missed)
      put(this.distance,r.next===0?'Vaults '+r.vaults+'/3':gate.label+'  ·  '+max(1,round(d))+' m')
    }
    for(const el of this.labels)el.hidden=true
    const h=ivo.hero,distance=dist(h,g.hero)
    if(distance<1.5||distance>62||ivo.finish)return
    point.set(h.x,h.y+(h.swimming?1.72:2.11),h.z).project(cam.view)
    if(point.z>=1||abs(point.x)>.9||point.y>.57||point.y<-.55)return
    const tag=this.labels[0]
    tag.hidden=false
    tag.style.left=(1+point.x)*50+'%'
    tag.style.top=(1-point.y)*50+'%'
    tag.style.opacity=String(grid?.72:.91)
    tag.style.color='#ffb293'
    put(tag,'Ivo')
  }
  update(g:Game,cam:FollowCamera,device:'keyboard'|'touch'|'pad'){
    const r=g.jobs.race,p=r.player,tide=g.jobs.tide.active
    this.frame.hidden=!g.jobs.racing
    this.frame.classList.toggle('foam',g.jobs.foam.active)
    this.frame.classList.toggle('cloud',g.jobs.cloud.active)
    this.frame.classList.toggle('tide',tide)
    this.frame.classList.toggle('cut',g.jobs.cut.active)
    if(g.jobs.foam.active){this.water(g,cam,device);return}
    if(g.jobs.cut.active){this.park(g,cam,device);return}
    if(g.jobs.cloud.active){this.flight(g,cam,device);return}
    if(tide){this.shore(g,cam,device);return}
    const reset=device==='keyboard'?'R':'Open map'
    this.key.hidden=true
    if(!r.active||!p)return
    put(this.field,'/ 4')
    const grid=r.stage==='grid'
    const start=!grid&&r.elapsed<.94
    const current=r.gate,corner=r.corner
    const until=corner?max(0,corner.s-p.s):r.course.length-p.s
    const missed=r.missed
    const turn=!!corner&&until<219
    const warn=turn&&until<max(35,g.mph*.77)
    const distTo=round(max(0,missed?dist(g.p,current):until))
    put(this.series,(r.pro?'PRO  /  ':'')+'TWIN BRIDGES')
    put(this.place,String(r.position))
    put(this.clock,clockText(max(0,r.remaining<30?r.remaining:r.elapsed),true))
    this.clock.classList.toggle('red',r.remaining<30)
    put(this.section,'GATE  '+min(r.nextGate+1,r.course.gates.length)+' / '+r.course.gates.length+(r.best?'     PB  '+clockText(r.best,true):''))
    this.flash.classList.toggle('hit',r.flash>.26)
    this.bar.style.transform='scaleX('+clamp(p.s/r.course.length)+')'
    this.lightsAt(grid,r.countdown,r.elapsed)
    this.tip.hidden=!grid&&!missed
    this.tip.classList.toggle('missed',missed)
    put(this.tip,grid?'21 gates    ·    2.74 km    ·    $900 top prize':'Turn around    ·    '+reset+' to recover  +2.5 s')
    this.nav.hidden=grid||start
    if(!this.nav.hidden){
      this.nav.classList.toggle('caution',missed||warn)
      const path=missed?back:!corner?check:turn?dir:straight
      if(this.icon.getAttribute('d')!==path)this.icon.setAttribute('d',path)
      this.icon.parentElement!.style.transform=turn&&!missed&&corner.turn<0?'scaleX(-1)':''
      put(this.distance,turn&&!missed&&distTo<15?'Now':distTo+' m')
    }
    const show:HTMLSpanElement[]=[]
    r.rivals.forEach((rival,index)=>{
      const el=this.labels[index],a=rival.car,d=dist(a,g.p)
      el.hidden=true
      if(rival.finished||d>79||d<3.3||!g.city.isFree(a,.22))return
      point.set(a.x,a.y+a.model.height+.62,a.z).project(cam.view)
      if(point.z>=1||abs(point.x)>.91||point.y>.66||point.y<-.52||g.city.trace(cam.view.position,a,2.2,.13,true)<.985)return
      let top=(1-point.y)*50
      const left=(point.x+1)*50
      for(const prev of show)if(abs(parseFloat(prev.style.left)-left)<6.4&&abs(parseFloat(prev.style.top)-top)<4.3)top-=4.3
      el.hidden=false
      el.style.left=left+'%'
      el.style.top=top+'%'
      el.style.opacity=String(min(clamp((80-d)/20),.92))
      el.style.color=colors[index]
      put(el,rival.name)
      show.push(el)
    })
  }
}
