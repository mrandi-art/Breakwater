import {bearing,PI,translate} from '../core/math'
import type {Solid} from '../world/spatial'
import {gridRival,throughGate,tideGates} from '../world/high-tide'
import {Gait} from './gait'
import {Traversal} from './vault'
import {moveRunner} from './runner'
import type {Runner} from './runner'
import type {Game,Hero} from './game'

/** Ivo uses the same movement and contact solver as the player. The controller
 * aims inside the gate posts, holds a lane and takes each barrier on approach. */
export class Surfer implements Runner {
  readonly gait=new Gait()
  readonly traversal=new Traversal()
  readonly hero:Hero={...gridRival,y:0,vy:0,speed:0,stride:0,swimming:false,grounded:true,health:100}
  private nearby:Solid[]=[]
  next=0
  finish=0
  private hold=.21
  get city(){return this.game.city}
  get autos(){return this.game.autos}
  get time(){return this.game.time}
  get rain(){return this.game.rain}
  constructor(private game:Game,readonly pro=false){
    this.hero.y=this.city.ground(this.hero)
  }
  cue(){}
  tick(dt:number,elapsed:number){
    const gate=tideGates[this.next],h=this.hero
    const target=gate?translate(gate,gate.h,.39,1.06):h
    const heading=!gate?h.h:this.next===0?-PI/2:bearing(h,target)
    const go=!!gate&&elapsed>=this.hold
    const pace=this.pro?.963:.847
    const jump=go&&this.next===0&&!this.traversal.active&&!!this.traversal.find(this,heading)
    const intent=go?pace:0
    moveRunner(this,{camera:heading,gas:intent,sprint:true,steer:0,brake:0,jump},dt,this.nearby)
    if(gate&&throughGate(h,gate)){
      this.next++
      if(this.next===tideGates.length)this.finish=elapsed
    }
    this.gait.update(this,dt)
  }
}
