import * as T from 'three'
import {angle,clamp,damp,max,min,PI,sin,smooth} from '../core/math'
import {accessLayout} from '../sim/access'
import type {CarKind,Vehicle} from '../sim/vehicle'
import {cabinFrame} from './driver-pose'

// Seat-relative eye height, leaving a view under the low screen of the
// convertible and the raked header of the Vela. The driver leans slightly
// towards the centre of the car to see around the left A pillar.
export function driverEye(kind:CarKind){
  const l=accessLayout(kind)
  const lift=kind==='cabrio'?.69:kind==='coupe'?.679:kind==='muscle'?.693:.709
  return {x:-l.seatX+.027,y:l.seatY+lift,z:l.seatZ-.043}
}

export class RoadCamera {
  private frame=new T.Group()
  private eye=driverEye('cabrio')
  private current?:Vehicle
  private glance=0
  private tilt=0
  private zoom=0
  private delay=0
  private lean=0
  private nod=0
  private bump=0

  leave(){
    this.current=undefined
    this.glance=this.tilt=this.zoom=this.delay=this.lean=this.nod=this.bump=0
  }
  look(x:number,y:number,wheel:number,dt:number){
    if(x||y){
      this.glance=clamp(this.glance+x,-1.78,1.78)
      this.tilt=clamp(this.tilt+y,-.49,.49)
      this.delay=1.25
    }else{
      this.delay=max(0,this.delay-dt)
      if(!this.delay){
        this.glance=damp(this.glance,0,5.1,dt)
        this.tilt=damp(this.tilt,0,5.1,dt)
      }
    }
    this.zoom=clamp(this.zoom+wheel*2.4,-9,8)
  }
  update(view:T.PerspectiveCamera,c:Vehicle,dt:number,back:boolean){
    if(this.current!==c){
      this.leave()
      this.eye=driverEye(c.kind)
      this.current=c
    }
    // Dampen the movement of the driver's neck, keeping the eye anchored
    // to the sprung cabin instead of sliding through it on a turn.
    const t=min(.1,dt)
    const speed=smooth(2,21,Math.abs(c.speed))
    this.lean=damp(this.lean,clamp(c.yawRate*.032,-.043,.043)*speed,6,t)
    this.nod=damp(this.nod,clamp(c.pitch*.43,-.028,.028),8,t)
    this.bump=damp(this.bump,clamp(c.bounce,-.04,.04),10,t)
    const tall=view.aspect<1
    const yaw=angle(c.h+(back?0:this.glance+this.lean))
    const pitch=back?.133:.155+this.tilt-this.nod
    if(back){
      // A clear view from just over the boot, including the stretch with
      // its partition and the off-roader with its tailgate spare.
      view.position.set(0,c.model.height+.085,c.model.length*.5-.24)
      view.position.applyAxisAngle(T.Object3D.DEFAULT_UP,-c.h)
      view.position.x+=c.x;view.position.y+=c.y;view.position.z+=c.z
    }else{
      cabinFrame(this.frame,c)
      const eye=this.eye
      view.position.set(eye.x+this.lean+.035*sin(this.glance),eye.y,eye.z+this.nod)
        .applyQuaternion(this.frame.quaternion).add(this.frame.position)
      view.position.y+=clamp(this.bump-c.bounce,-.026,.026)
    }
    view.rotation.set(-pitch,-yaw+(back?PI:0),back?0:-c.roll*.27-this.lean*.28,'YXZ')
    const fov=(back?68:67+speed*3+this.zoom)+(tall?min(25,40*(1-view.aspect)):0)
    if(view.fov!==fov){view.fov=fov;view.updateProjectionMatrix()}
    view.updateMatrixWorld()
    return yaw
  }
}
