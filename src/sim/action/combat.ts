import {abs,angle,bearing,clamp,cos,damp,dist,distSq,hypot,max,sin} from '../../core/math'
import type {Pos} from '../../core/math'
import type {Game,Input} from '../game'
import type {Officer,Unit} from '../pursuit'
import {lerpPoint,playerTrace,pulseStart,trace} from './trace'
import {openView} from './officers'
import {Loadout} from './loadout'
import type {Gun} from './loadout'
import type {Contact,Surface} from './trace'

export interface Pulse {
  from:Pos
  to:Pos
  time:number
  patrol:boolean
  gun?:Gun
  scatter?:boolean
  kind:Surface
}
interface Warning {
  attack:'baton'|'gunfire'
  unit:Unit
  officer:Officer
  point:Pos
  elapsed:number
  duration:number
}

export function onFoot(g:Game){
  return !g.driving&&!g.access&&!g.wheel.active&&!g.garage.active&&!g.jobs.locked&&!g.jobs.tide.active&&!g.jobs.cut.active&&
    !g.jobs.race.active&&!g.traversal.active&&!g.hero.swimming&&g.hero.grounded&&!g.falls.has(g.hero)
}

/** One shared, visible warning at a time. Cadence and reactions depend on
 * simulation time alone, independent of how many frames the browser draws. */
export class Combat {
  readonly pulses:Pulse[]=[]
  aim:Contact|null=null
  focus=0
  kick=0
  toss=0
  readonly kit=new Loadout()
  get charge(){return this.kit.count}
  hit=0
  hurt=0
  hurtFrom=0
  warning:Warning|null=null
  defeated=0
  private reply=0
  private report=0
  private previous?:Officer
  private stagger=0

  clear(){
    this.reply=this.report=this.defeated=this.stagger=0
    this.aim=this.warning=null
    this.previous=undefined
    this.focus=this.hurt=this.hit=this.kick=this.toss=0
    this.pulses.length=0
  }
  private emit(g:Game,from:Pos,hit:Contact,gun?:Gun,scatter=false){
    const patrol=!gun
    this.pulses.push({from,to:hit.point,kind:hit.kind,time:g.time,patrol,gun,scatter})
    if(this.pulses.length>16)this.pulses.shift()
    if(scatter)return
    g.cue(gun??'gunshot')
    for(const w of g.crowd.people){
      if(distSq(w,from)>13**2&&distSq(w,hit.point)>8**2)continue
      w.idle=0
      w.panic=max(w.panic,3.6)
    }
  }
  private reportShot(g:Game,kind:Surface){
    const law=g.law
    const severity=kind==='officer'||kind==='pedestrian'?3:2
    if(!g.heat||this.report<=0||g.heat<severity){
      law.cooldown=0
      law.report(g,severity)
      this.report=3.6
    }
  }
  private fire(g:Game,hit:Contact){
    const from=pulseStart(g.hero)
    const item=this.kit.item.id
    this.kick=1
    if(item==='rpg'||item==='molotov'){
      if(item==='molotov')this.toss=.56
      g.cue(item)
      this.reportShot(g,hit.kind)
      g.effects.launch(g,item,from,hit)
      return
    }
    const gun=item
    this.emit(g,from,hit,gun)
    this.contact(g,hit,gun)
    let severity=hit.kind
    if(gun==='shotgun'){
      const dx=hit.point.x-from.x,dy=hit.point.y-from.y,dz=hit.point.z-from.z
      const d=max(.001,hypot(dx,dy,dz))
      const impacted=new Set([hit.actor])
      if(d>.6)for(let k=0;k<6;k++){
        const a=k*Math.PI/3+.32,x=cos(a)*.084
        const edge=trace(g,from,{x:from.x+36*(dx/d+x*cos(g.hero.h)),y:from.y+36*(dy/d+.07*sin(a)),
          z:from.z+36*(dz/d+x*sin(g.hero.h))},g.hero)
        this.emit(g,from,edge,gun,true)
        if(edge.actor){
          if(impacted.has(edge.actor))continue
          impacted.add(edge.actor)
          severity=edge.kind
        }
        this.contact(g,edge,gun,true)
      }
    }
    this.reportShot(g,severity)
  }
  private contact(g:Game,hit:Contact,gun:Gun,scatter=false){
    const actor=hit.actor
    if((hit.kind==='officer'||hit.kind==='pedestrian')&&actor){
      g.falls.kill(g,actor,bearing(g.hero,actor),gun==='shotgun'?5.8:4.1)
      this.hit=hit.kind==='officer'?.21:.19
    }else if(hit.car){
      const c=hit.car,p=hit.point
      g.effects.damage(g,c,gun==='shotgun'?(scatter?8:26):gun==='revolver'?34:14,p)
      this.hit=.15
      const u=g.law.units.find(unit=>unit.car===c)
      if(u&&!u.officer)u.disabled=max(u.disabled,.62)
    }
  }
  update(g:Game,i:Input,dt:number){
    while(this.pulses.length&&g.time-this.pulses[0].time>.34)this.pulses.shift()
    this.hit=max(0,this.hit-dt)
    this.hurt=max(0,this.hurt-dt)
    this.kick=max(0,this.kick-dt*6.6)
    this.toss=max(0,this.toss-dt)
    this.report=max(0,this.report-dt)
    this.stagger=max(0,this.stagger-dt)
    const ready=!this.defeated&&!g.gallery.active&&!g.hotel.upstairs(g)&&onFoot(g)
    if(this.kit.update(dt,ready?i:undefined))g.cue('equip')
    if(this.defeated>0){
      this.defeated=max(0,this.defeated-dt)
      if(!this.defeated)g.rescue()
      return
    }
    const aiming=i.aim&&ready
    this.focus=damp(this.focus,aiming?1:0,aiming?17:14,dt)
    if(!aiming){
      this.aim=null
      if(this.focus<.001||g.driving||g.access||g.hero.swimming||g.traversal.active||g.falls.has(g.hero))this.focus=0
      return
    }
    g.hero.h=i.camera
    this.aim=playerTrace(g,i.camera,i.sight)
    if(i.fire&&this.kit.spend())this.fire(g,this.aim)
  }
  private cancelWarning(){
    this.warning=null
    this.reply=.42
  }
  standDown(a:Officer){
    if(this.warning?.officer===a)this.cancelWarning()
    if(this.previous===a)this.previous=undefined
  }
  private eligible(g:Game,u:Unit){
    const a=u.officer
    if(!a||!u.seen||u.disabled>0||g.falls.has(a))return false
    const d=dist(a,g.hero)
    if(d>(g.heat===1?1.34:24+g.heat*2)||abs(angle(bearing(a,g.hero)-a.h))>.7)return false
    return openView(g,a)
  }
  private centre(g:Game):Pos{
    return {x:g.hero.x,y:g.hero.y+1.18,z:g.hero.z}
  }
  respond(g:Game,dt:number){
    this.reply=max(0,this.reply-dt)
    const incoming=g.law.tanks.warning||g.effects.flights.some(f=>f.type==='tank')
    if(this.defeated||!g.heat||g.law.searching||incoming||!onFoot(g)){
      if(this.warning)this.cancelWarning()
      return
    }
    const attack=g.heat===1?'baton':'gunfire'
    if(this.warning){
      const w=this.warning
      if(w.attack!==attack||!g.law.units.includes(w.unit)||w.unit.officer!==w.officer||!this.eligible(g,w.unit)){
        this.cancelWarning()
        return
      }
      w.elapsed+=dt
      if(w.elapsed<w.duration)return
      this.warning=null
      this.previous=w.officer
      w.officer.attackEnd=g.time
      if(attack==='baton'){
        this.reply=1.04
        if(dist(w.point,g.hero)<.59)this.damage(g,w.officer,true)
        return
      }
      // Commit to the previewed point. A sidestep during the warning works.
      const from=pulseStart(w.officer)
      const hit=trace(g,from,lerpPoint(from,w.point,1.4),w.officer)
      this.reply=1.51-.135*g.heat
      if(hit.kind==='pedestrian'||hit.kind==='officer')return
      this.emit(g,from,hit)
      if(hit.actor===g.hero)this.damage(g,w.officer)
      return
    }
    if(this.reply>0||g.law.triggerGrace>.7)return
    let best:Unit|undefined,score=Infinity
    for(const u of g.law.units){
      if(!this.eligible(g,u))continue
      const value=dist(u.officer!,g.hero)+(this.previous===u.officer?11:0)
      if(value<score){score=value;best=u}
    }
    if(!best)return
    this.warning={attack,unit:best,officer:best.officer!,point:this.centre(g),elapsed:0,
      duration:attack==='baton'?.53:1.03-g.heat*.058}
    g.cue('warning')
  }
  injury(g:Game,p:Pos,amount:number,fall:boolean){
    if(this.defeated||!amount)return
    this.hurt=.49
    this.hurtFrom=bearing(g.p,p)
    g.hero.health=max(0,g.hero.health-amount)
    g.cue('hit')
    if(!g.hero.health||fall){
      this.aim=null
      this.focus=0
      this.warning=null
      g.falls.knock(g,g.hero,bearing(p,g.hero),5.85,1.15)
    }
    if(!g.hero.health)this.defeated=1.32
  }
  private damage(g:Game,a:Officer,baton=false){
    const h=g.hero
    this.hurt=.49
    this.hurtFrom=bearing(h,a)
    h.health=clamp(h.health-(baton?9:12+2*g.heat),0,100)
    g.shake=max(g.shake,baton?.32:.48)
    g.cue(baton?'baton':'hit')
    if(baton&&h.health>0)return
    if(h.health>0&&!this.stagger){
      this.stagger=3.6
      return
    }
    this.stagger=0
    this.aim=null
    this.focus=0
    g.falls.knock(g,h,bearing(a,h),4.85,.86)
    if(!h.health)this.defeated=1.06
  }
}
