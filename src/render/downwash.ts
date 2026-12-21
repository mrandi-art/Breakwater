import {cos,distSq,floor,mix,sin,smooth} from '../core/math'
import {waterHeight} from '../world/tides'
import type {Game} from '../sim/game'
import type {Plumes} from './plumes'

// Time-parametric particles, so an idle tab, a change in quality or a
// second reflection pass cannot leave a trail frozen beside the airframe.
export function downwash(g:Game,cheap:boolean,light:number,mist:Plumes){
  const f=g.flight
  if(f.rpm<.28||distSq(g.p,f)>2500||f.y>18)return
  const ground=g.city.ground(f)
  const height=f.y-ground
  const force=f.wash*(1-smooth(6,18,height))
  if(force<.02)return
  const count=cheap?36:74
  const tint=light*1.02
  const point={x:0,z:0}
  for(let i=0;i<count;i++){
    const u=g.time*(.81+.28*sin(i*5.16))+i*.382
    const t=u-floor(u),cycle=floor(u)
    const a=i*2.39996+t*.61+cycle*1.649
    const k=.5+.5*sin(i*49.35+cycle*13)
    const radius=1.95+height*.093+1.07*k+8.13*t
    const lag=.11+.456*t
    point.x=f.x+sin(a)*radius-f.vx*lag+t*(.43+g.rain)
    point.z=f.z-cos(a)*radius-f.vz*lag
    const surface=g.city.surface(point)
    const sea=surface==='water'
    const sand=surface==='sand'
    const wet=sea?1:g.wet
    const base=sea?waterHeight(point,g.time,g.rain):g.city.ground(point)
    if(Math.abs(base-ground)>1.65)continue
    const strength=sea?.294:sand?.26:.074+wet*.079
    const opacity=strength*force*sin(t*Math.PI)*(1.1-k*.382)*(cheap?1.34:1)
    const y=base+.13+t*t*(.86+k*.89)+.17*k
    const size=(1.12+2.49*t+1.17*k)*(cheap?1.17:1)
    const sandiness=(sand?1:.53)*(1-wet)
    const r=mix(.76,1,sandiness),b=mix(.99,.496,sandiness)
    mist.add(point.x,y,point.z,size,a*2.77,tint*r,tint*.84,tint*b,opacity,base-.06)
  }
}
