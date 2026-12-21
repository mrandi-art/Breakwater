import {cos,sin} from '../core/math'
import type {Pose} from '../core/math'
import type {Model} from '../sim/vehicle'

export type BikeKind='cruiser'|'sport'
interface BikeModel extends Model {
  nose:number
  tyre:number
  seat:{y:number;z:number}
  peg:{x:number;y:number;z:number}
  neck:{y:number;z:number}
  gripPoint:{x:number;y:number;z:number}
  fork:number
  steer:number
  lean:number
  redline:number
}

// All mounting points below use the same frame as the rendered bike.
// -Z is the headlamp, +X is the right foot peg and Y starts at the road.
export const motorcycles:Record<BikeKind,BikeModel>={
  cruiser:{
    name:'Lowline 1200',length:2.417,width:.894,height:1.267,wheelbase:1.724,
    mass:.387,maxSpeed:47,power:10.22,grip:.913,radius:.334,
    colors:[0x981d32,0x167667,0x253440,0xeaac52],nose:.361,tyre:.099,
    seat:{y:.683,z:.224},peg:{x:.267,y:.221,z:-.193},neck:{y:.988,z:-.454},
    gripPoint:{x:.385,y:1.171,z:-.268},fork:.577,steer:.526,lean:.539,redline:6550
  },
  sport:{
    name:'Kite R9',length:2.041,width:.768,height:1.176,wheelbase:1.412,
    mass:.271,maxSpeed:68,power:16.11,grip:1.143,radius:.32,
    colors:[0x137ee9,0xfb4b1c,0x77bf37,0xffbc32],nose:.31,tyre:.097,
    seat:{y:.812,z:.199},peg:{x:.221,y:.321,z:.294},neck:{y:.919,z:-.41},
    gripPoint:{x:.316,y:.966,z:-.363},fork:.451,steer:.474,lean:.834,redline:12600
  }
}

export interface Stand extends Pose {kind:BikeKind;colour:number}
// The first pair is in marked curbside spaces just north of the starting car.
export const stands:Stand[]=[
  {x:6.53,z:111.43,h:-.29,kind:'cruiser',colour:0},
  {x:6.56,z:107.65,h:-.28,kind:'sport',colour:0},
]

export function handle(kind:BikeKind,s:number,turn:number){
  const m=motorcycles[kind],g=m.gripPoint
  const dx=s*g.x,dz=g.z-m.neck.z
  const angle=m.steer*turn
  return {x:dx*cos(angle)-dz*sin(angle),y:g.y,z:m.neck.z+dz*cos(angle)+dx*sin(angle)}
}
