import {equipment} from '../sim/action/loadout'
import {responseNames} from '../sim/action/response'
import type {Game} from '../sim/game'
import type {Activity} from '../sim/director'
import {foamGold} from '../sim/jobs/foam-run'
import {goldCentres,goldTime} from '../sim/jobs/cloudbreak'
import {roomCost} from '../sim/hotel'
import {cutGold,cutVaultGoal} from '../sim/jobs/cut-through'
import {freshGoal,parkRange} from '../sim/jobs/fresh-route'
import {topSet} from '../sim/skyline-set'

export const chapters=['Gear','Police','Places','Jobs'] as const
export type Chapter=typeof chapters[number]
export type Device='pad'|'touch'|'keys'
interface Entry {symbol:string;title:string;detail:string;selected?:boolean;route?:string}
interface Page {caption:string;entries:Entry[]}

const response=[
  'Officers approach on foot with batons.',
  'Armed officers can shoot during a foot pursuit.',
  'A helicopter joins the search and uses a spotlight at night.',
  'Military police arrive in a troop carrier.',
  'Tanks join the chase. Watch for the warning before each shot.'
]
const number=(n:number)=>n.toLocaleString('en-US')

export function firstChapter(g:Game):Chapter{
  if(g.heat)return 'Police'
  if(g.jobs.busy)return 'Jobs'
  if(g.gallery.active||g.hotel.round||g.hotel.getName(g))return 'Places'
  return 'Gear'
}

export function setGuide(device:Device){
  const pad=device==='pad',touch=device==='touch'
  return [
    ['Circle · Drum',pad?'X':touch?'Drum':'Space'],
    ['Diamond · Bell',pad?'RB':touch?'Bell':'E'],
    ['Leave the set',pad?'B':touch?'Leave':'X'],
    ['Pause',pad?'Start / View':touch?'Map':'M / Esc']
  ]
}

// Read the live rules and records without altering the selected job or kit.
// Route IDs refer to the map's own buttons. A running activity stays in charge.
export function streetPage(g:Game,chapter:Chapter,device:Device):Page{
  const {cut,fresh,records}=g.jobs,kit=g.combat.kit
  const canRoute=!g.jobs.busy&&!g.gallery.active&&!g.hotel.round&&!g.hotel.ride
  const route=(key:string)=>canRoute?key:undefined
  const record=(id:string)=>{
    const r=records[id]
    return r?' Best '+r.best.toFixed(2)+' s'+(r.gold?' · Gold':'')+'.':''
  }
  switch(chapter){
    case 'Gear':
      return {
        caption:device==='pad'?'On foot, use D-pad left or right to change items. LT aims and RT fires.':
          device==='touch'?'On foot, tap the equipment card to cycle. Use Aim and Fire.':
          'On foot, press 1–5 to select. Hold right click to aim and use left click to fire.',
        entries:equipment.map((item,i)=>({
          symbol:String(i+1),title:item.name,selected:i===kit.slot,
          detail:i===kit.slot?'Selected · '+kit.count+' / '+item.capacity:
            'Capacity · '+item.capacity
        }))
      }
    case 'Police':
      return {
        caption:g.heat?'Current response · '+responseNames[g.heat]:'No active pursuit. Each star brings a stronger response.',
        entries:responseNames.slice(1).map((name,i)=>({
          symbol:String(i+1)+'★',title:name,detail:response[i],selected:i+1===g.heat
        }))
      }
    case 'Places':{
      const hotel=g.hotel
      return {
        caption:hotel.round?setGuide(device).slice(0,2).map(([label,key])=>label+'  '+key).join('   /   ')+'. Two beats to resume.':
          canRoute?'Pick a place to set a route. Walk up and use the prompt when you arrive.':'Finish your activity to set a new route.',
        entries:[
          {symbol:'O',title:'Hotel Orla · Alta rooftop',route:route('orlaRoute'),selected:!!hotel.round,
            detail:'Free lift on the right. Follow the music note for Skyline Set. Best '+number(hotel.best)+' / '+number(topSet)+'.'},
          {symbol:'18',title:'Suite 1801',route:route('orlaRoute'),detail:hotel.owned?'Key owned. Take the lift to rest or play a record.':
            'Buy a permanent key from Mar at Hotel Orla for '+roomCost+'.'},
          {symbol:'★',title:'Star Arcade · Prism Tide',route:route('arcadeRoute'),selected:g.gallery.active,
            detail:'Lido Pier, right counter. Moving stars score double. Session best '+number(g.gallery.best)+'.'},
          {symbol:'P',title:'Pomelo Yard',route:route('yardRoute'),detail:'Find the fruit stall and The Crate on King Street in The Palms.'}
        ]
      }
    }
    case 'Jobs':{
      const start=device==='pad'?'RB':device==='touch'?'Use':'E'
      const jump=device==='pad'?'X':device==='touch'?'Jump':'Space'
      const {foam,cloud,tide,sunline,race,night}=g.jobs
      const card=(job:Activity,price:string,tip:string):Entry=>{
        const selected=g.jobs.current===job
        const ready=job.ready(g)||selected
        return {
          symbol:job.start.symbol,title:job.title+' · '+price,selected,
          route:ready?route('job-'+job.id):undefined,
          detail:(g.jobs.shopClosed>0&&!selected&&job===night?'Market closed. Check back later. ':'')+tip+record(job.id)
        }
      }
      return {
        caption:canRoute?'Pick a job for directions. Press '+start+' at the start.':'Your current route stays in place.',
        entries:[
          card(fresh,'$'+fresh.maxPay+' gold','Start at The Crate. Deliver in any order. Park within '+parkRange+' m and hand over on foot. Finish within '+fresh.goldTime+' s with at least '+freshGoal+'% freshness.'),
          card(cut,'$'+cut.maxPay+' gold','Check in between the Dean Road arches. Take the straight second gate. Finish within '+cutGold+' s with '+cutVaultGoal+' or more distinct vaults. The mint lane is easier.'),
          card(foam,'Up to $'+foam.maxPay,'Ride a Skimmer at Pearl Beach or Tern Bay. At the stripes, steer hard and press '+jump+' above 21 mph. Gold needs 2 air gates, a 360 and no resets within '+foamGold+' s.'),
          card(cloud,'Up to $'+cloud.maxPay,'Start in the H4 at Pearl Beach. Fly through '+goldCentres+' or more ring centres in '+goldTime+' s or less without resetting for gold.'),
          card(tide,'$'+tide.maxPay(!!records[tide.id]?.gold)+' gold','Sprint from the beach court. Vault all three barriers, swim between the buoys and beat Ivo to the arch for gold.'),
          card(sunline,'$'+sunline.reward+'+','Ride '+sunline.number+' from '+sunline.origin.place+' to '+sunline.destination.place+'. Leave space on the right. Drive smoothly and arrive on time for five stars.'),
          card(race,'$'+race.maxPay+' gold','Stop at the flags in a car. Follow the gates across both bridges. Place first to unlock the Pro grid.'),
          card(night,'Up to $'+night.maxPay,'Meet Jules inside Sunstop. Sync the B-side in the office for gold, lose the patrol and take the tape to Lido Pier.')
        ]
      }
    }
  }
}
