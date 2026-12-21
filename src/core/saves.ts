import type {Game} from '../sim/game'
import type {Checkpoint} from '../sim/progress'
import {decode,restore,snapshot} from '../sim/progress'

export interface Store {
  getItem(key:string):string|null
  setItem(key:string,value:string):void
}
export const KEY='breakwater.progress'
const PREV=KEY+'.previous'

/** Two generations per browser. Keep the prior valid save when replacing a
 * corrupt primary, and do not let a storage error interrupt play. */
export class Saves {
  last:Checkpoint|null=null
  status:'empty'|'saved'|'recovered'|'offline'|'other-tab'='empty'
  private next=0
  private readValue:string|null=null
  private changedElsewhere=false
  constructor(readonly store:Store|null) {}
  open(g:Game){
    if(!this.store){this.status='offline';return}
    try{
      this.readValue=this.store.getItem(KEY)
      const primary=decode(this.readValue)
      const data=primary??decode(this.store.getItem(PREV))
      if(data){
        restore(g,data)
        this.last=data
        this.status=primary?'saved':'recovered'
        this.next=g.time+9
      }
    }catch{this.status='offline'}
  }
  update(g:Game){
    if(!g.active||this.changedElsewhere)return
    if(g.time<this.next&&this.last&&(this.last.skylineBest??0)===g.hotel.best&&g.funds===this.last.cash&&this.last.car.kind===g.home.kind&&this.last.retry===(g.jobs.current?.id??null))return
    this.save(g)
  }
  private write(data:Checkpoint,force=false) {
    this.last=data
    if(!this.store){this.status='offline';return false}
    try{
      const old=this.store.getItem(KEY)
      if(!force&&this.readValue!==old){
        this.changedElsewhere=true;this.status='other-tab'
        return false
      }
      if(old&&decode(old))this.store.setItem(PREV,old)
      const raw=JSON.stringify(data)
      this.store.setItem(KEY,raw)
      this.readValue=raw
      this.status='saved'
      this.changedElsewhere=false
      return true
    }catch{this.status='offline';return false}
  }
  save(g:Game,force=false) {
    this.next=g.time+12
    if(this.changedElsewhere&&!force)return false
    return this.write(snapshot(g,this.last),force)
  }
  import(data:Checkpoint) {
    const result=this.write(data,true)
    if(result)this.enabledForUnload=false
    return result
  }
  private enabledForUnload=true
  leave(g:Game){if(g.active&&this.enabledForUnload)this.save(g)}
  export(g:Game){
    return JSON.stringify(snapshot(g,this.last),null,2)
  }
}
export function browserStore(){
  try{return window.localStorage}catch{return null}
}
