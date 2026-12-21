import { mix, PI } from '../core/math'
import type { Batch, XYZ } from './mesh'
import { accent, bezel, optic, station, surface } from './vehicle-shape'
import type { Sections, Shape } from './vehicle-shape'

type Face=Pick<Sections,'body'|'trim'|'metal'|'lights'|'tail'>
const black=0x101116,slate=0x323339,chrome=0xebe5d2,gold=0xffbf65
const ruby=0xe52a20,claret=0x770d13,opal=0xffefd5

export function riptide(q:Face,s:Shape,rear:boolean,tier=0){
  const {trim,metal,lights,tail}=q
  const {W,H}=s
  if(rear){
    const y=s.tail+.021
    if(tier){
      trim.panel(0,y,.029,1.74,.231,black)
      metal.panel(0,s.tail-.067,.052,.412,.188,chrome)
    }else{
      // Keep the lower flanks clear for the model lettering and crest.
      bezel(metal,0,y,.019,1.765,.249,.054,chrome,.052)
      bezel(trim,0,y,.035,1.744,.222,.042,black,.023)
      for(const d of [-1,1])accent(metal,d*.584,y+.085,.04,.553,.008,slate)
    }
    for(const d of [-1,1]){
      const x=d*(W-.378)
      if(tier===2){
        tail.panel(x,y,.059,.491,.124,ruby)
        continue
      }
      // Three separate red bars on either side of the plate, set into
      // progressively shorter polished cups following the rear shoulder.
      for(const i of [-1,0,1]){
        const u=x+d*i*.168,h=.141-i*.018
        if(tier)tail.panel(u,y,.059,.139,h,ruby)
        else{
          bezel(metal,u,y,.044,.159,h+.019,.021,chrome,.017)
          bezel(tail,u,y,.056,.149,h,.016,claret,.014)
          accent(tail,u,y,.058,.116,h-.021,ruby)
          accent(tail,u,y+.019,.061,.109,.012,0xff7952)
          accent(tail,u,y-.024,.061,.109,.007,0x9b2420)
        }
      }
      accent(metal,d*.334,y-.023,.048,.065,.066,opal)
    }
    return
  }

  const y=H-.222
  if(tier)trim.panel(0,y,.036,1.775,.244,black)
  else{
    bezel(metal,0,y,.031,1.813,.267,.038,chrome,.077)
    bezel(trim,0,y,.039,1.786,.239,.027,black,.017)
    for(let i=-4;i<=4;i++)accent(metal,0,y+i*.025,.06,.902,.006,i%2?slate:0x6b6864)
    for(const d of [-1,1]){
      trim.box(d*.452,y,.074,.022,.205,.068,slate)
      metal.box(d*.454,y,.11,.017,.19,.009,chrome)
      bezel(trim,d*.569,s.bumper,.101,.199,.079,.017,black,.041)
      accent(lights,d*.569,s.bumper,.104,.156,.044,0xff9a30)
    }
    // Three swept enamel fins over the centre rib.
    bezel(trim,0,y,.079,.159,.111,.026,black,.029)
    for(let i=-1;i<=1;i++)accent(metal,0,y+i*.025,.083,.095,.014,i?gold:chrome,.29)
  }
  for(const d of [-1,1]){
    const x=d*(W-.333)
    if(tier===2){
      lights.panel(x,y,.061,.326,.119,opal)
      continue
    }
    for(const j of [-1,1]){
      const u=x+j*.094
      if(!tier){
        // A proud chrome rim, a deep graphite return and a fluted lens
        // at the back of the recess. The lamp stays visible off axis.
        optic(metal,u,y,.111,.094,chrome,24,.083,.004)
        optic(trim,u,y,.107,.083,slate,24,.076,.052)
        optic(lights,u,y,.058,.076,0xbfad86,24)
        optic(lights,u,y,.061,.068,opal,24)
        for(let i=-2;i<=2;i++)accent(lights,u+i*.02,y,.063,.005,.11-i*i*.009,0xe3d2aa)
        optic(lights,u,y,.067,.032,0xfffff2,12)
      }else{
        optic(metal,u,y,.09,.093,chrome,10,.076,.034)
        optic(lights,u,y,.061,.077,opal,10)
      }
    }
  }
}

// Interpolate the deck itself, including its rolled ends. All three meshes
// have different vertex rows. Keep the two stripes at the same body offsets.
export function fastback(b:Batch,s:Shape,deck:XYZ[][],front:boolean,tier=0){
  for(const sign of [-1,1]){
    const band=(inner:number,outer:number,tint:number)=>{
      const rows=deck.map(row=>{
        const point=(u:number):XYZ=>{
          const x=u*sign
          const j=row.findIndex(p=>p[0]<=x)
          const a=row[j-1],c=row[j],t=(x-a[0])/(c[0]-a[0])
          return [x,mix(a[1],c[1],t)+.004,mix(a[2],c[2],t)]
        }
        return sign>0?[point(outer),point(inner)]:[point(inner),point(outer)]
      })
      surface(b,rows,[tint])
    }
    band(.039,.357,black)
    if(!tier)band(.368,.381,gold)
  }
  if(!front||tier===2)return
  for(const d of [-1,1]){
    const x=d*.199
    // The forward lip is open. Taper both ducts back into the bonnet.
    const rows=[[-1.912,.155,.984],[-1.503,.142,.951],[-1.058,.119,.892]].map(([z,w,y]):XYZ[]=>[
      [x+w,.87,z],[x+w*.78,y,z],[x-w*.78,y,z],[x-w,.87,z]
    ])
    surface(b,rows,[black,slate,slate,black])
    b.frame(x,.932,-1.912,PI)
    b.panel(0,0,.002,.25,.095,black)
    if(!tier){
      for(const y of [-.017,.008])accent(b,0,y,.004,.205,.006,slate)
      accent(b,0,.049,.006,.238,.009,chrome)
    }
    b.frame()
  }
  const {end,back,half,y}=s.roof
  const base=station(s,end).top+.012
  // Side rails follow the actual rear screen. Each louvre overlaps both
  // rails and pitches slightly downward towards the boot.
  const point=(side:number,f:number,dy:number):XYZ=>[
    side*(mix(s.W-.087,half,f)-.085),mix(base,y-.017,f)+dy,mix(end,back,f)
  ]
  for(const d of [-1,1]){
    b.tube(point(d,0,.018),point(d,1,.018),.026,slate,tier?4:8)
  }
  for(let j=1;j<=5;j++){
    const f=j/6
    const edge=(t:number,dy:number)=>[point(1,t,dy),point(-1,t,dy)]
    surface(b,[edge(f+.057,.014),edge(f+.052,.033),
      edge(f-.06,.051),edge(f-.063,.038)],[black,slate])
  }
}
