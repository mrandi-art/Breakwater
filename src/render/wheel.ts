import * as T from 'three'
import { cos, distSq, mix, sin, sq, TAU } from '../core/math'
import type { Game } from '../sim/game'
import {rimAngle,DECK_Y,wheel,cabin} from '../world/pier'
import type { Materials } from './materials'
import type { QualityControl } from './quality'
import { Batch } from './mesh'
import type { XYZ } from './mesh'

const shell=0xe7e4cf,teal=0x2f878a,blue=0x145768,ruby=0xe33b36,lemon=0xfabd42
const steel=0x80919a,midnight=0x183138
const lights=[0xffc754,0xff4050,0xff7e33,0x2aeed4,0x47aeff,0xf13794]
const sides=[-1,1]
function buildCabin(m:Materials,tone:number){
  const b=new Batch(m.detail)
  b.loft([
    [-1.885,.81,.883],[-1.825,.928,.988],[-1.661,.984,1.032],[-1.131,1.01,1.057],
    [-1.036,1.032,1.08],[-1.003,1.035,1.083],
  ],tone,12,.54)
  b.loft([[-1.046,1.056,1.104],[-.968,1.044,1.094]],shell,12,.54)
  b.loft([[-1.648,.998,1.04],[-1.569,1.026,1.067]],shell,12,.54)
  // Open top of the lower shell. Benches sit on opposite sides of the cabin.
  b.loft([[-.964,.984,1.032],[-.955,.985,1.032]],midnight,12,.54)
  for(const s of sides){
    for(const t of sides){
      b.tube([s*.836,-.989,t*.884],[s*.79,.286,t*.854],.033,shell,6)
    }
    b.tube([-.792,-.016,s*.866],[.792,-.016,s*.866],.027,steel,6)
    b.tube([s*.797,-.967,0],[s*.796,.312,0],.024,shell,5)
  }
  b.loft([[.215,1.104,1.145],[.299,1.11,1.15],[.471,.77,.83],[.519,.344,.61]],tone,12,.68)
  b.loft([[.197,1.112,1.155],[.248,1.121,1.159]],shell,12,.69)
  b.box(0,.535,0,1.369,.174,.177,midnight)
  for(const s of sides){
    b.tube([s*.66,.601,0],[s*1.64,.045,0],.08,blue,6)
    b.tube([s*.656,.581,0],[s*1.506,.078,0],.049,shell,5)
  }
  const geometry=b.geometry().translate(0,-.601,0)
  const mesh=new T.InstancedMesh(geometry,m.detail,wheel.seats/3)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
  return mesh
}

export class Windward {
  root=new T.Group()
  private rotor=new T.Group()
  private cabins:T.InstancedMesh[]=[]
  private matrix=new T.Matrix4()
  private lamps:T.MeshBasicMaterial
  constructor(m:Materials){
    this.root.position.set(wheel.x,wheel.y,wheel.z)
    this.root.add(this.rotor)
    const base=new Batch(m.detail)
    for(const s of sides){
      for(const t of sides){
        const bottom=DECK_Y-wheel.y
        const foot:XYZ=[3.173*s,bottom,10.176*t]
        base.box(foot[0],bottom+.333,foot[2],1.64,.671,1.894,0x9c9487)
        base.tube(foot,[s*2.48,0,0],.579,teal,9,.339)
        base.tube([3.33*s,bottom+1.12,t*10.27],[s*2.751,0,t*.19],.094,lemon,7)
        base.tube([3.165*s,bottom+1.2,t*9.137],[s*2.47,-.646,t*.34],.076,shell,6)
      }
      for(let i=2;i<6;i++){
        const v=i/6
        const x=s*mix(3.17,2.48,v)
        const y=(DECK_Y-wheel.y)*(1-v),z=10.16*(1-v)
        base.tube([x,y,-z],[x,y,z],.116,teal,6)
      }
      base.tube([s*2.66,0,0],[s*3.05,0,0],1.781,ruby,21)
      base.tube([s*3.046,0,0],[s*3.247,0,0],1.452,lemon,21)
      for(let j=0;j<5;j++)base.box(s*3.269,-.17-j*.236,0,.073,.088,2.794-j*.201,ruby)
    }
    base.tube([-2.89,0,0],[2.89,0,0],.904,midnight,15)
    base.finish(this.root)
    const rim=new Batch(m.detail)
    const lamps=this.lamps=new T.MeshBasicMaterial({vertexColors:true})
    const bulb=new Batch(lamps)
    const r=wheel.radius-2.88,n=wheel.seats
    const point=(x:number,a:number,radius=r):XYZ=>[x,-cos(a)*radius,sin(a)*radius]
    for(let j=0;j<n;j++){
      const a=j*TAU/n,d=TAU/n
      for(const s of sides) {
        rim.tube(point(s*1.67,a,wheel.radius),point(s*1.67,a),.117,teal,7,.201)
        rim.tube(point(s*1.67,a,wheel.radius),point(s*1.67,a+.072),.077,shell,6)
        bulb.tube(point(s*1.8,a,wheel.radius-.066),point(s*1.82,a),.054,lights[j%6],4)
        rim.tube(point(s*1.67,a),point(s*1.67,a+d),.142,shell,6)
        rim.tube(point(s*1.61,a,r-1.96),point(s*1.61,a+d,r-1.96),.134,teal,6)
        rim.tube(point(s*1.615,a,r-1.96),point(s*.827,a+.071,1.69),.086,shell,5,.166)
        rim.tube(point(s*1.625,a,r-1.96),point(-s*.754,a+d,2.43),.059,steel,5)
        rim.tube(point(s*1.76,a,r-1.96),point(s*1.123,a,3.01),.07,lights[j%6],5)
        for(let k=0;k<4;k++){
          const offset=a+d*k/4
          rim.tube(point(s*1.655,offset,k%2?r-1.87:r-.098),point(s*1.652,offset+d/4,k%2?r-.098:r-1.87),.064,shell,5)
        }
        // Linear strips and incandescent bulbs follow the rotor.
        bulb.tube(point(s*1.827,a),point(s*1.827,a+d),.067,lights[j%6],4)
        bulb.tube(point(s*1.775,a,r-1.97),point(s*1.136,a,2.88),.046,lights[j%6],4)
        for(let k=0;k<5;k++){
          const u=k/5
          const x=1.852*s
          const y=mix(-cos(a)*r,-cos(a+d)*r,u)
          const z=mix(sin(a)*r,sin(a+d)*r,u)
          bulb.sphere(x,y,z,.078,.143,.141,0xffeed6,4)
        }
      }
      rim.tube(point(-1.78,a,wheel.radius),point(1.78,a,wheel.radius),.122,blue,6)
      rim.tube(point(-1.626,a,r-1.92),point(1.626,a,r-1.92),.079,steel,5)
      rim.tube(point(1.64,a,r-1.92),point(-1.64,a+d,r-1.91),.065,shell,5)
    }
    rim.finish(this.rotor)
    bulb.finish(this.rotor,{cast:false})
    for(const color of [ruby,blue,lemon]){
      const instance=buildCabin(m,color)
      this.cabins.push(instance)
      this.root.add(instance)
    }
  }
  update(g:Game,q:QualityControl,night:number){
    this.root.visible=distSq(g.p,wheel)<sq(q.cheap?199:512)&&q.visible(wheel,wheel.y,28,39)
    if(!this.root.visible)return
    this.lamps.color.setScalar(.704+night*3.096)
    this.rotor.rotation.x=-rimAngle(g.time)
    for(let i=0;i<wheel.seats;i++) {
      const pos=cabin(g.time,i)
      const mesh=this.cabins[i%3]
      this.matrix.makeTranslation(0,pos.y-wheel.y,pos.z-wheel.z)
      mesh.setMatrixAt(Math.floor(i/3),this.matrix)
    }
    for(const m of this.cabins)m.instanceMatrix.needsUpdate=true
  }
}
