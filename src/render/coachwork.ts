import { beachBadge, canvasTop } from './keyline'
import { torrenTrim } from './torren'
import { hardtopTrim } from './bravura'
import { fastback } from './riptide'
import { abs, cos, max, min, mix, PI, sin, smooth, sqrt, sq } from '../core/math'
import { type Batch, shade } from './mesh'
import type { XYZ } from './mesh'
import { accent, bezel, roofSkin, station, surface } from './vehicle-shape'
import type { Door, Sections, Shape } from './vehicle-shape'

const paint=0xffffff,iron=0x222429,silver=0xe5e2d8,black=0x111218
const flankTones=[.32,.56,.77,.87,.68,1,.93,.99,1].map(k=>shade(paint,k))

// Leave a short return for the rolled edge of each end panel.
const rolledEnd=(s:Shape,z:number)=>abs(z)===s.L?z-Math.sign(z)*.014:z

function stations(s:Shape){
  const {L,A,l,arch,roof,nose}=s
  const marks=[-L,-L+.027,-L+.105,-L+.24,-L+.41,nose,l.front,-.58,-.18,.13,l.back,
    l.back+.161,roof.end,L-.41,L-.24,L-.105,L-.027,L]
  if(s.kind==='limo')marks.push(-1.841,-1.43,-1.16,.524,.662,.968,1.399,1.823,2.038)
  if(s.kind==='truck')marks.push(L-.145)
  if(s.kind==='crossover'||s.kind==='lander')marks.push(1.083)
  if(s.kind==='compact')marks.push(.971)
  if(s.kind==='suv')marks.push(1.21,1.78)
  if(s.sport)marks.push(L-.145,L-.075)
  for(const centre of [-A,A]){
    marks.push(centre-arch-.016,centre+arch+.016)
    for(let i=0;i<=16;i++)marks.push(centre-cos(PI*i/16)*arch)
  }
  return [...new Set(marks)].sort((a,b)=>a-b)
}

// The lower flanks follow the wheel cut. Keep the belt crease continuous
// above each opening, even where there are only a few cm of painted metal.
function wing(s:Shape,z:number,d:number):XYZ[]{
  const {top,w,floor,waist,flare}=station(s,z)
  const distance=abs(abs(z)-s.A)
  const cut=distance<=s.arch+.00001
  const bottom=cut?s.radius+sqrt(max(0,sq(s.arch)-sq(distance))):floor
  const span=top-bottom
  const shoulder=top-min(span*.51,(s.big?.133:.096)+min(.028,span*.044))
  const tuck=(s.sport?.036:.017)*waist
  const arch=cut?.017:0
  const turn=min(1,span/.24)
  const kick=smooth(s.arch,s.arch+.14,distance)
  const rows=[
    [w-(cut?.005:.034+.037*kick),bottom],
    [w-(cut?.002:.019+.017*kick),bottom+min(span*.13,.061)],
    [w-(.016+tuck)*turn+arch*.33,mix(bottom,shoulder,.38)],
    [w-(.012+tuck)*turn+arch*.24,mix(bottom,shoulder,.78)],
    [w-.011*turn,shoulder-min(.022,span*.043)],
    [w,shoulder],
    [w-.009,top-min(span*.24,.064)],
    [w-.043,top-min(span*.067,.014)+flare*.004],
    [w-.112,top],
  ]
  return rows.map(([x,y])=>[d*x,y,rolledEnd(s,z)])
}

function wheelWell(q:Sections,s:Shape,d:number,c:number){
  const {arch,radius,W,big}=s
  const lip=big?q.trim:q.body
  const rows:XYZ[][]=[]
  const shadeRows:XYZ[][]=[]
  const exposed=s.kind==='trail'||s.kind==='lander'
  const arc=exposed?.092:big?.061:.025
  for(let i=-1;i<=17;i++){
    const a=PI*min(16,max(0,i))/16
    const z=c-arch*cos(a)
    const {w,floor}=station(s,z)
    const edge=i<0||i>16
    const y=edge?floor:radius+sin(a)*arch
    const x=w-(edge?.042:0)
    const point=(width:number,k:number):XYZ=>[d*width,y+k*sin(a),z-k*cos(a)]
    rows.push([point(x+.001,0),point(x+(exposed?.078:big?.03:.013),arc*.29),
      point(x+(exposed?.072:big?.024:.009),arc*.74),point(x-.014,arc)])
    if(exposed&&!edge&&i%3===2){
      q.metal.tube(point(x+.065,arc*.54),point(x+.084,arc*.54),.01,0xa49271,6)
    }
    shadeRows.push([point(W-.284,0),point(x+.001,0)])
  }
  surface(lip,rows,big?[black,0x393a3b,0x343337,iron]:[0x8a8a8a,paint,paint,0xa8a8a8],d<0)
  surface(q.trim,shadeRows,[black,iron],d<0)
  // Darken the space behind the tyre without filling the wheel opening.
  q.trim.frame(d*(W-.283),0,c,d*PI/2)
  const centre=q.trim.vertex(0,radius,0,0,0,1,black)
  for(let i=0;i<=18;i++){
    const angle=-.293+i*(PI+.586)/18
    q.trim.vertex((arch+.013)*cos(angle),radius+(arch+.013)*sin(angle),0,0,0,1,black)
    if(i)q.trim.idx.push(centre,centre+i,centre+i+1)
  }
  q.trim.frame()
}

// Variable crown with pressed-in character lines. The seam follows the
// actual bonnet instead of a straight line suspended above the paint.
function deck(q:Sections,s:Shape,marks:number[],front:boolean){
  const {L,sport,big,kind}=s
  const values=front?[1,.929,.887,.862,.691,.528,.463,.311,0]:[1,.911,.826,.698,.472,0]
  const samples=[...values,...values.slice(0,-1).reverse().map(v=>-v)]
  const rows=marks.map(z=>{
    const {top,w}=station(s,z)
    const extent=w-.112
    const roll=smooth(0,.32,L-abs(z))
    const bulge=front?(big?.042:sport?.031:.019):.012
    const seam=front?.862:.911
    const spoiler=sport&&!front?.05*smooth(L-.28,L-.075,z):0
    return samples.map((t):XYZ=>{
      const u=abs(t)
      const crown=.014*(1-t*t)+bulge*(1-smooth(.47,.7,u))
      const crease=.014*(1-smooth(0,.085,abs(u-seam)))
      const trailing=spoiler*(1-smooth(.73,1,u))
      return [t*extent,top+(crown-crease)*roll+trailing,rolledEnd(s,z)]
    })
  })
  surface(q.body,rows,[paint])
  if(!front&&kind==='compact'){
    // A body-coloured return over the short deck.
    const at=L-.091
    q.body.loft([[s.H-.018,.658,.079,0,at],[s.H+.049,.694,.079,0,at],
      [s.H+.066,.63,.037,0,at+.016]],paint,14,.16)
  }
  if(front&&kind==='hardtop')hardtopTrim(q.trim,s)
  if(kind==='muscle')fastback(q.trim,s,rows,front)
  if(front&&kind==='trail'){
    for(const d of [-1,1]){
      const x=d*(s.W-.211),z=-L+.337
      const y=station(s,z).top+.017
      q.trim.box(x,y,z,.07,.036,.144,iron)
      q.metal.box(x,y+.021,z,.031,.014,.093,silver)
    }
  }
  for(const i of [front?3:1,rows[0].length-(front?4:2)]){
    const line:XYZ[][]=[]
    for(const row of rows){
      const [x,y,z]=row[i]
      if(L-abs(z)<.041)continue
      line.push([[x+.004,y+.002,z],[x-.004,y+.002,z]])
    }
    if(line.length>1)surface(q.trim,line,[0x282123])
  }
  if(front&&(sport||kind==='patrol')){
    // Set the louvres into the slanted panel between two bonnet ribs.
    // Follow its longitudinal samples as the bonnet rises over the axle.
    const point=(z:number,i:number,f:number,offset:number):XYZ=>{
      const j=rows.findIndex(row=>row[0][2]>=z)
      const a=rows[j-1],b=rows[j]
      const t=(z-a[0][2])/(b[0][2]-a[0][2])
      const at=(k:number)=>mix(mix(a[i][k],a[i+1][k],f),mix(b[i][k],b[i+1][k],f),t)
      return [at(0),at(1)+offset,z]
    }
    for(const i of [4,samples.length-6]){
      for(let j=0;j<5;j++){
        const z=(sport?-1.46:-1.59)+.051*j
        const f=.02+j*.025
        const strip=(at:number,h:number)=>[point(at,i,f,h),point(at,i,1-f,h)]
        surface(q.trim,[strip(z-.017,.002),strip(z+.01,.006),strip(z+.018,.002)],[iron,black])
      }
    }
  }
  return front?rows[0]:rows[rows.length-1]
}

function cap(b:Batch,s:Shape,d:number,top:XYZ[]){
  const row=wing(s,d*s.L,1)
  const outer=[...row.slice(0,-1),...top,...wing(s,d*s.L,-1).reverse().slice(1)]
  const edge=outer.map(([x,y]):XYZ=>[x*.978,y-.017*smooth(s.H-.27,s.H-.09,y),d*s.L])
  surface(b,[outer,edge],[paint],d<0)
  const first=b.vertex(0,s.H-.221,d*s.L,0,0,d,0xf5f5f5)
  for(const [x,y,z] of edge){
    b.vertex(x,y,z,0,0,d,shade(paint,.52+.48*smooth(s.low,s.H,y)))
  }
  for(let i=0;i<edge.length;i++){
    const a=first+1+i,c=first+1+(i+1)%edge.length
    if(d===1)b.idx.push(first,a,c)
    else b.idx.push(first,c,a)
  }
}

function doorLine(q:Sections,s:Shape,d:number,z:number){
  const rim=wing(s,z,d)
  for(let i=1;i<rim.length;i++){
    const [x,y,a]=rim[i-1],[u,v,b]=rim[i]
    q.trim.quad([x+d*.004,y,a-d*.005],[u+d*.004,v,b-d*.005],
      [u+d*.004,v,b+d*.005],[x+d*.004,y,a+d*.005],0x241f21)
  }
}

function mouldings(q:Sections,s:Shape,side:number,zs:number[],rows:XYZ[][],door?:Door){
  const {l,H,W,A,low,arch,big,kind,sport}=s
  const panel=door?.side===side?door.q:q
  const opening=(i:number)=>zs[i]>=l.front&&zs[i+1]<=l.back
  surface(q.body,rows,flankTones,side<0,i=>opening(i)?panel.body:q.body)
  const length=2*(A-arch)-.055
  // Return the moving skin to the inner card on all four edges. The
  // aperture and its sill remain part of the car when the door swings.
  const inner=side*(W-.146)
  const leaf=rows.slice(zs.indexOf(l.front),zs.indexOf(l.back)+1)
  for(const end of [-1,1]){
    const rim=leaf[end<0?0:leaf.length-1]
    const edge=rim.map(([,y,z]):XYZ=>[inner,y,z-end*.019])
    surface(panel.body,[rim,edge],[0xa6a6a6],side!==end)
  }
  surface(panel.trim,leaf.map(row=>{
    const [x,y,z]=row[0]
    return [[x,y,z],[inner,y+.034,z],[inner,l.sill+.006,z]]
  }),[iron,black,black],side>0)
  surface(panel.body,leaf.map(row=>{
    const [x,y,z]=row[row.length-1]
    return [[x,y,z],[inner,H+.014,z]]
  }),[paint,0x999999],side<0)
  // Recessed sill at the fixed floor.
  q.trim.box(side*(W-.161),l.sill-.062,(l.back+l.front)*.5,.112,.125,l.back-l.front+.149,black)
  q.trim.box(side*(W-(big?.04:sport?.077:.06)),low+.033,0,big?.23:.103,.085,length,iron)
  if(big||s.open||kind==='sedan')q.metal.box(side*(W+(big?.067:-.009)),low+.051,0,.025,big?.034:.017,length-.046,silver)
  for(const z of [l.front,l.back])doorLine(q,s,side,z)
  const detail=rows.map(row=>{
    const [x,y,z]=row[5]
    const w=big?.032:s.open?.019:.011
    return [[x+side*.003,y-w,z],[x+side*.004,y,z],[x,y+.009,z]] as XYZ[]
  })
  if(!sport){
    const colour=kind==='patrol'||big?[black,iron,iron]:[0x49433f,silver,0x989998]
    surface(q.metal,detail,colour,side<0,i=>opening(i)?panel.metal:q.metal)
  }
  const handle=(part:Sections,z:number)=>{
    const x=station(s,z).w
    const y=H-(big?.202:.168)
    part.trim.frame(side*x,y,z,side*PI/2)
    part.chrome.frame(side*x,y,z,side*PI/2)
    bezel(part.trim,0,0,.004,.211,.064,.027,iron,.026)
    bezel(part.chrome,0,.009,.024,.184,.032,.012,sport?0x707375:silver,.022)
    part.trim.frame();part.chrome.frame()
  }
  handle(panel,l.back-.17)
  if(kind==='sedan'||kind==='patrol'||kind==='suv'||kind==='crossover'||kind==='lander'||kind==='compact'){
    handle(q,kind==='compact'?.816:.937)
    const end=kind==='compact'?.971:1.083
    if(kind==='crossover'||kind==='lander'||kind==='compact')doorLine(q,s,side,end)
    else{
      const start=s.radius+sqrt(max(0,sq(arch)-sq(A-end)))
      const width=station(s,end).w
      q.trim.tube([side*width,H-.052,end],[side*width,start+.037,end],.005,black,4,.005,false)
    }
  }
  if(kind==='limo'){
    for(const z of [.662,2.038])doorLine(q,s,side,z)
    handle(q,1.846)
  }
  if(kind==='lander'){
    // The forward hinges must move with the door. The aft pair stay
    // attached to the fixed skin when either front seat is accessed.
    for(const [part,z] of [[panel,l.front+.052],[q,l.back+.067]] as const){
      const x=station(s,z).w
      for(const y of [low+.278,H-.249]){
        part.trim.box(side*x,y,z,.062,.048,.15,iron)
        part.metal.tube([side*(x+.023),y-.04,z-.039],[side*(x+.023),y+.04,z-.039],.018,0x797e78,8)
      }
    }
  }
  if(kind==='hardtop'){
    // Narrow vertical air outlets on the opening leaf behind each wheel.
    const z=l.front+.131
    panel.trim.frame(side*(station(s,z).w-.007),H-.24,z,side*PI/2)
    bezel(panel.trim,0,0,.018,.136,.187,.025,iron,.034)
    for(const i of [-1,0,1])accent(panel.trim,0,i*.047,.021,.108,.015,0x565762,side*.071)
    panel.trim.frame()
  }
  if(kind==='muscle'){
    // Stamped vents between the long door and the rear wheel opening.
    for(const z of [.886,.949,1.012]){
      const x=station(s,z).w
      const p=(t:number,offset:number):XYZ=>[side*(x+offset),.581+t*.146,z-.04+t*.04]
      q.trim.tube(p(0,-.01),p(1,.003),.017,black,6,.021)
      q.chrome.tube(p(.03,.008),p(.999,.023),.004,silver,5,.005,false)
    }
  }
  if(kind==='limo'||kind==='muscle'){
    q.chrome.box(side*(W-.003),low+.059,0,.023,.025,length-.04,silver)
    const line=rows.map(row=>{
      const [x,y,z]=row[6]
      return [[x+side*.004,y,z],[x+side*.005,y+.007,z]] as XYZ[]
    })
    surface(q.metal,line,[0xdfb36c],side<0,i=>opening(i)?panel.metal:q.metal)
  }
  if(kind==='patrol')patrolLivery(q,s,side,rows,zs,door)
  if(kind==='trail'){
    beachBadge(panel.trim,s,side)
    // Two external hinges and a short step. The fixed tube sits below
    // the moving door and the top of the footplate clears the sill.
    const x=side*(W+.056)
    q.trim.tube([x,low+.025,-.627],[x,low+.025,.627],.043,iron,8)
    for(const dz of [-.54,.54])q.metal.tube([x,low+.025,dz],[x-side*.174,low+.025,dz],.031,0x787970,8)
    for(const height of [low+.233,H-.23]){
      panel.trim.box(side*(station(s,l.front).w+.013),height,l.front+.06,.048,.049,.14,iron)
      panel.metal.tube([side*W,height-.041,l.front+.027],[side*W,height+.041,l.front+.027],.021,0x88837b,8)
    }
  }
  if(kind==='truck')doorLine(q,s,side,.7)
}

// Bed liner descends between the two rear wheel houses. Turn the top of
// the wings inwards into a lip and leave the load floor below the cab glass.
function pickupBed(q:Sections,s:Shape,zs:number[]){
  const {W,H,L,A,roof}=s
  const front=roof.end,back=L-.145,z=(front+back)/2,len=back-front
  const bottom=.694
  for(const d of [-1,1]){
    const rail=zs.filter(z=>z>=front&&z<=back).map(z=>{
      const {w,top}=station(s,z)
      return [[d*(w-.112),top,z],[d*(W-.174),H+.062,z],[d*(W-.203),H+.058,z],
        [d*(W-.203),bottom,z]] as XYZ[]
    })
    surface(q.body,rail,[paint,paint,0xa2a2a2,0x656565],d<0)
    q.trim.box(d*(W-.177),H+.069,z,.107,.034,len+.06,iron)
    q.trim.box(d*(W-.268),.801,A,.245,.277,.86,0x373639)
  }
  q.trim.box(0,bottom-.027,z,2*W-.351,.081,len+.091,0x242529)
  for(let i=-5;i<=5;i++)q.trim.box(i*.119,bottom+.018,z,.065,.011,len-.071,0x454547)
  for(const end of [front,back]){
    q.body.box(0,(H+bottom)*.5,end,2*W-.347,H-bottom+.113,.078,paint)
    q.trim.box(0,H+.067,end,2*W-.253,.022,.102,iron)
  }
  q.trim.box(0,.508,A,2*W-.52,.369,1.373,black)
}

export function coachwork(q:Sections,s:Shape,door?:Door){
  const {L,A,W,low,roof,nose,kind}=s
  if(kind==='lander')torrenTrim(q,s)
  const zs=stations(s)
  for(const d of [-1,1]){
    for(const centre of [-A,A])wheelWell(q,s,d,centre)
    mouldings(q,s,d,zs,zs.map(z=>wing(s,z,d)),door)
  }
  const front=deck(q,s,zs.filter(z=>z<=nose),true)
  const pickup=kind==='truck'
  if(pickup)pickupBed(q,s,zs)
  const back=deck(q,s,zs.filter(z=>z>=(pickup?L-.145:roof.end)),false)
  cap(q.body,s,-1,front)
  cap(q.body,s,1,back)
  q.trim.box(0,low+.044,0,2*W-.531,.106,2*L-.255,black)
  for(const d of [-1,1]){
    const end=d===1?roof.end:nose
    const {top,w}=station(s,end)
    q.cabin.box(0,top-.121,end,2*w-.218,.246,.067,0x222026)
  }
}

/** Compound camber and rolled edges replace a flat roof slab. The inner
 * headlining has its own curve so the roof stays thin above the seats. */
export function roofPanel(q:Sections,s:Shape){
  const {roof,sport}=s
  if(s.kind==='trail')canvasTop(q,s)
  const {half:u,front,back,peak,crown}=roof
  const lining=sport?.016:.026
  const fractions=[-1,-.968,-.882,-.64,0,.64,.882,.968,1]
  const sections=[-.049,0,.073,.5*(back-front),back-front-.073,back-front,back-front+.052]
  const top=sections.map((depth,j)=>fractions.map((t):XYZ=>{
    const k=abs(t),v=abs(j-3)/3
    const edge=smooth(.874,1,k)*.032
    const y=peak-crown*t*t-edge-.026*v*v
    return [t*(u+.035-.025*v*v),y,front+depth]
  }))
  const {skin,colour}=roofSkin(q,s)
  surface(skin,top,[colour],true)
  surface(q.cabin,top.map(row=>row.map(([x,y,z]):XYZ=>[x,y-lining,z])),[0x312e2e])
  for(const d of [-1,1]){
    const edge=top.map(row=>row[d===1?row.length-1:0])
    surface(skin,edge.map(([x,y,z])=>[[x,y-.029,z],[x,y,z]]),[0x999999,colour],d<0)
    const end=top[d===1?top.length-1:0]
    surface(skin,[end.map(([x,y,z]):XYZ=>[x,y-.029,z]),end],[colour],d<0)
    // The upper seal follows the arch so its corners cannot pierce the roof.
    const header=top[d===1?5:1]
    const seal=(side:number)=>header.map(([x,y,z]):XYZ[]=>[
      [x*.969,roof.y-.037,z+side*.018],[x*.969,y-.009,z+side*.018]])
    surface(q.trim,seal(-1),[iron],false)
    surface(q.trim,seal(1),[iron],true)
    q.trim.box(0,roof.y-.033,header[0][2],u*1.983,.014,.039,black)
  }
}

// Painted folded pillars share the edge of the glass. In particular the
// fastback rear pillar fans out onto the wing and tucks under the roof.
export function roofPosts(q:Sections,s:Shape,d:number){
  const {roof,W,H,nose}=s
  for(const e of [-1,1]){
    const rear=e>0
    const bottom=rear?roof.end:nose
    const top=rear?roof.back:roof.front
    const depth=rear?(s.kind==='hardtop'?.391:s.kind==='muscle'?.419:s.sport?.295:s.big?.165:.233):.082
    const width=rear?(s.kind==='hardtop'?.136:s.kind==='muscle'?.12:s.sport?.124:.1):.063
    const y0=(rear?station(s,bottom).top:H)-.033
    const points=(x:number,y:number,z:number,span:number):XYZ[]=>{
      const outline=[[.006,-span],[.033,-span*.49],[.025,.008],[-.004,.033],
        [-width,.023],[-width,-.018],[-.026,-.036],[-.012,-span]]
      return [...outline,outline[0]].map(([a,b])=>[d*(x+a),y,z+e*b])
    }
    const high=roof.y+.008
    const rows=[points(W-.087,y0,bottom,depth),
      points(roof.half,high,top,depth*(rear?.42:.82))]
    surface(q.body,rows,[paint],d===e)
    // Fold the short exposed upper edge back under the roof.
    const rim=rows[1]
    const k=q.body.vertex(d*roof.half,high,top-e*.01,0,1,0,paint)
    for(const p of rim)q.body.vertex(...p,0,1,0,paint)
    for(let i=1;i<rim.length;i++){
      if(d===e)q.body.idx.push(k,k+i+1,k+i)
      else q.body.idx.push(k,k+i,k+i+1)
    }
  }
}

function patrolLivery(q:Sections,s:Shape,d:number,rows:XYZ[][],zs:number[],door?:Door){
  const {l,H,A,arch}=s
  const panel=door?.side===d?door.q:q
  for(const [a,b,part] of [[l.front,l.back,panel],[l.back,A-arch-.016,q]] as const){
    const band:XYZ[][]=[]
    for(let i=0;i<zs.length;i++){
      if(zs[i]<a||zs[i]>b)continue
      const row=rows[i]
      const z=zs[i]+(zs[i]===a?.01:zs[i]===b?-.01:0)
      const at=(j:number,f:number):XYZ=>[mix(row[j][0],row[j+1][0],f)+d*.006,mix(row[j][1],row[j+1][1],f),z]
      band.push([at(1,.4),at(2,0),at(3,0),at(3,.87)])
    }
    surface(part.trim,band,[0x888784,0xe6e2d7,0xf5f0dd,0xddd9d2],d<0)
    surface(part.metal,band.map(([p])=>[[p[0],p[1]-.018,p[2]],p]),[0xddac52],d<0)
  }
  const middle=(l.front+l.back)*.5
  const pos=station(s,middle).w-.018
  panel.trim.frame(d*pos,H-.348,middle,d*PI/2)
  const shield=panel.trim
  for(const [k,col,z] of [[1,0x11223c,.003],[.86,0xe6b95f,.005],[.71,0x192c41,.008]] as const){
    shield.quad([-.085*k,-.056*k,z],[.085*k,-.056*k,z],[.119*k,.119*k,z],[-.119*k,.119*k,z],col)
    shield.quad([-.014*k,-.122*k,z],[.014*k,-.122*k,z],[.085*k,-.056*k,z],[-.085*k,-.056*k,z],col)
  }
  for(const i of [-1,1]){
    accent(shield,.044*i,.006,.012,.084,.02,0xffce6a,i*.28)
    accent(shield,.049*i,.057,.012,.036,.01,0xffce6a)
  }
  accent(shield,0,-.009,.013,.021,.098,0xffce6a)
  shield.frame()
}
