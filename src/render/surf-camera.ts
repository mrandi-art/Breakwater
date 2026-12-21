import * as T from 'three'
import {clamp,cos,damp,dampAngle,max,min,PI,sin,smooth} from '../core/math'
import type {Controls} from '../core/input'
import type {Game} from '../sim/game'
import {waterHeight} from '../world/tides'
import {surfRails} from '../world/surf'
import {traceBox} from '../world/spatial'
import type {FollowCamera} from './camera'

/** Keep the chase view on the line of travel during a 360. A swimmer can
 * climb onto the board while the lens rises smoothly behind them. */
export class SurfCamera {
  private focus=new T.Vector3()
  private height=0
  private clear=1
  private roll=0
  update(cam:FollowCamera,g:Game,input:Controls,dt:number,cut:boolean){
    const s=g.surf,b=s.active!,v=cam.view
    const t=cut?2:dt,far=cam.mode===1,low=cam.mode===2
    const rear=input.has('KeyB'),portrait=v.aspect<1
    input.sight=undefined
    const speed=smooth(3,22,s.speed),u=smooth(0,1,s.boarding)
    if(!cam.hold||rear||cut){
      cam.yaw=dampAngle(cam.yaw,b.h,7.4,t)
      cam.pitch=damp(cam.pitch,(far?.295:low?.091:.197)-.041*speed,5.2,t)
    }
    const yaw=cam.yaw+(rear?PI:0)
    const pitch=clamp(cam.pitch,-.289,1.1),r=clamp((far?7.35:low?3.48:4.8)+cam.zoom+speed*.79+(portrait?.62:0),2.4,12)
    this.height=damp(this.height,b.y+.93+.063*speed-.42*(1-u),s.airborne?13:8,t)
    this.focus.set(g.hero.x,this.height,g.hero.z)
    v.position.set(-sin(yaw)*r*cos(pitch),r*sin(pitch)+.16,cos(yaw)*r*cos(pitch)).add(this.focus)
    // Never put the camera on the far side of the planks. The pier is
    // opaque even below the rail's normal camera clipping height.
    let hit=1
    for(const rect of surfRails)hit=min(hit,traceBox(this.focus,v.position,rect,.175))
    this.clear=min(hit,damp(this.clear,1,5.4,t))
    v.position.lerp(this.focus,1-this.clear)
    v.position.y=max(v.position.y,waterHeight(v.position,g.time,g.rain)+.389)+.6*(1-this.clear)
    v.position.y+=g.shake*.044*sin(g.time*43)
    v.lookAt(this.focus)
    this.roll=damp(this.roll,(rear?-1:1)*b.roll*(low?.23:.096),5.1,t)
    v.rotateZ(this.roll)
    v.fov=damp(v.fov,(low?66:54)+speed*11+(s.boosting?3:0)+(portrait?9:0)+19*(1-this.clear),5.1,t)
    v.updateProjectionMatrix()
    v.updateMatrixWorld()
  }
}
