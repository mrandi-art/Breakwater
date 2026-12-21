import { lumera } from './lumera'
import { bravura } from './bravura'
import { torren } from './torren'
import { senda } from './senda'
import type { CarKind } from '../sim/vehicle'
import { keyline } from './keyline'
import { riptide } from './riptide'
import { mimo } from './mimo'
import { aureline } from './aureline'
import { cos, PI, sin, TAU } from '../core/math'
import type { Batch, Tint } from './mesh'
import { accent, bezel, bumperLine, roofSkin, station, surface } from './vehicle-shape'
import type { Shape, Sections } from './vehicle-shape'

// Each of these builders shares its lens positions and trim across all
// three distances. Other models use the saloon, pickup or open body fittings.
export const modelFaces:Partial<Record<CarKind,typeof mimo>>={
  compact:senda,
  lander:torren,
  hardtop:bravura,
  crossover:lumera,
  limo:aureline,hatch:mimo,muscle:riptide,trail:keyline,
}

const white=0xffffff,black=0x101116,steel=0xaeb0b1,silver=0xe9e4d7,iron=0x292a2f
const amber=0xff972a,ruby=0xbe111c,wine=0x490b16,opal=0xf3efe1

// Open backs for fittings pressed against another surface.
function disc(b:Batch,x:number,y:number,z:number,r:number,color:Tint,n=16,centre:Tint=color){
  const first=b.vertex(x,y,z,0,0,1,centre)
  for(let j=0;j<n;j++){
    const a=TAU*j/n
    b.vertex(x+cos(a)*r,y+sin(a)*r,z,0,0,1,color)
    b.idx.push(first,first+1+j,first+1+(j+1)%n)
  }
}

// Both ends are drawn looking straight at the car. On the nose local +Z
// points towards the road ahead, on the boot it points towards the viewer.
function bumper(q:Sections,s:Shape,rear:boolean){
  const {W,bumper:y,big,sport,open,kind}=s
  const bright=open||kind==='truck'||kind==='muscle'
  const stack=(b:Batch,heights:number[][],tint:Tint)=>{
    const start=b.count
    const rows=heights.map(([h,r])=>bumperLine(s,h,r,5))
    surface(b,rows,[tint])
    for(let i=start;i<b.count;i++){
      const k=Math.floor((i-start)/rows[0].length)
      const factor=heights[k][2]??1
      for(let j=0;j<3;j++)b.col[i*3+j]*=factor
    }
  }
  const height=big?.119:sport?.075:.109
  stack(q.body,[[-height,-.061,.52],[-height+.031,-.016,.73],[-.034,-.003,.94],
    [height-.036,0],[height-.012,-.014],[height,-.116,.79]],white)
  const lower=sport?[[-.142,-.036],[-.128,.018],[-.082,.021],[-.069,-.024]]
    :[[-.178,-.051],[-.154,-.019],[-.11,-.006],[-.101,-.058]]
  stack(q.trim,lower,black)
  if(bright||big){
    stack(bright?q.chrome:q.trim,[[-.061,-.021],[-.049,.005],[.039,.011],[.053,-.008]],bright?silver:iron)
    stack(q.trim,[[-.033,.012],[.011,.014],[.021,.004]],black)
  }else if(kind==='sedan'||kind==='limo')stack(q.chrome,[[.047,.004],[.065,.004]],steel)
  if(big&&kind!=='crossover'){
    bezel(q.metal,0,y-.104,.089,.997,.11,.044,0x787c7b,.077)
    for(const i of [-2,-1,0,1,2])accent(q.trim,i*.168,y-.104,.091,.094,.038,iron)
  }
  if(!rear&&!sport&&kind!=='compact'){
    bezel(q.trim,0,y+(big?.014:open?-.129:-.028),.104,big?.818:open?.84:.915,big?.089:open?.058:.092,.026,black,.063)
    for(const dy of [-.014,.014])accent(q.metal,0,y+(big?.014:open?-.129:-.028)+dy,.105,.747,.006,0x656568)
  }
  if(kind==='sedan'||kind==='patrol'){
    for(const d of [-1,1]){
      const x=d*(W-.266)
      if(rear){
        bezel(q.trim,x,y-.026,.087,.233,.048,.019,iron)
        accent(q.tail,x,y-.026,.089,.196,.023,0x81121b)
      }else if(kind==='sedan'){
        bezel(q.metal,x,y,.087,.23,.078,.022,steel,.023)
        bezel(q.lights,x,y,.092,.179,.052,.012,opal)
      }
    }
  }
  if(sport){
    bezel(q.trim,0,y-.048,.094,1.284,.127,.055,black,.053)
    if(rear)for(const i of [-2,-1,0,1,2])q.trim.box(i*.161,y-.118,.058,.019,.091,.146,iron)
  }
  for(const d of [-1,1]){
    if(open){
      bezel(q.chrome,d*.697,y-.003,.127,.067,.189,.022,silver,.069)
      accent(q.trim,d*.697,y-.003,.129,.042,.134,black)
    }
    if(!rear){
      if(big||sport||kind==='patrol'){
        bezel(q.trim,d*(W-.322),y+.006,.106,.21,.072,.032,black,.046)
        accent(q.lights,d*(W-.322),y+.009,.108,.142,.034,opal)
      }
      continue
    }
    if(kind==='lander'||kind==='hardtop'||kind==='crossover'||(big||kind==='hatch'||kind==='compact')&&d===-1)continue
    const x=d*(sport?.581:big?.694:.529)
    const h=y-(sport?.084:kind==='muscle'?.109:big?.15:.139)
    if(sport||kind==='sedan'||kind==='limo'){
      bezel(q.chrome,x,h,.112,.194,.079,.031,steel,.093)
      bezel(q.trim,x,h,.115,.162,.054,.021,black,.016)
    }else if(kind==='compact'){
      // A single small outlet tucked just below the valance.
      q.metal.tube([x,h+.012,-.224],[x,h,.087],.032,steel,12,.04,false)
      disc(q.trim,x,h,.088,.034,0x222124,12,0x050609)
    }else{
      q.metal.tube([x,h,-.224],[x,h,.12],.057,steel,14,.062,false)
      q.chrome.tube([x,h,.119],[x,h,.134],.062,silver,14,.056,false)
      disc(q.trim,x,h,.135,.055,0x222124,14,0x050609)
    }
  }
}

// Sun above a split horizon, cast in a little chrome lozenge.
function marque(q:Sections,y:number,z:number){
  bezel(q.chrome,0,y,z,.131,.059,.026,silver,.015)
  bezel(q.trim,0,y,z+.002,.103,.044,.019,0x1c2d39,.004)
  for(const d of [-1,1]){
    accent(q.chrome,d*.085,y+.005,z,.075,.01,silver,d*.089)
    accent(q.metal,d*.072,y-.009,z,.048,.006,steel,d*.089)
  }
  disc(q.metal,0,y,z+.006,.015,0xffbc53,10)
  accent(q.chrome,0,y-.003,z+.008,.077,.006,silver)
}

function plate(q:Sections,s:Shape){
  // Registration owns the lettering and is deformed independently. Its
  // background is 52 mm out from the rear panel and the badges only 13 mm.
  const y=s.tail-.067
  bezel(q.trim,0,y,.036,.511,.261,.03,iron,.049)
  bezel(q.metal,0,y,.046,.452,.223,.014,steel,.023)
  accent(q.trim,0,y+.112,.048,.435,.024,black)
  for(const d of [-1,1])accent(q.lights,d*.124,y+.113,.05,.069,.01,opal)
}

function classicTail(q:Sections,s:Shape){
  const y=s.tail
  const height=station(s,s.L).top
  accent(q.trim,0,height-.037,.005,1.478,.011,0x481719)
  accent(q.chrome,0,height-.052,.007,1.514,.012,silver)
  marque(q,y+.074,.04)
  for(const d of [-1,1]){
    const x=d*.56
    bezel(q.chrome,x,y,.039,.545,.182,.062,silver,.067,d*.032)
    bezel(q.trim,x,y,.045,.517,.157,.051,black,.013,d*.032)
    for(let j=0;j<2;j++){
      const at=d*(.494+j*.166),cy=y+(j-.5)*.007
      bezel(q.tail,at,cy,.059,.151,.132,.037,ruby,.021)
      accent(q.tail,at,cy+.009,.061,.124,.071,0xe93825)
      for(const k of [-1,1])accent(q.trim,at,cy+k*.031,.062,.125,.005,wine)
      accent(q.metal,at,cy+.054,.061,.097,.005,0xff9474)
    }
    bezel(q.metal,d*.363,y-.005,.058,.072,.121,.026,opal)
    bezel(q.lights,d*.757,y+.006,.054,.062,.11,.024,amber)
    for(const j of [-1,0,1])accent(q.trim,d*.363,y-.005+j*.026,.061,.056,.004,0x908374)
  }
}

function lampStack(q:Sections,s:Shape){
  const {W,H,kind,tail:y}=s
  const pickup=kind==='truck'
  for(const d of [-1,1]){
    const x=d*(W-.236)
    bezel(q.trim,x,y,.035,.216,.423,.047,iron,.056)
    bezel(q.tail,x,y,.05,.179,.384,.036,wine,.021)
    if(pickup){
      for(const k of [-1,1]){
        bezel(q.tail,x,y+k*.114,.062,.149,.119,.024,ruby)
        for(const j of [-1,0,1])accent(q.tail,x,y+.114*k+j*.028,.065,.126,.014,0xe62c1f)
      }
      bezel(q.metal,x,y,.061,.15,.067,.015,opal)
    }else{
      for(const k of [-1,1])bezel(q.tail,x,y+.126*k,.06,.143,.084,.023,0xe02b17)
      accent(q.tail,x+d*.056,y,.063,.031,.256,0xef201a)
      accent(q.metal,x-d*.023,y+.03,.061,.09,.056,opal)
      accent(q.lights,x-d*.023,y-.038,.061,.09,.043,amber)
    }
    accent(q.trim,d*.615,y-.047,.006,.012,.48,iron)
  }
  bezel(q.trim,0,H-.117,.009,1.121,.096,.032,pickup?iron:0x171b21,.02)
  accent(q.metal,0,H-.087,.023,1.065,.011,steel)
  marque(q,H-.121,.039)
  if(pickup){
    bezel(q.trim,0,H-.238,.041,.184,.055,.014,black,.041)
    accent(q.metal,0,H-.229,.043,.127,.018,steel)
  }else{
    accent(q.chrome,0,H-.55,.011,1.176,.018,steel)
  }
}

function saloonTail(q:Sections,s:Shape){
  const {sport,kind,H,tail:y,W}=s
  const police=kind==='patrol'
  const strip=H-(sport?.068:police?.109:.086)
  const w=W-.134
  bezel(q.trim,0,strip,.013,2*w,sport?.119:.109,.049,police?black:sport?0x221a25:0x4c1921,.021)
  accent(q.tail,0,strip+.017,.022,2*w-.104,sport?.026:.015,0xbb1119)
  for(const d of [-1,1]){
    const x=d*(W-.378)
    if(sport){
      bezel(q.trim,x,y+.058,.031,.533,.137,.05,black,.045,d*.118)
      for(const h of [0,.046]){
        accent(q.tail,x,y+.038+h,.042,.431,.022,0xe62a21,d*.112)
      }
      for(let i=0;i<3;i++)accent(q.tail,d*(.669+i*.044),y+.072,.044,.018,.079,0xe84a2e,d*.13)
      accent(q.metal,d*.38,y+.016,.045,.087,.015,opal,d*.112)
    }else{
      bezel(q.trim,x,y+.016,.029,.495,.179,.039,police?iron:steel,.052,d*.041)
      bezel(q.tail,x,y+.016,.044,.466,.151,.029,wine,.022,d*.041)
      if(police){
        for(const i of [-1,1]){
          bezel(q.tail,x+.103*i,y+.026,.053,.176,.11,.024,ruby)
          accent(q.tail,x+.103*i,y+.034,.055,.148,.029,0xf53127)
        }
      }else{
        for(let j=0;j<3;j++){
          const at=x+d*(j-1)*.142
          bezel(q.tail,at,y+.026,.054,.124,.114,.028,ruby,.014,d*.08)
          accent(q.metal,at,y+.004,.056,.103,.014,opal,d*.08)
        }
      }
      accent(q.tail,x,y-.042,.055,.397,.011,0xfe4839,d*.04)
    }
  }
  marque(q,strip+.001,.041)
  if(!sport)accent(q.chrome,0,strip+.054,.019,w*1.88,.015,silver)
}

function front(q:Sections,s:Shape){
  const {W,H,big,sport,open,kind}=s
  const y=H-.222,pickup=kind==='truck',police=kind==='patrol',regent=kind==='sedan'
  if(sport){
    // Low, divided air intake with a painted centre nose.
    bezel(q.trim,0,y-.109,.039,1.104,.136,.064,black,.05)
    for(const j of [-1,0,1])accent(q.trim,0,y-.103+j*.027,.042,.983,.009,0x4b4b50)
    marque(q,y+.014,.026)
  }else{
    const width=open?.854:big?1.026:regent?.93:.974
    const h=big?.354:open?.205:.214
    bezel(q.chrome,0,y-.019,.034,width,h,.047,police?0x3e434b:silver,.057)
    bezel(q.trim,0,y-.019,.039,width-.042,h-.035,.031,black,.018)
    if(regent||kind==='suv'){
      const n=big?4:12
      for(let i=-n;i<=n;i++){
        const x=i*(width-.118)/(2*n)
        accent(q.metal,x,y-.02,.044,big?.027:.014,h-.064,steel)
      }
      if(big)accent(q.metal,0,y-.019,.048,width-.074,.049,silver)
    }else{
      const bars=pickup?3:5
      for(let i=0;i<bars;i++){
        const at=y-.019+(i/(bars-1)-.5)*(h-(pickup?.114:.091))
        accent(q.metal,0,at,.046,width-.078,pickup?.037:.012,police?0x57585b:steel)
      }
    }
    marque(q,y-.019,.069)
  }
  for(const side of [-1,1]){
    const x=side*(W-.333)
    if(open){
      bezel(q.trim,x,y,.02,.424,.215,.078,iron,.039)
      // Paired recessed lamps with a reflector, warm centre and cool glint.
      for(const k of [-1,1]){
        const dx=x+k*.101
        q.chrome.tube([dx,y,-.027],[dx,y,.048],.101,silver,20,.096,false)
        disc(q.chrome,dx,y,.048,.096,silver,20)
        disc(q.trim,dx,y,.05,.087,iron,20)
        q.lights.tube([dx,y,.05],[dx,y,.062],.079,0xd8c9a5,20,.073,false)
        disc(q.lights,dx,y,.062,.073,0xe2c9a2,20,0xfffbe9)
        disc(q.lights,dx,y,.064,.053,0xfff6db,16)
        accent(q.lights,dx,y+.039,.066,.096,.013,white)
        for(const j of [-1,0,1])accent(q.metal,dx+j*.029,y-.034,.066,.005,.045,0xb9b293)
      }
      accent(q.lights,x,y-.145,.026,.193,.034,amber)
    }else if(big){
      const h=pickup?.292:.215
      bezel(q.trim,x,y-.007,.034,.317,h,.041,iron,.054)
      if(pickup){
        for(const k of [-1,1]){
          bezel(q.chrome,x,y+k*.064,.046,.272,.111,.018,steel)
          bezel(q.lights,x,y+k*.064,.057,.227,.084,.023,k>0?opal:0xcbc1a6)
        }
      }else{
        bezel(q.lights,x,y,.053,.267,.149,.039,opal,.027)
        accent(q.metal,x+side*.067,y,.056,.018,.146,steel)
        accent(q.lights,x-side*.029,y+.013,.056,.152,.06,white)
      }
      accent(q.lights,x+side*.139,y-.011,.058,.029,h*.73,amber)
    }else{
      const tilt=side*(sport?.16:police?.076:.047),h=sport?.111:.161
      const at=sport?y-.014:y
      bezel(q.trim,x,at,.025,.372,h,.038,iron,.041,tilt)
      bezel(q.metal,x,at,.033,.35,h-.022,.025,steel,.019,tilt)
      for(const k of [-1,1]){
        const cx=x+.071*k
        bezel(q.lights,cx,at+tilt*k*.071,.047,.128,h-.049,.024,k===1?0xe6e3d6:opal,.016,tilt)
        accent(q.lights,cx,at+tilt*k*.071,.049,.102,.021,white,tilt)
      }
      accent(q.lights,x+side*.154,at+side*tilt*.154,.046,.023,h*.53,amber)
    }
  }
}

function highLamp(q:Sections,s:Shape){
  const {H,model,roof,kind}=s
  const rear=station(s,roof.end).top+.012
  const onGlass=(y:number)=>roof.end-(roof.end-roof.back)*(y-rear)/(roof.y-.011-rear)
  if(s.big||kind==='hatch'){
    const hatch=kind==='suv'||kind==='hatch'||kind==='crossover'
    const y=model.height-(kind==='trail'?.042:.062),z=roof.back+(hatch?.18:.086)
    if(hatch){
      // Short overhang, with a recessed lamp and rear screen wiper below.
      const u=roof.half
      const {skin,colour}=roofSkin(q,s)
      skin.loft([[y-.036,u-.036,.129,0,z-.108],[y+.009,u+.01,.14,0,z-.104],
        [y+.047,u-.029,.118,0,z-.117]],colour,16,.226)
      const a=rear+.054,b=rear+.11
      q.trim.tube([0,a,onGlass(a)],[0,a,onGlass(a)+.044],.029,iron,8)
      q.trim.tube([0,a,onGlass(a)+.039],[-.312,b,onGlass(b)+.032],.013,iron,6,.009,false)
      q.trim.box(-.328,b,onGlass(b)+.019,.472,.023,.026,black)
    }
    q.trim.box(0,y-.011,z-.064,.498,.064,.185,black)
    bezel(q.tail,0,y-.012,z+.035,.414,.04,.015,ruby)
    if(!hatch)for(const d of [-1,1])accent(q.lights,d*.18,y-.012,z+.037,.042,.028,opal)
  }else{
    const y=rear+.083,z=onGlass(y+.018)-.006
    q.cabin.loft([[H-.014,.235,.071,0,z-.079],[y-.03,.253,.085,0,z-.081],
      [y+.024,.217,.048,0,z-.047]],iron,8,.15)
    accent(q.tail,0,y,z+.004,.387,.022,ruby)
  }
}

function lightBar(q:Sections,top:number){
  for(const d of [-1,1])q.trim.box(.48*d,top+.018,-.09,.084,.104,.202,iron)
  q.trim.loft([[top+.045,.591,.127,0,-.09],[top+.08,.643,.152,0,-.09],
    [top+.113,.634,.144,0,-.09]],black,16,.174)
  for(const d of [-1,1]){
    const x=.328*d,colour=d<0?0xee3427:0x316dff
    q.lights.loft([[top+.081,.285,.14,x,-.09],[top+.158,.294,.147,x,-.09],
      [top+.175,.262,.129,x,-.09]],colour,12,.21)
    for(const e of [-1,1]){
      q.lights.frame(0,top+.119,-.09,e===1?0:PI)
      for(let i=-2;i<=2;i++)accent(q.lights,e*x+i*.096,0,.15,.079,.024,d<0?0xff8372:0x7cbcff)
      q.lights.frame()
    }
  }
  q.metal.box(0,top+.128,-.09,.067,.079,.281,steel)
}

export function fittings(q:Sections,s:Shape){
  const {kind,L,H}=s
  for(const b of Object.values(q))b.frame(0,0,-L,PI)
  bumper(q,s,false)
  const fit=modelFaces[kind]
  if(fit)fit(q,s,false)
  else front(q,s)
  for(const b of Object.values(q))b.frame(0,0,L)
  bumper(q,s,true)
  plate(q,s)
  if(fit)fit(q,s,true)
  else if(s.open)classicTail(q,s)
  else if(s.big)lampStack(q,s)
  else saloonTail(q,s)
  for(const b of Object.values(q))b.frame()
  for(const d of [-1,1]){
    // Flush return reflectors are visible in the side view.
    for(const e of [-1,1]){
      const z=e*(L-.326)
      const x=station(s,z).w
      const part=e===-1?q.lights:q.tail
      part.frame(d*x,H-(s.big?.294:.214),z,d*PI/2)
      bezel(part,0,0,.004,.139,.042,.013,e<0?amber:ruby,.048)
      part.frame()
    }
  }
  if(!s.open)highLamp(q,s)
  if(kind==='patrol')lightBar(q,s.model.height)
}
