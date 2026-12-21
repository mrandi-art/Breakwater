import {clamp,cos,hypot,Random,round,sin,smooth,TAU} from '../core/math'
import type {Pose,Pos} from '../core/math'
import {MOTOR_RATE as rate} from './motor'

// One shared impulse. The sharp pressure front gives way to turbulent
// low frequencies, breaking glass, then increasingly muffled street echoes.
export function blastBuffer(){
  const rng=new Random(336821)
  const samples=new Float32Array(round(2.26*rate))
  let mid=0,low=0,deep=0,dc=0,phase=0
  for(let i=0;i<samples.length;i++){
    const t=i/rate
    const noise=rng.range(-1,1)
    mid+=(noise-mid)*.244
    low+=(noise-low)*.042
    deep+=(noise-deep)*.011
    const air=(noise-mid)*.97*Math.exp(-t/.027)
    const rush=(mid-low)*1.9*Math.exp(-t/.154)
    const body=((low-deep)*2.91+deep*6.51)*Math.exp(-t/.431)
    phase+=TAU*(36+99*Math.exp(-t/.065))/rate
    const thump=sin(phase)*Math.exp(-t/.176)
    const signal=(air+rush+body+thump)*smooth(0,.0018,t)
    dc+=(signal-dc)*.0034
    samples[i]=Math.tanh((signal-dc)*1.81)*.75
  }
  for(let j=0;j<24;j++){
    const first=round(rate*rng.range(.113,1.29))
    const tone=TAU*rng.range(935,4996)/rate
    const gain=rng.range(.019,.124)*Math.exp(-first/rate)
    const life=rng.range(.004,.036)*rate
    for(let n=0;n<life*6;n++){
      const chip=sin(tone*n)+.45*sin(tone*n*1.389)+rng.range(-.59,.59)
      samples[first+n]+=gain*chip*Math.exp(-n/life)*smooth(0,12,n)
    }
  }
  for(const [time,gain,cutoff] of [[.063,.32,.33],[.114,.236,.229],[.25,.174,.149],[.456,.132,.095],[.694,.079,.081]]){
    const delay=round(time*rate)
    let wall=0
    for(let i=delay;i<samples.length;i++){
      wall+=(samples[i-delay]-wall)*cutoff
      samples[i]+=wall*gain
    }
  }
  for(let i=0;i<samples.length;i++){
    samples[i]=Math.tanh(samples[i]*1.38)*.91*smooth(samples.length-1,samples.length-2210,i)
  }
  return samples
}

// Match the stereo convention used by traffic and police. Include elevation
// to keep a blast below a helicopter from playing at point-blank volume.
export function blastAt(listener:Pose&Pos,source:Pos){
  const dx=source.x-listener.x,dz=source.z-listener.z
  const distance=hypot(dx,dz,source.y-listener.y)
  return {
    pan:clamp((dx*cos(listener.h)+dz*sin(listener.h))/Math.max(distance,3),-.79,.79),
    gain:smooth(98,74,distance)/(1+.036*distance),
    delay:Math.min(96,distance)/343,
    cutoff:10100/(1+.064*distance),
  }
}
