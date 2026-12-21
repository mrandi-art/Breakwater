import {PI,Random,translate} from '../core/math'
import type {Point} from '../core/math'
import type {Marker} from '../sim/director'
import {stalls} from './pomelo'

const stand=stalls[3]
export const crate:Marker={x:stand.x-2.48,z:stand.z,key:'crate',label:'Fresh Route · The Crate',symbol:'F',color:'mint',radius:2.07,y:2.28}

// Each stop has a clear patch on the pavement and space along the kerb.
function site(road:Point,h:number,street:string,customer:string,seed:number,line:string){
  const curb=translate(road,h,0,10.7)
  return {...curb,h,street,customer,seed,line}
}
export const customers=[
  site({x:337,z:270},PI/2,'King St','Mira',3,'I can smell those peaches from here.'),
  site({x:393,z:218},0,'Skipper Quay','Ilya',8,'Perfect timing. The lunch crowd is here.'),
  site({x:240,z:161},-PI/2,'Lantern St','Teo',7,'The kids have been waiting for these all morning.'),
  site({x:246,z:376},PI/2,'Dean Rd','Joss',0,'Straight to the icebox. Thanks!'),
  site({x:90,z:232},0,'Cypress Ave','Pia',6,'Just in time for the next batch of pies.'),
  site({x:296,z:222},0,'Vista Blvd','Rafi',9,'You found me. Thanks for the extra limes.'),
  site({x:188,z:325},PI,'Tamarind Rd','Lina',4,'Fresh juice is back on the menu.'),
]
export type Ticket=typeof customers[number]&Marker

// Rotate the first slot so a rematch always has at least one new customer.
// The other two are drawn without replacement from the remaining four.
// A failed job retains the same manifest, even across a save and reload.
export function manifest(runs:number):Ticket[]{
  const random=new Random(9069+Math.imul(runs,3181))
  const anchors=[0,3,5],others=[1,2,4,6]
  const take=()=>others.splice(random.int(0,others.length-1),1)[0]
  const orders=runs?[anchors[runs%3],take(),take()]:[0,1,2]
  return orders.map((n,k)=>{
    const s=customers[n]
    return {...s,key:'fresh-'+n,label:s.customer+' · '+s.street,symbol:String(k+1),radius:2.58,color:'mint',y:2.86}
  })
}
