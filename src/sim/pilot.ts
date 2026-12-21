import { abs, angle, approach, bearing, clamp, cos, damp, dist, distSq, max, min, mix, sign, sin, smooth, sq, translate } from '../core/math'
import type { Point } from '../core/math'
import { LANE, pathPoint, remainingRoute } from '../world/roads'
import type { City } from '../world/city'
import { resolveWorld, setSpeed, updateMotor } from './vehicle'
import type { BreakPost, Vehicle } from './vehicle'

/** A navigation controller for cars that can leave the prescribed traffic lanes.
 * Pursuits and races share tracking, steering, corner braking and a short stuck recovery. */
export class Pilot {
  path:Point[]=[]
  private destination:Point={x:0,z:0}
  private replan=0
  private jam=0
  private reverse=0
  private reverseSign=1
  private moved:Point
  private check=0
  stalled=0
  target:Point
  speedLimit=0
  constructor(readonly c:Vehicle) {
    this.moved={x:c.x,z:c.z}
    this.target=c
  }
  private route(city:City,goal:Point,dt:number,direct:boolean) {
    const c=this.c
    const len=dist(c,goal)
    this.replan-=dt
    if(direct) {
      this.path.length=0
      this.replan=0
      return goal
    }
    if(this.replan<=0||distSq(goal,this.destination)>sq(19)||!this.path.length) {
      this.path=city.roads.path(c,goal)
      this.replan=.57+(c.id%11)*.021
      this.destination={x:goal.x,z:goal.z}
    }
    const remaining=remainingRoute(this.path,c)
    this.path=remaining.points
    if(!this.path.length)return goal
    const look=clamp(7+abs(c.speed)*.56,7,24)
    const a=pathPoint(this.path,look)
    const b=pathPoint(this.path,look+3.5)
    if(distSq(a,b)<.06 || len<9)return a
    const heading=bearing(a,b)
    const offset=clamp(len/21)*LANE*.74
    return translate(a,heading,0,offset)
  }
  drive(city:City,autos:Vehicle[],goal:Point,maxSpeed:number,dt:number,opts:{breakPost?:BreakPost;direct?:boolean;arrive?:number;targetCar?:Vehicle|null;pressure?:boolean}={}) {
    const c=this.c
    const previous=abs(c.speed)
    const aim=this.target=this.route(city,goal,dt,!!opts.direct)
    const error=angle(bearing(c,aim)-c.h)
    const turn=abs(error)
    let target=maxSpeed
    if(this.path.length>1) {
      const look=clamp(9+previous*.82,8,37)
      const a=pathPoint(this.path,look*.58),b=pathPoint(this.path,look+7)
      const corner=distSq(a,b)>.25?abs(angle(bearing(a,b)-c.h)):0
      target=min(target,mix(maxSpeed,9.6,smooth(.14,1.32,corner)))
    }
    target=min(target,mix(maxSpeed,5.3,smooth(.22,1.39,turn)))
    const distance=dist(c,goal)
    if(opts.arrive) {
      const gap=max(0,distance-opts.arrive)
      target=min(target,Math.sqrt(21*gap),gap*2.25)
    }
    if(opts.pressure && distance<12)target=min(target,7.8+distance*1.15)
    let steer=clamp(error*1.94,-1,1)
    const horizon=clamp(4+previous*.54,6,22)
    for(const b of autos){
      if(c===b||b===opts.targetCar||distSq(c,b)>sq(horizon+3))continue
      const dx=b.x-c.x,dz=b.z-c.z
      const along=dx*sin(c.h)-dz*cos(c.h)
      const across=dx*cos(c.h)+dz*sin(c.h)
      if(along<1.8||along>horizon||abs(across)>2.77)continue
      if(b.role==='police'&&c.role==='police'&&abs(across)<1.92) {
        target=min(target,max(0,b.speed+along-7))
      }
      const avoidance=across<-.02?1:-1
      steer+=avoidance*smooth(horizon,1.3,along)*smooth(2.76,.02,abs(across))*1.44
      if(abs(across)<1.87&&along<9)target=min(target,max(4,along+abs(b.speed)))
    }
    this.check+=dt
    if(this.check>.48){
      const progress=dist(c,this.moved)
      if(progress<.72&&distance>7) {
        this.stalled+=this.check
        this.jam+=this.check
      }else{
        this.stalled=max(0,this.stalled-this.check)
        this.jam=0
      }
      this.moved={x:c.x,z:c.z}
      this.check=0
      if(this.jam>.84&&!this.reverse) {
        this.reverse=.95
        this.reverseSign=(sign(error)||1)
        this.jam=0
        this.replan=0
      }
    }
    if(this.reverse>0){
      this.reverse=max(0,this.reverse-dt)
      target=-5.9
      steer=-this.reverseSign
    }
    c.steer=damp(c.steer,clamp(steer,-1,1),10,dt)
    c.throttle=damp(c.throttle,target>c.speed?1:0,7,dt)
    c.brake=target<c.speed-2
    const speed=approach(c.speed,target,(c.brake?19.2:10.65)*dt)
    const yaw=c.steer*sign(speed)*smooth(.13,4.2,abs(speed))*2.12/(1+.00119*sq(speed))
    c.yawRate=damp(c.yawRate,yaw,10.6,dt)
    c.h=angle(c.h+(c.yawRate+c.spin)*dt)
    c.spin=damp(c.spin,0,4.64,dt)
    c.roll=damp(c.roll,clamp(c.yawRate*speed*.0044,-.106,.106),9,dt)
    c.pitch=damp(c.pitch,c.brake?.052:-.017*c.throttle,9,dt)
    c.slip=clamp((abs(c.yawRate*speed)-16)*.062)
    setSpeed(c,speed,damp(c.sideSpeed,-c.yawRate*speed*.056,8,dt))
    c.x+=c.vx*dt;c.z+=c.vz*dt
    c.y=damp(c.y,city.ground(c),12,dt)
    c.wheel+=c.speed*dt/c.model.radius
    resolveWorld(c,city,opts.breakPost)
    updateMotor(c,dt)
    this.speedLimit=target
  }
}
