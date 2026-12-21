import {clamp,max,mod} from '../../core/math'
import type {Input} from '../game'

// Street equipment has independent reload clocks. The gallery has its
// own controls and never touches this inventory.
export const equipment=[
  {id:'revolver',name:'Revolver',capacity:6,interval:.42,refill:1.24},
  {id:'shotgun',name:'Shotgun',capacity:4,interval:.86,refill:1.49},
  {id:'rifle',name:'Rifle',capacity:18,interval:.118,refill:1.39},
  {id:'rpg',name:'RPG',capacity:1,interval:1.12,refill:2.25},
  {id:'molotov',name:'Molotov cocktail',capacity:2,interval:.87,refill:2.6},
] as const
export type Equipment=typeof equipment[number]
export type Item=Equipment['id']
export type Gun=Extract<Item,'revolver'|'shotgun'|'rifle'>
export class Loadout {
  slot=0
  reveal=0
  private counts:number[]=equipment.map(e=>e.capacity)
  private clocks=equipment.map(()=>0)
  private delay=0
  get item(){return equipment[this.slot]}
  get count(){return this.counts[this.slot]}
  get refill(){return this.count?0:clamp(1-this.clocks[this.slot]/this.item.refill)}
  update(dt:number,i?:Input){
    this.reveal=max(0,this.reveal-dt)
    this.delay=max(0,this.delay-dt)
    for(let k=0;k<equipment.length;k++){
      const item=equipment[k]
      if(this.counts[k])continue
      this.clocks[k]-=dt
      if(this.clocks[k]<=0)this.counts[k]=item.capacity
    }
    if(!i)return
    const n=i.slot??(i.cycle?mod(this.slot+i.cycle,equipment.length):undefined)
    if(n===undefined||!Number.isInteger(n)||!equipment[n])return
    this.reveal=1.64
    const changed=n!==this.slot
    this.slot=n
    return changed
  }
  spend(){
    if(this.delay||!this.count)return false
    this.delay=this.item.interval
    this.counts[this.slot]--
    if(!this.count)this.clocks[this.slot]=this.item.refill
    return true
  }
}
