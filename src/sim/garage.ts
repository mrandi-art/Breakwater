import {distSq,hypot,mod,round,sq} from '../core/math'
import {inBay,marlin} from '../world/marlin'
import {repair} from './damage'
import {models,resetCar} from './vehicle'
import {showroom} from './fleet'
import {packages,systems,tuneModel} from './tuning'
import type {System} from './tuning'
import type {CarKind} from './vehicle'
import type {Game} from './game'
import type {Vehicle} from './vehicle'
import type {Action} from './director'

export const garagePoint={...marlin.marker,name:marlin.name,key:marlin.key,y:1.25}
const finishes=[
  ['Carmine',0xcd3930],['Lagoon',0x12abad],['Bone white',0xeee6d3],
  ['Midnight',0x151827],['Tangerine',0xff7430],['Biscayne blue',0x2470eb],
  ['Sea glass',0x91cfaa],['Champagne',0xd4ab72],['Bougainvillea',0xb23875],
  ['Guava',0xff9996],['Gunmetal',0x596674],['Sunburst',0xffbb12],
] as const

export const isMetallic=(color:number)=>finishes.some(([,value],i)=>i>=6&&value===color)

export const shopTabs=['Paint','Service','Tune','Cars'] as const
export type ShopTab=typeof shopTabs[number]
export interface Offer {
  name:string
  detail:string
  price:number
  color?:number
  installed?:string
  system?:System
  kind?:CarKind
  caption?:string
  label?:string
}
export const needsService=(v:Vehicle)=>v.health<99.8||v.panels.some(n=>n>0)
export const repairCost=(v:Vehicle)=>needsService(v)?round(16+(100-v.health)*1.13):0

/** Only real transactions touch the world car and the save. Preview cars
 * reuse its render slot and identity but are never added to Traffic. */
export class Garage {
  active=false
  tab:ShopTab='Paint'
  selected=0
  preview:Vehicle|null=null
  receipt=''
  revision=0
  constructor(readonly g:Game){}
  prompt():Action|null {
    const g=this.g
    if(this.active||g.ride?.ignition!==undefined||g.combat.defeated||g.access||g.jobs.busy||!inBay(g.p)||!g.driving&&!g.hero.grounded)return null
    if(g.heat)return {label:'Workshop closed during pursuit',run:()=>g.say('Lose the patrol','Then return to Marlin Motor Works.')}
    if(g.ride&&hypot(g.ride.vx,g.ride.vz)>2.35)return null
    return {label:g.ride?'Enter '+marlin.name:'Call '+g.home.model.name+' to the bay',run:()=>this.open()}
  }
  open(){
    const g=this.g
    if(this.active||g.jobs.busy||g.heat||g.access||!inBay(g.p))return false
    const c=g.ride??g.home
    if(g.ride?hypot(c.vx,c.vz)>2.35:!g.hero.grounded)return false
    // Reserve the bay for the longest available preview before taking payment.
    if(g.autos.some(b=>b!==c&&distSq(b,marlin.bay)<sq((models.limo.length+b.model.length)*.5+.15))){
      g.say('Bay occupied','Move the car out of the middle of the shop.')
      return false
    }
    resetCar(c,marlin.bay)
    c.role='player'
    c.y=g.city.ground(c)+.088
    c.throttle=c.slip=0
    g.lastRide=g.ride=c
    if(g.goal?.key===marlin.key)g.jobs.customRoute(null)
    g.shake=0
    g.horn=false
    g.notice.life=0
    g.cue('doorbell')
    this.active=true
    this.chooseTab(needsService(c)?'Service':'Paint')
    return true
  }
  get current(){return this.g.ride??this.g.home}
  get offers():Offer[]{
    const c=this.current
    if(this.tab==='Service'){
      const cost=repairCost(c)
      return [{name:'Full service',detail:'Straighten panels, replace cracked glass and restore engine power.',price:cost,
        installed:cost?undefined:'In perfect condition'}]
    }
    if(this.tab==='Tune'){
      return systems.map(key=>{
        const system=packages[key]
        const current=c.tune[key]
        const next=Math.min(current+1,2)
        return {name:system.title,system:key,
          price:current===2?0:system.prices[current],detail:system.effect[next],
          caption:['Stock','Stage 1','Stage 2'][current],
          label:'Install stage '+next,
          installed:!c.owner?'Personal vehicles only':current===2?'Fully upgraded':undefined,
        }
      })
    }
    if(this.tab==='Cars'){
      const g=this.g
      return showroom.map(({kind,price,blurb})=>{
        const here=c.owner&&c.kind===kind
        const owned=g.fleet.owned(g,kind)
        const locked=g.fleet.locked(g,kind)
        const stored=g.fleet.stored.get(kind)
        return {kind,name:models[kind].name,price:owned?0:price,
          label:owned?'Take car':'Buy car',
          installed:here?'Current car':locked?'Finish Twin Bridges':undefined,
          caption:here?'Driving':owned?'Owned':locked?'Race unlock':'$'+price.toLocaleString('en-US'),
          detail:locked?'Finish the Twin Bridges race to unlock the Vela.':
            stored?'In storage  ·  '+round(stored.condition)+'% condition':blurb}
      })
    }
    return finishes.map(([name,color],i)=>({
      name,color,price:i<6?45:75,detail:i<6?'High-gloss enamel':'Signature metallic',
      installed:c.color===color?'Current paint':undefined,
    }))
  }
  get selectedOffer(){return this.offers[this.selected]}
  chooseTab(tab:ShopTab){
    if(!this.active)return
    this.tab=tab
    const current=this.offers.findIndex(o=>o.kind?o.caption==='Driving':o.system?!o.installed:!!o.installed)
    this.select(current<0?0:current)
  }
  select(index:number){
    if(!this.active)return
    const offers=this.offers
    this.selected=mod(index,offers.length)
    const item=offers[this.selected]
    const c=this.current
    if(item.kind)this.preview=this.g.fleet.preview(this.g,item.kind)
    else if(item.system&&!item.installed){
      const tune={...c.tune,[item.system]:c.tune[item.system]+1}
      this.preview={...c,tune,model:tuneModel(models[c.kind],tune)}
    }else this.preview=item.color===undefined?c:{...c,color:item.color}
    this.receipt=''
    this.revision++
  }
  buy(){
    if(!this.active||!this.g.ride)return false
    const g=this.g,c=this.current
    const item=this.selectedOffer
    if(!item||item.installed)return false
    if(item.price>g.funds){
      this.receipt='Short by $'+(item.price-g.funds)
      g.cue('offbeat')
      this.revision++
      return false
    }
    if(item.kind){
      if(!g.fleet.deliver(g,item.kind)){
        this.receipt='Clear a parking space outside first'
        this.revision++
        return false
      }
    }else{
      if(item.system){
        c.tune[item.system]++
        c.model=tuneModel(models[c.kind],c.tune)
      }else if(item.color!==undefined)c.color=item.color
      else repair(c)
      g.funds-=item.price
    }
    this.select(this.selected)
    this.receipt=item.name+(item.price?'   ·   −$'+item.price:'   ·   Ready to drive')
    g.cue('cash')
    return true
  }
  close(){
    if(!this.active)return
    this.active=false
    this.preview=null
    this.receipt=''
    this.revision++
    const g=this.g
    g.jobs.releaseAction()
    g.navigationUpdate=0
    g.interaction=.3
    g.cue('latch')
  }
}
