import {clamp,cos,mix,Random,round,sin,smooth,TAU} from '../core/math'
import type {Gun} from '../sim/action/loadout'
import {MOTOR_RATE as rate} from './motor'

export type Report=Gun|'gunshot'

const profiles={
  revolver:{seed:128,span:.81,body:175,crack:.85,weight:1.16,decay:.087,echo:.165},
  shotgun:{seed:307,span:.96,body:121,crack:.69,weight:1.32,decay:.124,echo:.213},
  rifle:{seed:519,span:.39,body:242,crack:.93,weight:.84,decay:.046,echo:.111},
  gunshot:{seed:612,span:.61,body:196,crack:.6,weight:.87,decay:.072,echo:.146},
}

// A very short pressure transient, a noisy low-mid body and progressively
// darker reflections. Use independent seeded textures for each weapon.
export function reportBuffer(id:Report){
  const p=profiles[id],rng=new Random(p.seed)
  const samples=new Float32Array(round(rate*p.span))
  let bass=0,mid=0,air=0,dc=0
  const cutoff=1-Math.exp(-TAU*p.body/rate)
  for(let i=0;i<samples.length;i++){
    const t=i/rate
    const noise=rng.range(-1,1)
    bass+=(noise-bass)*cutoff
    mid+=(noise-mid)*.21
    air+=(noise-air)*.72
    const attack=1-Math.exp(-t/.00024)
    const snap=(air-mid)*p.crack*2.6*Math.exp(-t/.014)
    const body=((mid-bass)*1.36+bass*4.95)*p.weight*Math.exp(-t/p.decay)
    const wave=t*p.body
    const thump=(1-4.3*wave)*Math.exp(-2.7*wave)*1.64
    const rumble=(sin(TAU*wave*.57)+.43*sin(TAU*wave*.97))*Math.exp(-t/.034)*.31
    let value=attack*(snap+body+thump+rumble)
    // Two short slide movements between the report and the next shot.
    if(id==='shotgun'){
      for(const start of [.306,.452]){
        const a=t-start
        if(a>0)value+=((air-mid)*.41+mid*.58)*(1-Math.exp(-a/.001))*Math.exp(-a/.028)
      }
    }
    dc+=(value-dc)*.007
    samples[i]=Math.tanh((value-dc)*1.36)*.8
  }
  for(const [delay,gain] of [[.039,.21],[.074,.145],[p.echo,.17],[p.echo+.056,.099],[p.echo+.127,.06]]){
    const skip=round(rate*delay)
    let reflection=0
    for(let i=skip;i<samples.length;i++){
      reflection+=(samples[i-skip]-reflection)*.27
      samples[i]+=reflection*gain
    }
  }
  for(let i=0;i<samples.length;i++){
    samples[i]=clamp(samples[i],-.91,.91)*smooth(samples.length-1,samples.length-790,i)
  }
  return samples
}

// A soft two-call wail followed by a rest. The audio clock drives pitch,
// even on a slow render frame, and both ends of the loop fade to silence.
export function sirenBuffer(){
  const samples=new Float32Array(round(rate*6.4))
  let phase=0
  for(let i=0;i<samples.length;i++){
    const t=i/rate
    const second=t>=3.24
    const u=second?(t-3.24)/2.43:t/3.26
    if(u>1)continue
    const bend=.5-.5*cos(TAU*(u+.051*sin(TAU*u)))
    const hz=mix(second?473:421,second?719:668,bend)
    phase+=TAU*hz/rate
    const amp=smooth(0,.11,u)*smooth(1,.78,u)*(second?.83:1)
    samples[i]=amp*(.83*sin(phase)+.13*sin(2*phase+.32)+.045*sin(3*phase))
  }
  return samples
}

export function sirenGain(distance:number,searching:boolean,volume:number){
  return .062*volume*(searching?.42:1)*smooth(123,5,distance)
}
