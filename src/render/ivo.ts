import {TAU,cos,sin} from '../core/math'
import type {Materials} from './materials'
import {Batch} from './mesh'

export const raceKit={skin:0x87513e,shorts:0x173444}
const {skin,shorts}=raceKit,red=0xf55131,sun=0xffc434,ivory=0xffebc8,ink=0x122736

/** Ivo wears a short course tri-suit and a bright swim cap. Deep contrasts
 * let the shoulders stay legible in building shade and in the surf. */
export function raceTop(m:Pick<Materials,'solid'>){
  const b=new Batch(m.solid)
  b.loft([[-.153,.12,.114],[-.109,.174,.122],[-.038,.163,.121],[.144,.156,.108]],shorts,14)
  b.loft([[.017,.159,.117],[.067,.16,.119],[.197,.156,.116],[.315,.194,.13,0,-.008],
    [.396,.213,.133,0,-.013],[.485,.197,.115],[.514,.166,.1],[.579,.072,.067]],red,18)
  b.loft([[.085,.165,.119],[.138,.163,.12]],ivory,18)
  b.loft([[.12,.166,.12],[.142,.165,.118]],sun,18)
  b.loft([[.525,.081,.078],[.599,.063,.068],[.673,.063,.067,0,-.014],[.703,.076,.071,0,-.012]],skin,13)
  b.loft([[.554,.118,.094],[.581,.089,.077],[.596,.08,.072]],ink,15)
  for(const s of [-1,1]){
    b.tube([s*.166,.463,.003],[s*.221,.482,0],.083,red,11,.077)
    b.tube([s*.21,.477,0],[s*.238,.48,0],.078,sun,11,.074)
    b.tube([s*.163,.465,.077],[s*.121,.501,.082],.019,sun,8)
  }
  // White bib and dark seven-segment race number on the back.
  b.box(0,.313,.121,.218,.16,.009,ivory)
  const bars=[[-1,1],[-1,-1],[1,1],[1,-1]]
  for(const x of [-.05,.05]){
    for(const y of [.259,.313,.367])b.box(x,y,.129,.062,.014,.009,ink)
    for(const [side,up] of bars){
      if(x<0&&side===up)continue
      b.box(x+side*.028,.313+.026*up,.129,.014,.051,.009,ink)
    }
  }
  return b
}

export function raceHead(m:Pick<Materials,'detail'>){
  const b=new Batch(m.detail)
  b.loft([[-.128,.041,.052,0,-.057],[-.099,.071,.086,0,-.026],[-.037,.089,.099,0,-.008],
    [.024,.094,.105],[.086,.079,.087],[.113,.041,.056]],skin,18)
  b.sphere(0,-.044,-.109,.018,.024,.024,skin,10)
  b.sphere(0,-.078,-.111,.032,.009,.006,0x6d392c,9)
  b.sphere(0,-.107,-.093,.04,.022,.02,0x321e19,10)
  b.sphere(0,.041,.019,.102,.105,.114,red,18)
  b.loft([[.005,.104,.125,0,.01],[.017,.102,.125,0,.01]],sun,17)
  for(const s of [-1,1]){
    b.sphere(s*.089,-.03,.005,.016,.028,.019,skin,7)
    b.tube([s*.061,-.013,-.1],[s*.105,.001,.021],.01,ink,7)
    b.sphere(s*.042,-.022,-.106,.043,.028,.019,ink,11,[0,-s*.27,0])
    b.sphere(s*.042,-.023,-.114,.034,.022,.015,0x337c90,10,[0,-s*.27,0])
    b.sphere(s*.1,.053,.01,.006,.027,.035,ivory,8)
    for(let k=0;k<3;k++){
      const a=k*TAU/3
      b.sphere(s*.106,.053+.013*sin(a),.01+.015*cos(a),.003,.009,.01,red,6)
    }
  }
  b.tube([-.021,-.018,-.114],[.021,-.018,-.114],.006,ink,6)
  return b
}
