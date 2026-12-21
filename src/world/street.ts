import {inDriveway} from './marlin'
import { abs, max, mix, PI, Random, round, translate } from '../core/math'
import type { Point, Pose } from '../core/math'
import { HALF, STS, LANE, lanePose } from './roads'
import type { Road, Junction } from './roads'
import type { City } from './city'
import type {Solid} from './spatial'

export interface StreetLamp extends Pose {
  solid:Solid
  id:number
  height:number
  arm:number
  bulb:Point
  style:'park'|'street'|'bridge'
}
export interface LightPost extends Pose {
  solid:Solid
  id:number
  junction:Junction
  vertical:boolean
  lens:Point
}
export interface Fixture extends Pose {
  kind:'bench'|'bin'|'box'|'hydrant'|'planter'|'meter'|'umbrella'|'board'
  variant:number
}

export class StreetFurniture {
  lights:StreetLamp[]=[]
  signals:LightPost[]=[]
  props:Fixture[]=[]
  constructor(readonly city:City) {
    const rng=new Random(321354)
    const fit=(p:Point,r:number)=>city.isFree(p,r)
    for(const j of city.roads.nodes)if(j.signal) for(const r of j.roads) {
      const other=r.a===j?r.b:r.a
      const direction=Math.atan2(j.x-other.x,other.z-j.z)
      const pole=translate(j,direction,HALF+.78,HALF+.77)
      const lens=translate(j,direction,HALF+.78,LANE)
      const solid:Solid={...pole,w:.25,d:.25,round:true,type:'bollard',top:6.1}
      const post:LightPost={...pole,h:direction,id:this.signals.length,junction:j,vertical:r.vertical,lens,solid}
      if(!fit(post,.27))continue
      this.signals.push(post)
      city.solid(solid)
    }
    function candidates(r:Road,reverse:boolean,s:number,minRadius:number) {
      for(const offset of [0,1.6,-1.6,3.2,-3.2]){
        const p=lanePose(r,reverse,s+offset,HALF+.89)
        if(inDriveway(p)){
          for(const z of [93.14,104.86])if(fit({...p,z},minRadius))return {...p,z}
        }else if(fit(p,minRadius))return p
      }
    }
    for(const r of city.roads.roads) {
      const beach=r.a.i===0 && r.vertical
      const count=max(2,round((r.len-20)/(beach?30:36)))
      for(let k=0;k<count;k++){
        const reverse=(k+r.a.i+r.a.j)%2===0
        const s=mix(13,r.len-13,(k+.5)/count)
        const p=candidates(r,reverse,reverse?r.len-s:s,1.56)
        if(!p)continue
        this.lamp(p,p.h-PI*.5,r.bridge?'bridge':'street')
      }
      if(r.bridge)continue
      for(const reverse of [false,true]){
        const n=max(2,round((r.len-30)/16))
        for(let k=0;k<n;k++){
          if(!beach&&rng.chance(.42))continue
          const x=mix(14,r.len-14,(k+rng.range(.17,.89))/n)
          const p=candidates(r,reverse,x,1.31)
          if(!p)continue
          let kind:Fixture['kind']=k===0?'hydrant':k===n-1?'bin':rng.pick(['box','bench','meter','bin','planter'])
          if(beach&&reverse&&k===2)kind='board'
          this.props.push({...p,h:p.h-PI*.5,kind,variant:rng.int(0,15)})
        }
      }
    }
    for(let z=STS[0]+10;z<STS.at(-1)!;z+=23){
      this.lamp({x:-25.1,z:abs(z+180)<6?-186.18:z},-PI*.5,'park')
      this.props.push({x:-29.38,z:z+4,h:-PI*.5,kind:'bench',variant:2})
    }
  }
  private lamp(p:Point,h:number,style:StreetLamp['style']) {
    const height=style==='park'?3.8:style==='bridge'?8.71:7.12
    const arm=style==='park'?.02:2.43
    const bulb=translate(p,h,arm)
    const solid:Solid={x:p.x,z:p.z,w:.205,d:.205,round:true,type:'bollard',top:height}
    this.lights.push({x:p.x,z:p.z,h,height,arm,bulb,style,id:this.lights.length,solid})
    this.city.solid(solid)
  }
}
