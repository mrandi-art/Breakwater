import { PI, sin, cos, TAU } from '../core/math'
import { accent, bezel, optic } from './vehicle-shape'
import type { Sections, Shape } from './vehicle-shape'

type Face=Pick<Sections,'body'|'trim'|'metal'|'lights'|'tail'>
const tyre=0x141616,iron=0x242929,steel=0x888f8c,silver=0xd0d3c9,guard=0x3b4144
const amber=0xff9423,red=0xea243a,ivory=0xfff2ca,white=0xe1f8ff

// Covered, body-coloured carrier on the split tailgate. The lower edge
// clears the plate light and the top leaves the centre stop lamp exposed.
function carrier(q:Face,s:Shape,tier:number){
  const {body,trim,metal}=q
  const y=s.H+.284,r=s.radius,n=tier===2?12:tier?18:32
  if(!tier){
    bezel(trim,0,s.H,.037,.472,.254,.024,iron,.066)
    trim.tube([0,s.H,.026],[0,y,.111],.105,guard,10)
  }
  trim.tube([0,y,.034],[0,y,.209],r,tyre,n,r,false)
  trim.frame(0,y,s.L+.034,PI)
  optic(trim,0,0,0,r,tyre,n)
  trim.frame(0,0,s.L)
  body.tube([0,y,.209],[0,y,.263],r,0x999999,n,r-.027,false)
  optic(body,0,y,.263,r-.026,0xffffff,n)
  if(tier===2){
    optic(trim,0,y,.268,.131,iron,8)
    return
  }
  optic(metal,0,y,.266,r-.041,silver,n,r-.051,.006)
  optic(trim,0,y,.269,.152,iron,n)
  optic(metal,0,y,.27,.135,steel,n,.122)
  accent(metal,0,y+.037,.274,.139,.026,silver)
  accent(metal,0,y-.018,.274,.025,.094,silver)
  accent(metal,.039,y-.026,.275,.046,.016,amber,.47)
  if(!tier)for(let i=0;i<6;i++){
    const a=(i+.5)*TAU/6
    optic(metal,.305*cos(a),y+.305*sin(a),.268,.011,steel,6)
  }
}

export function torren(q:Face,s:Shape,rear:boolean,tier=0){
  const {body,trim,metal,lights,tail}=q
  const {W,H,bumper}=s
  const y=rear?s.tail+.119:H-.222
  if(rear){
    carrier(q,s,tier)
    if(tier)metal.panel(0,s.tail-.067,.052,.412,.197,ivory)
    else{
      // External hinge plates alongside the glass and below the carrier.
      const upper=H+.289
      const z=s.roof.end-s.L-(s.roof.end-s.roof.back)*(upper-H)/(s.roof.y-H)
      for(const [x,h,depth] of [[-.544,H-.186,.052],[-.78,upper,z+.054]]){
        bezel(trim,x,h,depth,.196,.062,.011,iron,.102)
        metal.tube([x-.069,h-.046,depth],[x-.069,h+.046,depth],.019,steel,8)
      }
      bezel(trim,.523,H-.043,.049,.211,.062,.014,iron,.076)
      bezel(metal,.523,H-.041,.067,.151,.027,.007,silver,.025)
    }
  }else{
    if(!tier){
      bezel(metal,0,y-.035,.043,1.031,.407,.049,steel,.073)
      bezel(trim,0,y-.036,.046,.984,.358,.028,tyre)
      for(let i=-5;i<=5;i++){
        accent(trim,i*.083,y-.035,.05,.029,.322,guard)
        accent(metal,i*.083+.011,y-.035,.052,.006,.322,steel)
      }
      for(const d of [-1,1])accent(metal,0,y-.037+d*.077,.054,.943,.022,silver)
      optic(metal,0,y-.038,.069,.123,silver,24)
      optic(trim,0,y-.038,.073,.109,iron,24)
      accent(metal,0,y-.006,.076,.147,.021,silver)
      accent(metal,0,y-.062,.076,.024,.091,silver)
      accent(metal,.036,y-.067,.078,.047,.014,amber,.47)
      // Protect the lower intake without intersecting the round projectors.
      for(const d of [-1,1]){
        trim.tube([d*.503,bumper-.043,.097],[d*.503,bumper+.19,.159],.029,iron,10)
        metal.tube([d*.503,bumper+.19,.159],[d*.441,bumper+.223,.156],.028,steel,10)
      }
      metal.tube([-.441,bumper+.223,.156],[.441,bumper+.223,.156],.028,steel,10)
    }else{
      trim.panel(0,y-.032,.044,1.021,.354,tyre)
      for(const d of [-1,1])accent(metal,0,y-.037+d*.077,.054,.943,.028,steel)
      optic(metal,0,y-.038,.062,.087,silver,8)
    }
  }
  for(const d of [-1,1]){
    if(rear){
      const x=d*(W-.236)
      if(!tier){
        bezel(trim,x,y-.038,.033,.233,.297,.023,iron,.125)
        bezel(tail,x,y-.038,.042,.199,.254,.018,0x681021)
      }
      accent(tail,x,y,.063,.176,.116,red)
      if(tier!==2){
        accent(lights,x,y-.093,.065,.173,.046,ivory)
        accent(lights,x,y+.081,.065,.175,.033,amber)
        accent(tail,x,bumper,.109,.135,.037,red)
      }
      if(!tier)for(const dx of [-.061,-.021,.021,.061])accent(tail,x+dx,y,.066,.018,.104,0xff4e3b)
    }else{
      const x=d*(W-.298)
      if(!tier){
        bezel(body,x,y-.028,.034,.359,.409,.037,0xffffff,.106)
        optic(trim,x,y,.057,.158,tyre,32,0,.021)
        optic(metal,x,y,.061,.141,silver,32,.127,.009)
        accent(lights,x,y-.167,.047,.176,.03,amber)
      }
      const n=tier===2?8:tier?12:24
      optic(lights,x,y,.066,.12,white,n)
      if(tier===2)continue
      optic(lights,x,y,.068,.092,0x50798a,n)
      optic(lights,x,y,.071,.059,ivory,n)
      if(!tier){
        optic(lights,x,y,.073,.043,0xbae0e9,n)
        accent(lights,x,y,.075,.154,.018,white)
      }
    }
    if(!tier){
      bezel(trim,d*.501,bumper-.011,.139,.14,.16,.021,tyre,.08)
      metal.ring(d*.501,bumper-.039,.17,.039,.011,amber,[0,0,0],10)
    }
  }
}

// Flat markers on both outer wings and a drip rail above the side
// windows. All three meshes use the same hard points.
export function torrenTrim(q:Face,s:Shape,tier=0){
  for(const d of [-1,1]){
    const x=d*(s.W-.182),y=s.H+.022,z=-s.L+.37
    q.trim.box(x,y,z,.136,.052,.204,iron)
    q.lights.box(x,y+.04,z,.112,.047,.165,amber)
    const {front,back,half}=s.roof
    q.trim.box(d*(half+.006),s.model.height-.058,(front+back)*.5,.046,.038,back-front+.104,iron)
    if(tier===2)continue
    q.metal.box(d*(s.W+.065),s.low+.037,0,.101,.039,1.824,steel)
    for(const h of [-.21,.162]){
      const dz=.693+h
      q.trim.frame(d*(s.W+.064),s.low+.012,dz,d*PI/2)
      q.metal.frame(d*(s.W+.064),s.low+.012,dz,d*PI/2)
      optic(q.metal,0,0,.063,.061,steel,tier?8:14)
      optic(q.trim,0,0,.065,.048,tyre,tier?8:14)
      q.trim.frame();q.metal.frame()
      if(!tier)q.metal.tube([d*(s.W-.141),s.low+.012,dz],[d*(s.W+.126),s.low+.012,dz],.061,steel,14,.061,false)
    }
  }
}
