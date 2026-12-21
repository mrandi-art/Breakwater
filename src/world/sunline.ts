import {PI,translate} from '../core/math'
import type {Marker} from '../sim/director'

export type Preference='city'|'express'|'comfort'
function stop(x:number,z:number,h:number,place:string,name:string,seed:number,preference:Preference,line:string){
  const center={x,z}
  const curb=translate(center,h,0,9.65)
  const post=translate(curb,h,4.8,-.8)
  const base=translate(center,h,0,4.18)
  const pickup:Marker={...base,radius:9.1,color:'blue',symbol:'S',key:'sunline-'+seed,label:'Sunline · '+place}
  const drop:Marker={...base,radius:9.1,color:'blue',symbol:'S',key:'arrival-'+seed,label:place}
  return {curb,post,h,name,seed,preference,line,place,pickup,drop}
}

// Stay clear of the permanent parked cars, trees and shop furniture. Each drop
// is the next pickup. Order is part of the save format via the completed count.
export const stops=[
  stop(0,85,0,'Solana Hotel','Noa',5,'city','Lido Pier, please. They’re saving me the last seat on the wheel.'),
  stop(0,-169,0,'Lido Pier','Leon',2,'express','North Point. My brother’s about to take the boat out without me.'),
  stop(393,-375,0,'North Point','Ines',8,'comfort','Over the bridge to Highland. I’ve got a cake on my lap, so easy on the turns.'),
  stop(696,-245,PI,'Highland','Ari',4,'city','Southbank, by the water. I’m meeting someone I haven’t seen in years.'),
  stop(591,79,PI,'Southbank','Jo',1,'express','Luma Street. My band goes on in five and I’m the drummer.'),
  stop(804,201,PI,'Luma Street','Max',10,'comfort','Port Flores, please. The last driver took the corners on two wheels.'),
  stop(696,432,PI,'Port Flores','Rae',3,'city','Mariner’s End. The sunset from that bridge is worth the trip.'),
  stop(393,426,0,'Mariner’s End','Vic',6,'express','Tamarind Road, as fast as you can. I’ve got the keys to the whole shop.'),
  stop(188,309,0,'Tamarind Road','Luz',11,'comfort','Cypress Avenue. Let’s take it easy. I’ve been on the water all day.'),
  stop(90,196,0,'Cypress Avenue','Sam',0,'city','Back to the Solana, please. Best little stretch of beach in Sunport.')
]
export type Stop=typeof stops[number]
