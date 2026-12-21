import {abs,clamp,cos,max,min,sin,smooth,translate} from '../core/math'
import type {RoadBody,Vehicle} from './vehicle'

// Front, middle and rear. Each pair is left then right in the car's local frame.
export type Panels=[number,number,number,number,number,number]
export const intact=():Panels=>[0,0,0,0,0,0]
export function readPanels(data:unknown):Panels{
  const panels=intact()
  if(Array.isArray(data))for(let i=0;i<6;i++){
    const n=data[i]
    if(typeof n==='number'&&Number.isFinite(n))panels[i]=clamp(n)
  }
  return panels
}
export function repair(c:Vehicle){
  c.ignition=c.wreckedAt=undefined
  c.health=100
  c.panels=intact()
  c.impact=c.dentTimer=c.lastHit=0
}
/** The solver uses a row of discs. Store the normal pointing from the car
 * into its obstruction and the forward offset of the struck disc. */
export function recordStrike(c:RoadBody,speed:number,nx:number,nz:number,offset:number,cosmetic=false){
  if(speed<=c.impact)return
  c.impact=speed
  c.cosmeticImpact=cosmetic
  const r=.49*c.model.width
  c.strikeSide=(cos(c.h)*nx+sin(c.h)*nz)*r
  c.strikeFront=offset+(sin(c.h)*nx-cos(c.h)*nz)*r
}
export interface Impact {
  x:number;y:number;z:number;ground:number
  vx:number;vz:number
  at:number;strength:number;color:number
  side:number;front:number;carId:number
}

/** Resolves only the strongest contact for each body in a physics tick. Updates
 * replace the tuple so a model can detect a new dent by reference. */
export function dent(c:Vehicle,time:number):Impact|null{
  if(c.wreckedAt!==undefined||c.impact<=4.1||c.dentTimer>0)return null
  c.dentTimer=.26
  const side=clamp(c.strikeSide/(c.model.width*.5),-1,1)
  const forward=clamp(c.strikeFront/(c.model.length*.5),-1,1)
  const next:Panels=[...c.panels]
  const strength=clamp((c.impact-3.9)/22,.05,1)
  const end=smooth(.22,.8,abs(forward))
  const left=1-smooth(-.06,.76,side)
  const right=smooth(-.76,.06,side)
  for(let j=0;j<6;j++){
    const k=j<2?(forward>0?end:0):j<4?1-end:forward<0?end:0
    const amount=strength*k*(j%2?right:left)
    next[j]=min(1,next[j]+amount*(1-.42*next[j]))
  }
  c.panels=next
  // The player condition model is still owned by Game.dynamics. Keep
  // ambient drivers mobile and carry damage into a later vehicle swap.
  if(!c.cosmeticImpact&&(c.role==='parked'||c.role==='loose'||c.role==='traffic'))
    c.health=min(c.health,max(42,c.health-max(0,c.impact-4)*.7))
  const p=translate(c,c.h,c.strikeFront,c.strikeSide)
  return {...p,ground:c.y,y:c.y+c.model.height*.416,at:time,strength,color:c.color,
    side,front:forward,carId:c.id,vx:c.vx,vz:c.vz}
}

export class Impacts {
  events:Impact[]=[]
  update(cars:readonly Vehicle[],time:number,dt:number){
    while(this.events.length&&time-this.events[0].at>2.45)this.events.shift()
    for(const c of cars){
      if(c.dentTimer>0)c.dentTimer=max(0,c.dentTimer-dt)
      if(c.impact<=4.1)continue
      const event=dent(c,time)
      if(!event)continue
      this.events.push(event)
      if(this.events.length>16)this.events.shift()
    }
  }
}
