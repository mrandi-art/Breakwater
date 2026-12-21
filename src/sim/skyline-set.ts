import {abs,floor,min} from '../core/math'
import type {Game,Input} from './game'

// One symbol per quarter note. A dot leaves space for the backing band.
// Consecutive notes never share a scoring window, even at 8 fps.
const warmup='D.D.B.B.DDBB'
const score='D.B.DDBBDB.DBDB.D.BBDDB.DBDBDDBD'
export const topSet=score.replaceAll('.','').length*100
// Reject impossible imported records, including an otherwise in-range
// score that cannot be made with the chart's 65- and 100-point hits.
export function validSet(value:unknown):value is number{
  if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>topSet)return false
  for(let high=0;high<=value;high+=100){
    if((value-high)%65===0&&high/100+(value-high)/65<=topSet/100)return true
  }
  return false
}
export type Lane='D'|'B'
type Note={lane:Lane,at:number}
type Verdict='Perfect'|'Early'|'Late'|'Miss'|'Other side'
export const leadIn=4

export class SkylineSet {
  readonly notes:Note[]=[]
  readonly period:number
  readonly span:number
  private readonly window:number
  time=0
  beat=-1
  next=0
  points=0
  hits=0
  perfect=0
  combo=0
  streak=0
  feedback:Verdict|null=null
  flash=0
  played:Lane|null=null
  playedAt=-1
  best=false
  paused=false
  private countdown=0
  constructor(readonly practice:boolean){
    const pattern=practice?warmup:score
    this.period=practice?.8:.6
    this.window=practice?.29:.21
    this.span=(leadIn+pattern.length)*this.period
    for(let i=0;i<pattern.length;i++){
      const lane=pattern[i]
      if(lane==='D'||lane==='B')this.notes.push({lane,at:(leadIn+i)*this.period})
    }
  }
  get count(){
    return this.countdown>0?Math.ceil(this.countdown/this.period):Math.max(0,leadIn-Math.max(0,this.beat))
  }
  get resuming(){return this.countdown>0}
  pause(value:boolean){
    if(this.paused&&!value)this.countdown=2*this.period
    this.paused=value
  }
  private finish(g:Game,grade:Verdict){
    const note=this.notes[this.next++]
    this.flash=.39
    this.feedback=grade
    if(grade==='Miss'||grade==='Other side'){
      this.combo=0
      return
    }
    this.hits++
    this.played=note.lane
    this.playedAt=this.time
    this.combo++
    this.streak=Math.max(this.combo,this.streak)
    if(grade==='Perfect')this.perfect++
    this.points+=grade==='Perfect'?100:65
    g.cue(note.lane==='D'?'altaDrum':'altaBell')
  }
  advance(g:Game,i:Input,dt:number){
    if(this.paused)return false
    if(this.countdown>0){
      const before=this.count
      this.countdown=Math.max(0,this.countdown-dt)
      if(this.count!==before)g.cue('altaCount')
      return false
    }
    // Grade the key edge against the displayed frame before advancing.
    // Controls.sample retains taps between paints. Neither wall time
    // nor Web Audio can advance the score while the map is open.
    if(this.next<this.notes.length&&(i.jump||i.action)){
      const note=this.notes[this.next]
      const diff=this.time-note.at
      if(abs(diff)<=this.window+1e-7){
        const correct=note.lane==='D'?i.jump&&!i.action:i.action&&!i.jump
        this.finish(g,!correct?'Other side':abs(diff)<=.095?'Perfect':diff<0?'Early':'Late')
      }
    }
    this.time=min(this.span,this.time+dt)
    this.flash=Math.max(0,this.flash-dt)
    const beat=floor((this.time+1e-7)/this.period)
    if(beat!==this.beat&&beat<Math.round(this.span/this.period)){
      this.beat=beat
      g.cue(beat<leadIn?'altaCount':'altaBeat')
    }
    while(this.next<this.notes.length&&this.time-this.notes[this.next].at>this.window+1e-7)this.finish(g,'Miss')
    return this.time>=this.span
  }
}
