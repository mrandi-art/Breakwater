import * as T from 'three'
import {abs,clamp,cos,distSq,floor,hypot,max,min,mix,Random,sin,smooth,sq,sqrt,TAU,translate} from '../core/math'
import type {Impact} from '../sim/damage'
import type {Game} from '../sim/game'
import type {QualityControl} from './quality'
import {TyreMarks,wheelSpray} from './trails'
import {downwash} from './downwash'
import {Plumes} from './plumes'
import {WaterSpray} from './spray'
import {FireView} from './action/fire'
import {BloodPools} from './action/blood'
import {onshore} from './atmosphere'

const capacity=380
const rotation=new T.Quaternion(),angles=new T.Euler(),position=new T.Vector3(),size=new T.Vector3()
const matrix=new T.Matrix4(),color=new T.Color(),paint=new T.Color()

// Collision particles are evaluated at fixed simulation time. Photo mode,
// slow frames, and multiple render passes never spawn extra fragments.
export class ImpactEffects {
  readonly root=new T.Group()
  readonly vapour=new Plumes(544)
  private fire?:FireView
  blood?:BloodPools
  readonly marks=new TyreMarks()
  readonly spray=new WaterSpray()
  readonly chips=new T.InstancedMesh(
    new T.OctahedronGeometry(.5),new T.MeshBasicMaterial(),capacity
  )
  constructor(){
    this.chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.chips.count=0
    this.chips.name='Glass and bodywork fragments'
    this.chips.frustumCulled=false
    this.root.add(this.chips,this.vapour.mesh,this.marks.mesh,this.spray.mesh)
    this.root.visible=false
  }
  private burst(e:Impact,t:number,light:number,cheap:boolean){
    const rng=new Random(floor(e.at*1174)+e.carId*781)
    const strength=e.strength
    const intensity=smooth(.02,.93,strength)
    const fade=1-smooth(1.62,2.32,t)
    const amount=5+floor(23*strength)
    paint.setHex(e.color)
    for(let i=0;i<amount&&this.chips.count<capacity;i++){
      const theta=rng.next()*TAU
      const speed=rng.range(1.3,6.3)*(.42+intensity)
      const vy=rng.range(.16,3.67)*(.67+.63*intensity)
      const vx=cos(theta)*speed+e.vx*.31,vz=sin(theta)*speed+e.vz*.31
      const h=e.y-e.ground+rng.range(-.14,.14)
      const spin=rng.range(-28,28)
      const length=rng.range(.039,.125)*(.56+strength*.54)
      const flare=i%4===1&&strength>.24
      const skew=rng.next()
      if(flare&&t>.29||cheap&&i>amount*.58)continue
      // Solve for first ground hit, then a much shorter bounce and a skid.
      const g=13.5
      const hit=(vy+sqrt(vy*vy+2*g*h))/g
      const rebound=(g*hit-vy)*.33
      const dt=clamp(t-hit,0,rebound*2/g)
      const travel=min(t,hit)+.42*dt+min(max(t-hit-dt,0),.18)*.13
      const y=t<hit?h+vy*t-.5*g*t*t:dt*(rebound-.5*g*dt)
      position.set(e.x+vx*travel,e.ground+.018+y,e.z+vz*travel)
      const bright=light*(.32+skew*.92)
      if(flare){
        const p=1-smooth(.057,.29,t)
        rotation.setFromUnitVectors(horizontalAxis,size.set(vx,vy-g*t,vz).normalize())
        size.set(.128*p,.013*p,.013*p)
        color.setRGB(7.4,2.8,.51).multiplyScalar(p)
      }else{
        const tumble=travel*spin
        rotation.setFromEuler(angles.set(tumble,skew*TAU,tumble*.62))
        const r=length*fade
        size.set(r,r*.15,r*(.22+.61*skew))
        if(i%3===0)color.copy(paint).multiplyScalar(bright)
        else if(i%3===1)color.setRGB(.42,.62,.72).multiplyScalar(bright*(.56+abs(sin(tumble))))
        else color.setScalar(.047*bright)
        if(y<.001)rotation.setFromAxisAngle(positionAxis,theta)
      }
      const n=this.chips.count++
      this.chips.setMatrixAt(n,matrix.compose(position,rotation,size))
      this.chips.setColorAt(n,color)
    }
    if(t>1.47)return
    const drift=(1-Math.exp(-2*t))*.5
    for(let i=0;i<3+strength*6;i++){
      const a=rng.next()*TAU
      const spread=drift*rng.range(.57,4.84)*(.42+intensity)
      const x=e.x+spread*cos(a)+drift*(.5+e.vx*.26)
      const z=e.z+spread*sin(a)+drift*e.vz*.26
      const y=e.y+t*rng.range(.05,.97)+rng.range(-.31,.13)
      const l=light*rng.range(.42,.91)
      const opacity=(.07+intensity*.21)*(1-smooth(.01,rng.range(.59,1.45),t))
      this.vapour.add(x,y,z,(.44+drift*3.4)*rng.range(.66,1.23),a+t*.57,l,l*.935,l*.821,opacity,e.ground)
    }
  }
  update(g:Game,q:QualityControl,night:number){
    const light=mix(1,.115,night)*(1-g.rain*.31)
    this.chips.count=0
    this.vapour.start()
    const fx=g.effects
    if(!this.blood&&g.falls.bodies.size){
      this.blood=new BloodPools()
      this.root.add(this.blood.mesh)
    }
    this.blood?.update(g,q)
    if(!this.fire&&(fx.flights.length||fx.bursts.length||fx.fires.length||g.law.tanks.warning)){
      this.fire=new FireView(this.vapour)
      this.root.add(this.fire.root)
    }
    this.fire?.update(g,q,night)
    for(const e of fx.bursts){
      const t=g.time-e.at
      if(t>2.32||distSq(e,g.p)>sq(56)||!q.visible(e,e.y,9))continue
      this.burst({...e,y:max(e.y,e.floor+.26),ground:e.floor,vx:0,vz:0,strength:1,
        color:0x574b42,side:0,front:0,carId:floor(e.z)},t,light,q.cheap)
    }
    for(const e of g.impacts.events){
      const t=g.time-e.at
      if(t<0||t>2.32||distSq(e,g.p)>sq(q.cheap?26:60)||!q.visible(e,e.y,8))continue
      this.burst(e,t,light,q.cheap)
    }
    // Escaping steam gives an early warning that the engine is losing power.
    // Use the velocity to trail the emitter when the car is still moving.
    for(const actual of g.autos){
      const c=actual===g.ride&&g.garage.preview?g.garage.preview:actual
      if(c.wreckedAt!==undefined){
        // The last smoke hangs above a cooling wreck after the damaging
        // fire is out. Repair or removal clears it with the vehicle.
        const t=g.time-c.wreckedAt
        if(t<5.4||t>13||distSq(c,g.p)>sq(q.cheap?24:54)||!q.visible(c,c.y+3,6))continue
        const amount=smooth(5.4,6.7,t)*(1-smooth(7.1,13,t))
        const count=q.cheap?8:15
        for(let i=0;i<count;i++){
          const phase=(t*.35+i/count)%1
          const a=i*2.4+phase*1.72
          const drift=phase*phase*(3.45+g.rain*2.96)
          const x=c.x+cos(a)*.48+onshore.x*drift,z=c.z+sin(a)*.81+onshore.y*drift
          const y=c.y+c.model.height*.46+phase*6.41
          const ash=(.086+.156*phase)*light
          const opacity=amount*smooth(0,.17,phase)*(1-smooth(.31,1.,phase))
          this.vapour.add(x,y,z,.61+phase*3.3,a,ash,ash,ash*1.04,opacity*.4,c.y)
        }
        continue
      }
      if(c.health>56||distSq(c,g.p)>sq(q.cheap?12:36)||!q.visible(c,c.y+2,5))continue
      const intensity=1-smooth(2,56,c.health)
      const speed=hypot(c.vx,c.vz)
      const life=mix(1.85,.52,clamp(speed/19))
      const count=q.cheap?8:15
      const p=translate(c,c.h,c.model.length*.283,c.panels[0]>c.panels[1]?-.43:.43)
      for(let i=0;i<count;i++){
        const n=g.time/life+i/count+c.id*.133
        const phase=n-floor(n)
        const a=floor(n)*.832+i*2.299
        const drag=phase*phase*life*.31
        const wind=phase*(.5+.27*sin(a))
        const x=p.x+wind+sin(a)*(.098+.25*phase)-drag*c.vx
        const y=c.y+c.model.height*.636+phase*life*(1.2+.27*sin(a*4))
        const z=p.z+cos(a)*(.18+.35*phase)-drag*c.vz
        const shade=light*(mix(.67,.063,intensity)+.026*sin(a))
        const opacity=(.074+intensity*.239)*(1-smooth(.13,.96,phase))*smooth(0,.12,phase)
        this.vapour.add(x,y,z,.32+phase*1.79,a+phase*1.06,shade,shade,shade*1.04,opacity)
      }
    }
    this.marks.update(g,q)
    this.spray.update(g,q,night)
    wheelSpray(g,q,night,this.vapour)
    downwash(g,q.cheap,light,this.vapour)
    this.vapour.finish()
    this.chips.visible=this.chips.count>0
    if(this.chips.visible){
      this.chips.instanceMatrix.needsUpdate=true
      this.chips.instanceColor!.needsUpdate=true
    }
    this.root.visible=!!this.blood?.mesh.visible||!!this.fire?.root.visible||this.spray.mesh.visible||
      this.chips.visible||this.vapour.mesh.visible||this.marks.mesh.visible
  }
}
const horizontalAxis=new T.Vector3(1,0,0)
const positionAxis=new T.Vector3(0,1,0)
