import {cos,sin,PI,smooth,TAU} from '../core/math'
import {WEST_SHORE} from './roads'
import {SEA} from './sand'

// Both sailing lanes lie beyond the helicopter boundary. The ends wrap well
// past the fog horizon, so no boat crosses a playable route or pops inshore.
export const departures=[
  {z:-372,lane:0,paint:1},{z:120,lane:0,paint:0},{z:529,lane:0,paint:3},
  {z:926,lane:0,paint:2},{z:-912,lane:0,paint:0},
  {z:-424,lane:1,paint:2},{z:97,lane:1,paint:3},{z:470,lane:1,paint:1},
  {z:882,lane:1,paint:0},{z:-926,lane:1,paint:3}
]
export function underSail(id:number,t:number,storm:number){
  const {z:origin,lane}=departures[id]
  const dir=lane?1:-1
  const z=((origin+dir*t*(lane?4.2:3.62)+1200)%2400+2400)%2400-1200
  const sweep=z*.015+id*2.91
  const x=WEST_SHORE-151-47*lane+6.6*sin(sweep)
  const h=(lane?PI:0)-Math.atan(.099*cos(sweep))
  const beat=t*1.47+id*3.1
  return {x,z,h,roll:dir*(.091+.065*storm)+(.043+.067*storm)*sin(beat),
    pitch:(.031+.051*storm)*sin(beat*.81+.4),heave:.072*sin(beat*.923)}
}

// Small groups follow overlapping glides along the public beach. Keep them
// well west of the road, outside the pier deck and clear of the Ferris wheel.
export const roosts=[-494,-351,-264,-90,46,120,253,358,517,630]
export const gulls=roosts.flatMap((z,i)=>Array.from({length:3+i%3},(_,j)=>({
  x:-89-9*(i%4)-j*2.6,z:z+j*3.7,r:27+j*1.49,offset:i*1.76+j*.26,
  direction:i%2===1?1:-1,seed:i*7+j*5.14
})))
export function glide(b:typeof gulls[number],time:number,rain:number){
  const omega=(.307-.006*(b.r-27))*b.direction
  const a=time*omega+b.offset,phase=b.seed+a*2
  const x=b.x+b.r*cos(a),z=b.z+b.r*sin(a)
  const y=SEA+6.1+2.6*sin(phase)+.45*cos(a*3)+rain*2.54
  const h=(b.direction>0?PI:0)+a
  const pitch=Math.atan((5.2*cos(phase)-1.35*sin(3*a))*b.direction/b.r)
  const roll=-b.direction*Math.atan(omega*omega*b.r/9.81)
  const beat=TAU*(3.3+.15*cos(b.seed))*time+b.seed
  // Recovery bends the outer feathers a fraction behind the upper wing.
  const effort=smooth(-.18,.41,cos(phase)*b.direction+.12*sin(b.seed+time)+rain*.3)
  const arm=.196+effort*.68*sin(beat)
  const tip=-.32+effort*(.49*sin(beat-.92)-.19*sin(beat))
  return {x,y,z,h,roll,pitch,arm,tip}
}
