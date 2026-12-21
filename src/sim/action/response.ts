import type {Pose} from '../../core/math'
import type {Game} from '../game'
import type {Unit} from '../pursuit'
import type {Model,Vehicle} from '../vehicle'
import {models} from '../vehicle'

export const responseNames=['','Baton patrol','Armed patrol','Police helicopter','Military police','Tanks']

/** Keep room for troops and both tracked vehicles even when all three
 * earlier patrols are still in the chase. Replace lost units by role. */
export function reinforcement(stars:number,units:Unit[]):Vehicle['service']{
  if(stars<4)return
  let tanks=0,troops=0
  for(const u of units){
    if(u.car.service==='tank')tanks++
    if(u.car.service==='military')troops++
  }
  if(stars===5&&!tanks)return 'tank'
  if(!troops)return 'military'
  if(stars===5&&tanks<2)return 'tank'
  if(troops<2)return 'military'
}

const tracked:Model={...models.truck,name:'Sunport Tank',width:2.64,length:5.38,height:2.39,
  wheelbase:3.74,radius:.39,mass:8.6,maxSpeed:21}
export const serviceModel=(service:Vehicle['service'])=>service==='tank'?tracked:service==='military'?models.suv:models.patrol
export function policeVehicle(g:Game,pose:Pose,service:Vehicle['service']){
  if(!service)return g.traffic.create(pose,'patrol','police')
  const c=g.traffic.create(pose,service==='tank'?'truck':'suv','police',0x566246)
  c.service=service
  if(service==='tank')c.model=tracked
  return c
}
