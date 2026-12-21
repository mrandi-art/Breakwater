import {distSq,max,PI,sq} from '../core/math'
import type {Game,Input} from './game'
import {cabin,DECK_Y,nearestSeat,wheel} from '../world/pier'

/** Windward Star. World time drives all gondolas, including when off camera. */
export class Ferris {
  active=false
  age=0
  private slot=0
  private cooldown=0
  get remaining(){return max(0,wheel.period-this.age)}
  canOffer(g:Game){
    return !g.driving&&!g.jobs.busy&&!g.heat&&this.cooldown<=0&&distSq(g.p,wheel.platform)<sq(3.5)
  }
  board(g:Game){
    if(!this.canOffer(g))return
    if(g.funds<wheel.price){g.say('Not enough cash','Tickets are $'+wheel.price);return}
    this.active=true
    this.age=0
    this.slot=nearestSeat(g.time)
    g.funds-=wheel.price
    this.follow(g)
    g.cue('cash')
    g.say('Windward Star','−$12  ·  C changes the view',3.89)
  }
  private follow(g:Game){
    const at=cabin(g.time,this.slot)
    Object.assign(g.hero,{x:at.x+.36,z:at.z,y:at.y-wheel.drop,h:PI/2,speed:0,vy:0,grounded:true,swimming:false})
    g.nearby=null
  }
  tick(g:Game,i:Input,dt:number){
    this.cooldown=max(0,this.cooldown-dt)
    if(!this.active)return
    this.age+=dt
    this.follow(g)
    if(this.remaining<=0||this.age>.34&&(i.interact||i.cancel||i.recover)){
      this.exit(g)
    }
  }
  exit(g:Game){
    this.active=false
    this.cooldown=2.26
    this.age=0
    Object.assign(g.hero,wheel.platform,{y:DECK_Y,h:PI*.5,vy:0,speed:0})
    g.cue('notice');g.say('Lido Pier','Thanks for riding',2.25)
  }
}
