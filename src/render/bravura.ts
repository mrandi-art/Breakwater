import { PI } from '../core/math'
import { accent, bezel, optic, station, surface } from './vehicle-shape'
import type { Sections, Shape } from './vehicle-shape'
import type { Batch, XYZ } from './mesh'

type Face=Pick<Sections,'body'|'trim'|'metal'|'lights'|'tail'>
const rubber=0x111117,shadow=0x22232b,slate=0x474e58,tin=0x999fa6,pearl=0xfff5d6
const garnet=0x670d1e,scarlet=0xfb1b2f,signal=0xffb73e

// A wide double-wall intake feeds the plenum. The side walls disappear
// into the hood before the base of the windscreen. Both lips read at range.
export function hardtopTrim(b:Batch,s:Shape,tier=0){
  const z=-1.871
  const rows=[ [z,.416,.099],[-1.563,.391,.085],[-1.237,.335,.043],[s.nose-.038,.319,.016] ]
    .map(([at,w,h]):XYZ[]=>{
      const y=station(s,at).top
      return [[w,y+.011,at],[w*.862,y+h,at],[0,y+h+.009,at],[-w*.862,y+h,at],[-w,y+.011,at]]
    })
  surface(b,rows,[rubber,shadow,shadow,shadow,rubber])
  b.frame(0,station(s,z).top+.062,z,PI)
  b.panel(0,0,0,.724,.071,rubber)
  if(!tier){
    for(const y of [-.012,.011])accent(b,0,y,.002,.661,.006,slate)
    accent(b,0,0,.005,.021,.067,shadow)
  }
  b.frame()
  // Raised ducktail on the short rear deck, separate from the C-pillars.
  const length=s.L
  const spoiler=[[-.254,.021,.821],[-.136,.084,.864],[-.015,.103,.903],[.006,-.019,.857]]
    .map(([dz,h,w]):XYZ[]=>[[w,s.H+h-.018,length+dz],[0,s.H+h,length+dz],[-w,s.H+h-.018,length+dz]])
  surface(b,spoiler,[shadow,rubber,shadow])
  for(const i of [0,2]){
    const [a,u,v,w]=spoiler.map(row=>row[i])
    if(!i)b.quad(a,u,v,w,rubber)
    else b.quad(w,v,u,a,rubber)
  }
}

// Paired squared lamps and a pair of diagonal enamel bars. Keep the
// centre of the boot free for the sunk plate and its working lamp.
export function bravura(q:Face,s:Shape,rear:boolean,tier=0){
  const {trim,metal,lights,tail}=q
  const {W,H,bumper}=s
  const y=rear?s.tail+.021:H-.222
  if(!tier){
    if(rear){
      bezel(trim,0,y+.086,.024,1.743,.088,.022,shadow,.085)
      for(const d of [-1,1])accent(metal,d*.026,y+.084,.033,.021,.066,d>0?scarlet:tin,-.32)
      bezel(trim,0,bumper-.091,.094,1.49,.134,.056,rubber,.089)
      for(let i=-2;i<=2;i++)trim.box(i*.127,bumper-.096,.101,.024,.116,.064,shadow)
    }else{
      bezel(trim,0,y,.034,1.841,.258,.054,rubber,.12)
      for(let i=-2;i<=2;i++)accent(trim,0,y+i*.039,.036,.801,.014,slate)
      bezel(trim,0,y,.038,.217,.132,.018,shadow)
      for(const d of [-1,1])accent(metal,d*.031,y,.041,.024,.097,d>0?scarlet:tin,-.42)
      bezel(trim,0,y-.196,.089,1.283,.123,.026,rubber,.115)
      for(const d of [-1,1])accent(metal,0,y-.196+d*.017,.093,1.16,.007,slate)
      bezel(trim,0,bumper-.112,.113,1.731,.066,.025,shadow,.063)
    }
  }else if(rear)metal.panel(0,s.tail-.067,.052,.409,.187,pearl)
  else trim.panel(0,y,.034,1.79,.221,rubber)
  for(const d of [-1,1]){
    if(rear){
      const x=d*(W-.378)
      if(!tier){
        bezel(trim,x,y,.039,.638,.227,.064,rubber,.116)
        bezel(tail,x,y,.047,.583,.168,.047,garnet)
      }
      accent(tail,x,y,.06,.534,.119,scarlet)
      if(tier!==2){
        // A narrow inner band joins the pair of illuminated lobes.
        for(const sign of [-1,1]){
          accent(trim,x+sign*.13,y,.062,.217,.072,garnet)
          accent(tail,x+sign*.13,y+.045,.065,.226,.014,0xff8259)
        }
        accent(lights,x-d*.176,y-.086,.061,.133,.018,pearl)
        accent(tail,d*.729,bumper-.025,.1,.157,.022,scarlet)
      }
      if(!tier){
        bezel(metal,d*.566,bumper-.088,.115,.292,.106,.029,tin,.105)
        bezel(trim,d*.566,bumper-.088,.118,.254,.079,.019,rubber)
        accent(metal,d*.566,bumper-.088,.119,.014,.077,slate)
      }
    }else{
      const x=d*(W-.333)
      if(!tier){
        bezel(trim,x,y,.041,.498,.204,.042,shadow)
        bezel(trim,d*.757,y-.198,.056,.192,.119,.021,rubber,.104)
        accent(lights,d*.757,y-.202,.061,.123,.034,signal)
      }
      if(tier===2)accent(lights,x,y,.061,.396,.104,pearl)
      else{
        for(const offset of [-.133,.083]){
          const a=x+d*offset
          if(!tier){
            bezel(lights,a,y,.054,.194,.135,.034,pearl)
            bezel(trim,a,y,.056,.157,.102,.023,rubber)
            optic(lights,a,y,.059,.046,0x55728d,12)
            optic(lights,a,y,.062,.035,pearl,12)
          }else accent(lights,a,y,.06,.198,.117,pearl)
        }
        accent(lights,x+d*.216,y,.058,.022,.113,signal)
      }
    }
  }
}
