import {abs, clamp, cos, inside, mix, PI, round, sin, TAU} from '../core/math'
import type {Point, Rect} from '../core/math'
import type {City} from './city'

export const PIER_Z=-180
export const walk:Rect={x:-57,z:PIER_Z,w:88,d:8.44}
export const deck:Rect={x:-130,z:PIER_Z,w:62,d:60}
export const DECK_Y=1.28
export const gateway={x:-15.36,z:PIER_Z}
export const wheel={
  x:-140,z:PIER_Z,y:DECK_Y+21.49,
  drop:2.43,radius:18.58,seats:18,period:52,platform:{x:-135.46,z:PIER_Z},price:12,
}
export const shops=[
  {x:-110,z:-197,w:10.1,d:7.8,front:1,shade:0xe55942,label:'Italian Ice'},
  {x:-123,z:-197,w:10.6,d:7.8,front:1,shade:0x267983,label:'Star Arcade'},
  {x:-110,z:-163,w:10.1,d:7.8,front:-1,shade:0x1ca291,label:'Seabird Café'},
  {x:-123,z:-163,w:10.6,d:7.8,front:-1,shade:0xe68b3a,label:'Reel Lucky'},
]
export const vendors=shops.map((p,i)=>({
  ...p,x:p.x+(i%2===0?1.829:-1.356),z:p.z+p.front*(p.d*.5-1.387),h:p.front===1?PI:0
}))
export const rails:Rect[]=[]
for(const s of [-1,1]){
  rails.push({x:-72.75,z:PIER_Z+s*4.122,w:53.07,d:.201})
  rails.push({x:deck.x,z:PIER_Z+s*29.83,w:61.71,d:.24})
  rails.push({x:-99.14,z:PIER_Z+s*17,w:.214,d:25.91})
}
rails.push({x:-160.86,z:PIER_Z,d:59.8,w:.19})
export const pierLamps:Point[]=[]
for(const s of [-1,1]){
  for(let j=0;j<6;j++)pierLamps.push({x:-38-11.33*j,z:PIER_Z+s*3.86})
  for(let j=0;j<5;j++)pierLamps.push({x:-103.53-j*13.27,z:PIER_Z+s*27.97})
}
export function onPier(p:Point){
  return p.x<=-13&&p.x>=-161&&abs(p.z-PIER_Z)<=30&&(inside(p,walk)||inside(p,deck))
}
export function pierY(x:number){
  return mix(.189,DECK_Y,clamp((-x-32)/37))
}
export function rimAngle(time:number,seat=0){
  return (time/wheel.period+seat/wheel.seats)*TAU
}
export function cabin(time:number,seat:number) {
  const a=rimAngle(time,seat)
  return {x:wheel.x,z:wheel.z+sin(a)*wheel.radius,y:wheel.y-cos(a)*wheel.radius}
}
export function nearestSeat(time:number){
  return round(-time/wheel.period*wheel.seats)
}
export function installPier(city:City){
  for(const r of rails)city.solid({...r,type:'rail',top:pierY(r.x)+1.1})
  for(const p of pierLamps)city.solid({...p,w:.179,d:.179,top:pierY(p.x)+4.77,type:'bollard',round:true})
  for(const s of [-1,1]){
    city.solid({x:gateway.x,z:PIER_Z+s*4.119,w:1.04,d:1.102,top:6.32,type:'wall'})
    for(const dx of [-1,1])city.solid({x:wheel.x+dx*3.17,z:wheel.z+s*10.176,w:1.26,d:1.388,top:5.83,type:'wall'})
  }
  city.solid({x:wheel.x,z:wheel.z,w:5.73,d:9.38,top:4.7,type:'wall'})
  city.solid({x:-133.02,z:-185.5,w:2.96,d:3.23,top:4.71,type:'wall'})
  for(const p of shops)city.solid({...p,type:'wall',top:DECK_Y+4.53})
}
