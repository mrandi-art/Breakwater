import * as T from 'three'
import {abs,angle,clamp,cos,damp,dampAngle,dist,max,min,mix,PI,sin,smooth} from '../core/math'
import type {Controls} from '../core/input'
import type {Game} from '../sim/game'
import {airframe} from '../world/airfields'
import type {FollowCamera} from './camera'

/** An obstruction can reach the tail before it reaches the pilot. Lift the
 * camera above the rotor as well as bringing it in to clear the facade. */
export class FlightCamera {
  private at=new T.Vector3()
  private rot=new T.Euler(0,0,0,'YXZ')
  private clear=1
  private lookX=0
  private lookY=0
  private inside=false
  private resets=-1
  private race=0
  private slope=0
  private approach=0
  update(cam:FollowCamera,g:Game,input:Controls,dt:number,cut:boolean){
    const f=g.flight,v=cam.view,wide=v.aspect<1
    input.sight=undefined
    const back=input.has('KeyB')
    const inside=cam.mode===2&&!f.boarding&&!back
    const event=g.jobs.cloud
    const resets=event.active?event.resets:-1
    if(event.active&&this.resets!==resets){
      // A recovery places us at the last gate, already lined up for the next.
      // Never continue looking at the previous position from the new one.
      cut=true;cam.hold=0;this.clear=1
    }
    this.resets=resets
    const t=cut?3:dt
    this.race=damp(this.race,event.active&&!back?1:0,5.86,t)
    // Match the path's incline with a damped pitch cue. Ignore the last few
    // metres of error near the plane to avoid a sudden nod on a low pass.
    const gate=event.gate
    const grade=event.active?Math.atan2(gate.y-f.y,max(37,dist(f,gate))):0
    this.slope=damp(this.slope,clamp(grade,-.32,.32),5.65,t)
    const change=inside!==this.inside
    this.inside=inside
    if(inside){
      if(change||cut)this.lookX=this.lookY=0
      else if(cam.hold>0){
        this.lookX=clamp(this.lookX+angle(cam.yaw-this.lookX-this.lastHeading),-1.43,1.43)
        this.lookY=clamp(cam.pitch-.219,-.44,.781)
      }else{
        this.lookX=damp(this.lookX,0,6.5,t)
        this.lookY=damp(this.lookY,0,6.5,t)
      }
      this.lastHeading=f.h
      cam.yaw=angle(f.h+this.lookX)
      cam.pitch=.219+this.lookY
      this.rot.set(f.pitch,-f.h,-f.bank,'YXZ')
      // Lean towards the windscreen during the trial. This opens the
      // upper sight line past the overhead panel on steep climbs.
      v.position.set(f.pilotSide*airframe.seat.x,.391-.054*this.race,-.892-.105*this.race).applyEuler(this.rot)
      v.position.x+=f.x;v.position.y+=f.y+1.327;v.position.z+=f.z
      // Turn relative to the airframe so the view follows the side windows.
      const horizon=mix(f.pitch*.77,f.pitch*.205+.106+this.slope*.68,this.race)
      v.rotation.set(horizon,-f.h,-f.bank*mix(.735,.52,this.race),'YXZ')
      v.rotateY(-this.lookX)
      v.rotateX(-cam.pitch)
      v.fov=(wide?90:78)+cam.zoom*2.12
    }else{
      const far=cam.mode===1,sky=smooth(1,74,f.y),velocity=smooth(5,45,f.speed)
      const transfer=f.boarding?1-smooth(.43,1,f.seat):0
      // Pull out and angle slightly across the tail so the view of the
      // skids' landing point is clear. A manual look still takes priority.
      const descending=f.mode==='here'||far?1:smooth(-.9,-5.3,f.vy)
      const focus=f.landed||event.active||back||cam.hold?0:descending*
        smooth(1,6,f.elevation)*smooth(13,3,f.speed)*smooth(6,1,f.vy)
      this.approach=damp(this.approach,focus,4.7,change?1:t)
      const boom=(far?22.7:14.59)+(wide?5.5:0)+this.approach*6.6
      if(!cam.hold||change||cut||back){
        const yaw=f.h-1.318*(f.boarding?.side??1)*transfer+this.approach*.59
        cam.yaw=dampAngle(cam.yaw,yaw,6.2,change?1:t)
        const down=(far?.395:.231)+sky*(far?.176:.134)+.113*smooth(-2,-10,f.vy)
        // Frame the landing spot in the lower third as altitude changes.
        const angleBelow=.236
        const overhead=Math.acos(clamp((boom+cam.zoom)*sin(angleBelow)/(f.elevation+1.49)))-angleBelow
        const survey=mix(down,clamp(overhead,down,1.25),focus)
        const course=(far?.332:.245)-this.slope*.9
        cam.pitch=damp(cam.pitch,mix(survey,course,this.race),4.64,change?1:t)
      }
      const yaw=cam.yaw+(back?PI:0),pitch=cam.pitch
      const distance=mix(boom+velocity*2.28,wide?8.9:6.04,transfer)+cam.zoom
      const at=this.at.set(f.x,f.y+1.49,f.z)
      const place=(d:number,a:number)=>{
        const l=d*cos(a)
        v.position.set(at.x-sin(yaw)*l,max(.65,at.y+sin(a)*d),at.z+cos(yaw)*l)
      }
      place(distance,pitch)
      const available=g.city.trace(at,v.position,min(at.y,v.position.y),.42)
      this.clear=min(available,damp(this.clear,available,6.1,t))
      const close=1-this.clear
      const high=pitch+max(0,1.13-pitch)*smooth(.017,.872,close)
      place(distance*(1-close*.43),high)
      const safe=g.city.trace(at,v.position,min(at.y,v.position.y),.31)
      if(safe<1)v.position.lerpVectors(at,v.position,max(0,safe-.024))
      const elevation=Math.atan2(v.position.y-at.y,Math.hypot(v.position.x-at.x,v.position.z-at.z))
      v.rotation.set(-elevation+mix(.061,.001,transfer),-yaw,-f.bank*.096*(back?-1:1),'YXZ')
      const fov=(far?56:53)+(wide?10:0)+velocity*7
      if(abs(v.fov-fov)>.01)v.fov=damp(v.fov,fov,6,change?1:t)
    }
    v.updateProjectionMatrix()
    v.updateMatrixWorld()
    return inside
  }
  private lastHeading=0
}

/** Camera boom against a parked H4. Keep moving aircraft out of the static
 * city grid. The two overlapping ellipsoids approximate the cabin and nose. */
export function clipAircraft(f:Game['flight'],a:T.Vector3,b:T.Vector3){
  const x=a.x-f.x,z=a.z-f.z
  if(f.active||x*x+z*z>26*26)return 1
  const s=sin(f.h),c=cos(f.h)
  const u=c*x+s*z,w=c*z-s*x
  const dx=b.x-a.x,dz=b.z-a.z
  const du=c*dx+s*dz,dw=c*dz-s*dx
  let hit=1
  function part(y:number,z:number,rx:number,ry:number,rz:number){
    const px=u/rx,py=(a.y-f.y-y)/ry,pz=(w-z)/rz
    const vx=du/rx,vy=(b.y-a.y)/ry,vz=dw/rz
    const half=px*vx+py*vy+pz*vz
    if(half>=0)return
    const len=vx*vx+vy*vy+vz*vz
    const disc=half*half-len*(px*px+py*py+pz*pz-1)
    if(disc>=0&&len>1e-9)hit=min(hit,max(0,(-half-Math.sqrt(disc))/len))
  }
  part(1.4,-1.13,1.188,1.225,1.864)
  part(1.53,.637,1.212,1.314,1.622)
  part(1.79,3.265,.528,.637,2.702)
  part(2.29,6.218,.424,1.122,1.025)
  return hit
}
