import { clamp, cos, min, PI, Random, round, sin, TAU } from '../core/math'

/** A linear PCM loop with a whole number of engine cycles. */
export const MOTOR_RATE=32000
export const BASE_RPM=2190

function normalise(buffer:Float32Array,target:number,drive:number) {
  let sum=0,sq=0
  for(const s of buffer)sum+=s
  const mean=sum/buffer.length
  for(let i=0;i<buffer.length;i++) {
    const v=buffer[i]-mean
    sq+=v*v
  }
  const scale=target/Math.sqrt(sq/buffer.length)
  for(let i=0;i<buffer.length;i++)buffer[i]=Math.tanh((buffer[i]-mean)*scale*drive)
  return buffer
}
export function motorLoop(load:boolean) {
  const cycles=31
  const d=120/BASE_RPM
  const len=round(d*cycles*MOTOR_RATE)
  const buffer=new Float32Array(len)
  const rng=new Random(load?33748:953675)
  const sampleLen=round(.091*MOTOR_RATE)
  // Slightly uneven pulses through two banks with separate resonances.
  const levels=[1,.74,.97,.66,.77,1.11,.73,.89]
  for(let i=0;i<cycles*8;i++) {
    const phase=i/8+rng.range(-.0031,.0031)
    const start=round(phase*len/cycles)+len
    const voice=i%8
    const force=levels[voice]*rng.range(.88,1.17)
    const partial=voice%2===0?126:119
    let turbulence=0
    for(let k=0;k<sampleLen;k++) {
      const t=k/MOTOR_RATE
      const body=sin(TAU*t*partial)*Math.exp(-t*58)+.73*sin(TAU*t*88)*Math.exp(-t*71)
      const box=sin(TAU*t*236)*Math.exp(-t*182)+.43*sin(TAU*t*415)*Math.exp(-t*243)
      turbulence=.81*turbulence+.19*rng.range(-1,1)
      const rasp=(turbulence*1.7+.37*sin(TAU*t*717)+.16*sin(TAU*t*893))*Math.exp(-t*328)
      const thump=force*(body+box*(load?.89:.47)+rasp*(load?1.85:.325))
      buffer[(start+k)%len]+=thump*clamp(t*1175)
    }
  }
  let rub=0
  for(let i=0;i<len;i++) {
    const a=i*cycles*TAU/len
    rub+=.127*(rng.range(-1,1)-rub)
    const pressure=sin(a*4)+.49*sin(a*2)+.29*sin(a*6)
    const windup=load?.169*sin(a*19)+.109*sin(a*25):0
    buffer[i]+=pressure*.275+rub*(load?.71:.21)+windup
  }
  return normalise(buffer,.238,load?1.43:1)
}

// Derive both timbres from complete four-stroke cycles so a loop can
// change pitch at every physics tick without discontinuous oscillator resets.
export const BIKE_RPM={cruiser:2100,sport:4410}
export function bikeLoop(kind:keyof typeof BIKE_RPM){
  const sport=kind==='sport',base=BIKE_RPM[kind],cycles=sport?73:35
  const len=round(120*cycles*MOTOR_RATE/base),samples=new Float32Array(len)
  const pulses=sport?[0,.25,.5,.75]:[0,.399]
  const rng=new Random(sport?9134:7725)
  for(let n=0;n<cycles;n++)for(const phase of pulses){
    const start=round((n+phase+rng.range(-.002,.002))*len/cycles)+len
    const strength=(phase===0?1:sport?.95:.824)*rng.range(.94,1.059)
    const body=sport?202:83
    let noise=0
    for(let k=0;k<(sport?.041:.106)*MOTOR_RATE;k++){
      const t=k/MOTOR_RATE
      noise=noise*.73+.27*rng.range(-1,1)
      const boom=(sin(TAU*body*t)+.48*sin(TAU*body*1.592*t))*Math.exp(-t*(sport?132:57))
      const crack=(sin(TAU*(sport?562:351)*t)+noise*2.26)*Math.exp(-t*(sport?301:227))
      samples[(start+k)%len]+=strength*(boom+crack*.684)*clamp(t*1452)
    }
  }
  for(let i=0;i<len;i++){
    const a=TAU*cycles*i/len
    samples[i]+=sport?.47*sin(4*a)+.256*sin(12*a)+.131*sin(19*a)+.085*sin(27*a):
      .173*sin(2*a)+.171*sin(4*a)+.105*sin(7*a)+.063*sin(15*a)
  }
  return normalise(samples,.278,sport?1.39:1.13)
}

/** Filterable tyre, air and rain sources. */
export function noiseLoop(brown:boolean) {
  const buffer=new Float32Array(MOTOR_RATE*3)
  const rng=new Random(brown?573276:73351)
  let x=0
  for(let i=0;i<buffer.length;i++){
    x=brown?x*.982+(.09*rng.range(-1,1)):rng.range(-1,1)
    buffer[i]=x*min(1,i/50,(buffer.length-i)/50)
  }
  return normalise(buffer,.32,1)
}

/** Four pulses per turn at the same nominal 5.6 Hz as the main rotor.
 * Accumulate overlapping pressure waves across the seam of the loop. */
export function flightLoop(turbine=false){
  const turns=14,len=round(MOTOR_RATE*turns/5.6)
  const data=new Float32Array(len),rng=new Random(turbine?0x77a:0x6246)
  if(turbine){
    let hiss=0
    for(let i=0;i<len;i++){
      const t=TAU*i/len
      hiss=.62*hiss+.38*rng.range(-1,1)
      const fan=t*363+.142*sin(5*t)
      const turbine=t*1602+.083*sin(13*t)
      data[i]=hiss*.72+.109*sin(fan)+.044*sin(fan*2)+.032*sin(turbine)+.014*sin(t*3236+.171*sin(13*t))
    }
  }else{
    for(let j=0;j<turns*4;j++){
      const off=round(j*len/(turns*4))
      const strength=[1,.733,.814,.672][j%4]*rng.range(.926,1.029)
      let gust=0
      for(let i=0;i<MOTOR_RATE*.096;i++){
        const t=i/MOTOR_RATE,k=(i+off)%len
        const pulse=(1-Math.exp(-t*1333))*Math.exp(-t*79)
        gust=.845*gust+.155*rng.range(-1,1)
        data[k]+=strength*pulse*(.67*sin(TAU*t*(96-440*t))+.36*sin(TAU*t*(158-606*t))+gust*2.05)
      }
    }
  }
  // Taper the last fraction of a blade interval into the first sample.
  const start=data[0]
  for(let i=0;i<96;i++)data[len-1-i]=start+(data[len-1-i]-start)*(.5-.5*cos(PI*i/96))
  return normalise(data,turbine?.182:.236,1.04)
}

/** The Skimmer has a sealed electric impeller. Harmonics run for a whole
 * number of cycles, with a quiet beat between motor and blade tones. */
export function impellerLoop(){
  const samples=new Float32Array(2*MOTOR_RATE)
  for(let i=0;i<samples.length;i++){
    const t=TAU*i/samples.length
    const phase=229*t+.25*sin(t*9)+.056*sin(19*t)
    const rotation=.72*sin(phase)+.29*sin(2*phase+.2)
    const blades=(.18*sin(5*phase)+.069*sin(10*phase+.74))*(1+.134*sin(t*7))
    const hull=.31*sin(113*t)+.15*sin(351*t+.88)
    samples[i]=rotation+blades+hull
  }
  return normalise(samples,.191,1.12)
}
