import {abs,angle,bearing,clamp,cos,distSq,hypot,max,min,PI,sin,smooth,sq,translate} from '../../core/math'
import type {Pose} from '../../core/math'
import type {Fixture,LightPost,StreetLamp} from '../../world/street'
import type {Game} from '../game'
import type {Solid} from '../../world/spatial'
import {carHit} from '../vehicle'
import type {Burst} from './street-effects'

type ObjectOnStreet=StreetLamp|LightPost|Fixture
export interface Fallen extends Pose {
  y:number
  lean:number
  direction:number
  at:number
  height:number
  radius:number
  spin:number
  travel:number
  span:number
  landed:boolean
  settled:boolean
}

// The feet of vault benches and hydrants stay anchored. The five other
// pavement models carry a resting radius and travel with the impulse.
const loose:Partial<Record<Fixture['kind'],[number,number,number]>>={
  bin:[1.2,.35,3.6],meter:[1.6,.16,1.18],box:[1.24,.35,1.96],
  planter:[1.14,.43,2.25],board:[1.18,.32,4.13]
}

export function facing(p:ObjectOnStreet){
  return 'kind' in p&&p.kind==='board'?p.h-PI*.5+.24:p.h
}

function pivot(g:Game,p:StreetLamp|LightPost,away:number,height:number){
  // Choose a clear landing along the pavement if the impulse would drive
  // a lamp through a shop wall. Lay the cross arm flat as the pole tips.
  const signal='junction' in p
  const heading=signal?p.h:away
  let dir=away,spin=0,best=-Infinity
  for(const delta of [0,.63,-.63,PI*.5,-PI*.5,PI]){
    const d=heading+delta,tip=translate(p,d,height)
    const room=g.city.trace(p,tip,.65,.24,true)
    const alignment=cos(away-d)
    for(const side of [-1,1]){
      const cross=translate(tip,d+side*PI*.5,signal?7.95:p.arm+.44)
      const gap=g.city.trace(tip,cross,.65,.24,true)
      const h=angle(d+side*PI*.5+(signal?PI*.5:0)-p.h)
      const score=min(room,gap)*5+alignment-.19*abs(h)
      if(score>best){best=score;dir=d;spin=h}
    }
  }
  return {dir,spin}
}

export class StreetDebris {
  readonly fallen=new Map<ObjectOnStreet,Fallen>()

  private dropPost(g:Game,p:StreetLamp|LightPost,heading:number,force:number,at:number){
    const height='height' in p?p.height:6.34
    const {dir,spin}=pivot(g,p,heading,height)
    g.city.removeSolid(p.solid)
    this.fallen.set(p,{x:p.x,z:p.z,y:g.city.ground(p),h:p.h,lean:0,direction:dir,spin,travel:0,
      at,height,radius:'junction' in p?.4:.224,span:1.126-.48*force,landed:false,settled:false})
  }

  strike(g:Game,solid:Solid,heading:number,speed:number){
    const {lights,signals}=g.city.furniture
    const post=lights.find(p=>p.solid===solid)??signals.find(p=>p.solid===solid)
    if(!post)return false
    this.dropPost(g,post,heading,smooth(4,23,speed),g.time)
    return true
  }

  blast(g:Game,e:Burst){
    const {props,lights,signals}=g.city.furniture
    const affect=(p:ObjectOnStreet)=>{
      if(distSq(p,e)>sq(e.size+.86)||this.fallen.has(p))return
      const pole='solid' in p,signal='junction' in p
      const dimensions=pole?undefined:loose[p.kind]
      const height=pole?('height' in p?p.height:6.34):dimensions?.[0]
      if(height===undefined)return
      const ground=g.city.ground(p)
      const d=hypot(e.x-p.x,e.z-p.z,max(0,e.y-ground-height))
      const range=signal?e.size*.81:pole?e.size+.45:e.size+.86
      if(d>=range||g.city.trace(e,p,ground+.82,0,true)<.999)return
      const force=1-smooth(.52,range,d)
      const dir=d<.001?p.h:bearing(e,p)
      if(pole)return this.dropPost(g,p,dir,force,e.at)
      if(!dimensions)return
      const [,radius,impulse]=dimensions
      const path=height+.54+impulse*force
      const clear=g.city.trace(p,translate(p,dir,path),ground+.54,radius,true)
      const travel=max(0,path*clear-height)
      const spin=sin(p.x*13+p.z*7)*(.62+force*3.41)
      this.fallen.set(p,{x:p.x,z:p.z,y:ground,h:facing(p),lean:0,direction:dir,spin,travel,
        at:e.at,height,radius,span:.64-.24*force,landed:false,settled:false})
    }
    for(const lamp of lights)affect(lamp)
    for(const signal of signals)affect(signal)
    for(const p of props)affect(p)
  }

  update(g:Game){
    for(const [p,f] of this.fallen){
      const age=g.time-f.at
      const pole='solid' in p
      // Rebuild only far outside the active block and away from traffic.
      if(age>65&&distSq(g.p,p)>sq(245)&&!g.autos.some(c=>distSq(c,p)<sq(6)&&carHit(c,p,f.radius))){
        if(pole)g.city.solid(p.solid)
        this.fallen.delete(p)
        continue
      }
      if(f.settled)continue
      const t=clamp(age/f.span)
      const bounce=clamp((age-f.span)/.28)
      const u=pole?t*(.23+.77*t):1-(1-t)**2
      const travel=f.travel*(u*.87+.13*(1-(1-bounce)**2))
      f.x=p.x+sin(f.direction)*travel
      f.z=p.z-cos(f.direction)*travel
      f.h=facing(p)+f.spin*smooth(0,1,t)
      f.lean=PI*.5*(pole?u:t)-sin(bounce*PI)*(pole?.089:.226)
      const lift=pole?0:4*t*(1-t)*(.31+.162*f.travel)+sin(bounce*PI)*.13
      const floor=g.city.ground(f)
      const tip=translate(f,f.direction,f.height)
      const slope=Math.atan2(floor-g.city.ground(tip),f.height)
      f.lean+=slope*smooth(.62,1,t)
      f.y=floor+f.radius*sin(f.lean)+lift+.016
      if(t===1&&!f.landed){
        f.landed=true
        if(distSq(g.p,p)<sq(37))g.cue(pole?'clank':'rattle')
      }
      f.settled=bounce===1
    }
  }
}
