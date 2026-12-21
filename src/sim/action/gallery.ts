import {abs,ceil,clamp,floor,hypot,max,min,mix,mod,sin,smooth} from '../../core/math'
import {DECK_Y,shops} from '../../world/pier'
import type {Game,Input} from '../game'
import {onFoot} from './combat'

// The right bay of Star Arcade, under the awning on the north side of Lido Pier.
export const arcade=shops[1]
export const bay=arcade.w*.245
export const arcadePoint={x:arcade.x+bay,z:arcade.z+arcade.d/2+1.9,y:DECK_Y+1.4,name:arcade.label,key:'arcade'}
export const board={w:960,h:500,duration:30,chain:2.5}
export const rails=[176,325,477]
export interface Cursor {x:number;y:number}
export interface GalleryInput {dx:number;dy:number;pointer?:Cursor;pulse:boolean}
export type Token='star'|'fish'|'shell'
export interface Target extends Cursor {
  kind:Token
  r:number
  rest:number
}
export interface Spark extends Cursor {
  age:number
  award:number
  kind?:Token
}

const lanes=[
  {kind:'star',y:111,r:42,speed:216,offset:256},
  {kind:'fish',y:258,r:51,speed:-152,offset:82},
  {kind:'shell',y:404,r:54,speed:121,offset:365},
] as const

/** Cabinet coordinates only. A light pulse never queries the street, consumes
 * the hero's charge, or enters the encounter and pursuit systems. */
export class Gallery {
  phase:'idle'|'ready'|'play'|'result'='idle'
  readonly targets:Target[]=[]
  readonly sparks:Spark[]=[]
  readonly cursor:Cursor={x:board.w/2,y:board.h/2}
  elapsed=0
  score=0
  hits=0
  shots=0
  streak=0
  longest=0
  chain=0
  best=0
  newBest=false
  private delay=0
  private waitForRelease=false
  private walkReady=false
  get active(){return this.phase!=='idle'}
  get remaining(){return board.duration-max(0,this.elapsed)}
  get multiplier(){return min(4,1+floor(this.streak/3))}
  get aligned(){
    const {x,y}=this.cursor
    return this.targets.find(t=>t.r>=1&&hypot(t.x-x,t.y-y)<=t.r)
  }
  private atCounter(g:Game){
    const h=g.hero
    return abs(h.x-arcadePoint.x)<3.22&&abs(h.z-arcadePoint.z)<2.28&&abs(h.y-DECK_Y)<.19&&
      !g.heat&&!g.jobs.busy&&!g.combat.defeated&&onFoot(g)
  }
  canOffer(g:Game){return !this.active&&this.atCounter(g)}
  begin(g:Game){
    if(!this.canOffer(g))return
    g.hero.speed=g.hero.h=0
    g.combat.aim=null
    g.combat.focus=0
    this.start(g)
  }
  private reset(){
    this.targets.length=this.sparks.length=0
    this.cursor.x=board.w/2
    this.cursor.y=board.h/2
    this.score=this.shots=this.hits=this.streak=this.longest=0
    this.elapsed=this.chain=this.delay=0
    this.walkReady=this.newBest=false
  }
  close(){
    if(!this.active)return
    this.reset()
    this.phase='idle'
    this.waitForRelease=true
  }
  private start(g:Game){
    this.reset()
    this.phase='ready'
    this.elapsed=-3
    for(const {kind} of lanes){
      for(let i=0;i<2;i++)this.targets.push({kind,x:0,y:0,r:0,rest:0})
    }
    this.move(0)
    g.cue('count')
  }
  private move(dt:number){
    const t=max(0,this.elapsed)
    // Integrate the increasing belt speed analytically. The two tokens on
    // each belt stay half a circuit apart, even when one has been knocked down.
    for(const [i,target] of this.targets.entries()){
      const lane=lanes[i>>1]
      const x=mod(lane.offset+lane.speed*t*(1+.26*t/board.duration)+(i%2)*board.w/2,board.w)
      target.x=x
      target.rest=max(0,target.rest-dt)
      const raised=smooth(0,74,min(x,board.w-x))*(1-smooth(0,.18,target.rest))
      target.r=lane.r*raised
      target.y=mix(rails[i>>1],lane.y+sin(t*(2.6+i*.17)+i*1.62)*15,raised)
    }
  }
  private pulse(g:Game){
    const {x,y}=this.cursor
    const hit=this.aligned
    this.shots++
    this.delay=.16
    g.cue('pulse')
    let award=0
    if(hit){
      hit.rest=1.35
      this.streak++
      this.longest=max(this.streak,this.longest)
      this.hits++
      this.chain=board.chain
      award=(hit.kind==='star'?200:100)*this.multiplier
      this.score+=award
      g.cue('sync')
    }else{
      this.streak=this.chain=0
      g.cue('offbeat')
    }
    this.sparks.push({x,y,age:0,award,kind:hit?.kind})
  }
  private tick(g:Game,i:Input,dt:number){
    if(this.phase==='result'){
      if(i.action)this.start(g)
      return
    }
    const pad=i.gallery
    if(pad){
      const step=dt*610/max(1,hypot(pad.dx,pad.dy))
      this.cursor.x=clamp(pad.pointer?.x??this.cursor.x+pad.dx*step,0,board.w)
      this.cursor.y=clamp(pad.pointer?.y??this.cursor.y+pad.dy*step,0,board.h)
    }
    if(this.phase==='ready'){
      const before=ceil(-this.elapsed)
      this.elapsed+=dt
      if(this.elapsed>=-1e-8){
        this.phase='play'
        this.elapsed=0
        g.cue('go')
      }else if(ceil(-this.elapsed)<before)g.cue('count')
      return
    }
    for(const p of this.sparks)p.age+=dt
    while(this.sparks[0]?.age>.65)this.sparks.shift()
    this.delay=max(0,this.delay-dt)
    this.chain=max(0,this.chain-dt)
    if(!this.chain)this.streak=0
    // Sample against the last displayed positions before advancing the belts.
    if(pad?.pulse&&!this.delay)this.pulse(g)
    this.elapsed+=dt
    if(this.remaining<=1e-8){
      this.phase='result'
      this.elapsed=board.duration
      this.newBest=this.score>this.best
      this.best=max(this.best,this.score)
      this.sparks.length=0
      g.cue(this.score?'success':'notice')
    }else this.move(dt)
  }
  /** Consume shared actions before movement, tumbles, street aim and job
   * prompts. Walking away is deliberate, even after sprinting up to the booth. */
  control(g:Game,i:Input,dt:number):Input|null {
    if(!this.active){
      if(!i.aim&&!i.fire)this.waitForRelease=false
      if(this.waitForRelease||i.action&&this.canOffer(g))return {...i,aim:false,fire:false}
      return i
    }
    const walking=hypot(i.steer,i.gas-i.brake)>.12
    if(!walking)this.walkReady=true
    if(i.cancel||i.recover||!this.atCounter(g)||this.walkReady&&walking){
      this.close()
      return {...i,aim:false,fire:false,action:false,interact:false,jump:false,tumble:false}
    }
    this.tick(g,i,dt)
    return null
  }
}
