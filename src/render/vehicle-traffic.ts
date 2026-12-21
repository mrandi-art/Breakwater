import { beachBadge, canvasTop, keylineRim } from './keyline'
import { modelFaces } from './vehicle-faces'
import { torrenTrim } from './torren'
import { hardtopTrim } from './bravura'
import { fastback } from './riptide'
import { Uint8BufferAttribute } from 'three'
import { abs, cos, max, min, mix, PI, sin, smooth, sq, sqrt, TAU } from '../core/math'
import type { CarKind } from '../sim/vehicle'
import { Batch, shade } from './mesh'
import type { Tint, XYZ } from './mesh'
import { accent, bumperLine, mirrorMount, roofSkin, station, surface, vehicleShape } from './vehicle-shape'
import type { Shape } from './vehicle-shape'
import { rimRatio } from './vehicle-wheels'

const paint=0xffffff,iron=0x26272c,black=0x141519,steel=0xb5b4ac
const ruby=0xba1922,opal=0xfff0d8,amber=0xf4a041

// At traffic distance the windows are opaque. Blend the dark interior at
// the foot of each pane into the sky reflection at its upper edge using
// the existing trim and glass tags. The shader interpolates their weights.
class Glazing extends Batch {
  readonly tags:number[]=[]
  pane(a:XYZ,b:XYZ,c:XYZ,d:XYZ,low:Tint=0x384453,high:Tint=0x162532){
    this.quad(a,b,c,d,low,0,0,1,1,high)
    this.tags.push(0,0,2,2)
  }
}

// Numeric order is the surfaceId contract with the instanced traffic shader.
// Each section can use its own construction frame but all share one draw.
function sections(){
  return {trim:new Batch(),body:new Batch(),glass:new Glazing(),metal:new Batch(),lights:new Batch(),tail:new Batch()}
}
type Parts=ReturnType<typeof sections>

function assemble(q:Parts){
  const b=new Batch(),ids:number[]=[]
  const parts=[q.trim,q.body,q.glass,q.metal,q.lights,q.tail]
  for(const [id,src] of parts.entries()){
    const start=b.count
    b.pos.push(...src.pos)
    b.norm.push(...src.norm)
    b.col.push(...src.col)
    b.uv.push(...src.uv)
    for(const i of src.idx)b.idx.push(start+i)
    if(src===q.glass)ids.push(...q.glass.tags)
    else for(let i=0;i<src.count;i++)ids.push(id)
  }
  const g=b.geometry()
  g.setAttribute('surfaceId',new Uint8BufferAttribute(ids,1))
  return g
}

function marks(s:Shape,sky:boolean){
  const {L,A,arch,l,roof,nose}=s
  const zs=[-L,-L+.226,0,L-.226,L]
  if(!sky&&s.kind==='limo')zs.push(.662,2.038)
  if(!sky)zs.push(-L+.054,L-.054,l.front,l.back)
  if(!sky||s.open||s.kind==='truck'||s.kind==='muscle')zs.push(nose,roof.end)
  for(const c of [-A,A]){
    if(sky)zs.push(c)
    else{
      zs.push(c-arch-.016,c+arch+.016)
      for(let i=0;i<=6;i++)zs.push(c-arch*cos(i*PI/6))
    }
  }
  return [...new Set(zs)].sort((a,b)=>a-b)
}

function flank(s:Shape,d:number,z:number,sky:boolean):XYZ[]{
  const {w,top,floor,waist}=station(s,z)
  const dist=abs(abs(z)-s.A),cut=dist<s.arch+.00001
  const bottom=cut?s.radius+sqrt(max(0,sq(s.arch)-sq(dist))):floor
  const shoulder=top-min((top-bottom)*.51,s.big?.156:.121)
  const foot:XYZ=[d*(w-(cut?.007:.047)),bottom,z]
  const edge:XYZ=[d*w,shoulder,z],cap:XYZ=[d*(w-.112),top,z]
  if(sky)return [foot,[d*w,max(shoulder,top-.081),z],cap]
  return [foot,[d*(w-.017-waist*(s.sport?.034:.017)),mix(bottom,shoulder,.527),z],
    edge,[d*(w-.035),top-.021,z],cap]
}

// Only the lower edge needs all the samples around a wheel opening.
// Fan from the shoulder away from the arch, preserving the tread cut
// without running the extra edges over the bonnet, doors and boot.
function skylineWing(b:Batch,s:Shape,d:number,rows:XYZ[][]){
  surface(b,rows.map(r=>r.slice(1)),[0xdadada,paint],d<0)
  const triangle=(a:number,c:number,e:number)=>d>0?b.idx.push(a,c,e):b.idx.push(a,e,c)
  const vertex=(p:XYZ)=>{
    const z=p[2],k=(station(s,z-.061).w-station(s,z+.061).w)/.122
    // The highlight follows height above the road, including over each arch.
    const t=(p[1]-s.low)/(s.H-s.low)
    const slope=mix(-.176,.186,t),scale=1/Math.hypot(1,slope,k)
    return b.vertex(...p,d*scale,slope*scale,k*scale,shade(paint,mix(.344,.932,t)))
  }
  const cuts=[]
  for(const c of [-s.A,s.A])cuts.push(c-s.arch-.018,c-.675*s.arch,c+.675*s.arch,c+s.arch+.018)
  let a=vertex(rows[0][0]),u=vertex(rows[0][1])
  for(let i=1;i<rows.length;i++){
    const start=rows[i-1][0][2],end=rows[i][0][2]
    const v=vertex(rows[i][1])
    const before=abs(abs(end)-s.A)<abs(abs(start)-s.A)
    if(!before)triangle(a,u,v)
    for(const z of cuts){
      if(z<=start||z>=end)continue
      const c=vertex(flank(s,d,z,true)[0])
      triangle(a,before?u:v,c)
      a=c
    }
    const c=vertex(rows[i][0])
    triangle(a,before?u:v,c)
    if(before)triangle(c,u,v)
    a=c;u=v
  }
}

function shell(q:Parts,s:Shape,sky:boolean){
  const {H,A,W,L,low,nose,roof,sport,big,l,kind}=s
  const zs=marks(s,sky)
  const sides=[-1,1].map(d=>zs.map(z=>flank(s,d,z,sky)))
  const half=sky?3:5
  const tones=[0x979797,0xd4d4d4,paint,0xeaeaea,paint]
  for(const [i,rows] of sides.entries()){
    const d=i?1:-1
    if(sky)skylineWing(q.body,s,d,rows)
    else surface(q.body,rows,tones,d<0)
    if(!sky&&!sport){
      const band=rows.map(row=>{
        const [x,y,z]=row[2]
        return [[x+d*.005,y-(big?.035:.02),z],[x+d*.005,y+.009,z]] as XYZ[]
      })
      surface(q.metal,band,[big||kind==='patrol'?iron:steel],d<0)
    }
    if(!sky){
      if(kind==='trail')beachBadge(q.trim,s,d,true)
      // Arch lips and the corner lamps.
      for(const c of [-A,A]){
        const lip:XYZ[][]=[]
        for(let i=0;i<=6;i++){
          const a=i*PI/6
          const z=c-s.arch*cos(a),x=station(s,z).w
          const p=(r:number,extra:number):XYZ=>[d*(x+extra),s.radius+r*sin(a),c-r*cos(a)]
          lip.push(kind==='trail'?[p(s.arch,.071),p(s.arch+.092,.025)]:[p(s.arch,.019),p(s.arch+(big?.062:.029),.013)])
        }
        surface(big?q.trim:q.body,lip,big?[black,iron]:[0xd5d5d5,paint],d<0)
      }
      for(const e of [-1,1]){
        const z=e*(L-.326),x=station(s,z).w
        const part=e<0?q.lights:q.tail
        part.frame(d*x,H-(big?.294:.214),z,d*PI/2)
        part.panel(0,0,.007,.139,.043,e<0?amber:ruby)
        part.frame()
      }
      // Turn a narrow dark door cut down the actual flank.
      for(const z of kind==='limo'?[l.front,l.back,.662,2.038]:[l.front,l.back]){
        const row=rows[zs.indexOf(z)]
        const line=row.map(([x,y]):XYZ[]=>[[x+.004*d,y,z-.008],[x+.004*d,y,z+.008]])
        surface(q.trim,line,[iron],d>0)
      }
      for(const z of [l.back-.17,...(kind==='patrol'||kind==='sedan'||kind==='suv'||kind==='crossover'||kind==='lander'?[.937]:kind==='compact'?[.816]:kind==='limo'?[1.846]:[])]){
        q.metal.frame(d*(station(s,z).w+.008),H-(big?.202:.168),z,d*PI/2)
        q.metal.panel(0,0,0,.197,.039,steel)
        q.metal.frame()
      }
    }
    if(kind==='patrol'){
      q.trim.frame(d*(W-.023),H-.363,-.017,d*PI/2)
      q.trim.panel(0,0,0,1.79,.402,0xeee8da)
      if(!sky){
        const x=d*.342
        q.trim.panel(x,0,.006,.163,.219,0x20344c)
        q.trim.panel(x,.018,.009,.107,.094,0xe5ac52)
      }
      q.trim.frame()
    }
    const {x,y,z,u,h}=mirrorMount(s,d)
    const finish=roofSkin(q,s)
    const part=big?q.trim:s.open?q.metal:finish.skin,color=big?iron:s.open?steel:finish.colour
    if(sky){
      part.frame(x,y,z,d*PI/2).panel(0,0,u-.01,.124,h*2,color)
      part.frame().panel(x,y,z,u*2,h*2,color)
      part.frame(0,0,0,PI).panel(-x,y,-z,u*2,h*2,color)
      part.frame()
    }else{
      part.box(x,y,z,u*2,h*2,.142,color)
      q.metal.panel(x,y,z+.073,u*2-.039,h*2-.041,0x82929a)
    }
    const a:XYZ=[d*(W-.105),H+.017,z],b:XYZ=[x-d*u*.42,y-.01,z]
    const c:XYZ=[b[0],b[1]-.046,z],e:XYZ=[a[0],a[1]-.046,z]
    q.trim.quad(a,b,c,e,iron)
    q.trim.quad(e,c,b,a,iron)
    // Line the openings behind the tread. A deep inset lets the road
    // show between the front wheel and sill when viewed obliquely.
    for(const c of [-A,A]){
      q.trim.frame(d*(W-.062),s.radius,c,d*PI/2)
      q.trim.panel(0,(s.arch+low-s.radius)*.5,0,s.arch*2+.07,s.arch+s.radius-low,black)
      q.trim.frame()
    }
  }
  const top=zs.map((z,i)=>{
    const {top}=station(s,z)
    const a=sides[1][i][half-1],b=sides[0][i][half-1]
    if(sky)return [a,b]
    const rise=z<=nose?(big?.05:sport?.041:.032):sport&&z>L-.23?.046:.016
    const y=top+rise*smooth(.01,.184,L-abs(z))
    return [a,[a[0]*.56,y,z],[b[0]*.56,y,z],b] as XYZ[]
  })
  // Skip the deck under the opaque cabin, keeping the two end rows so
  // there is no seam along the bottom of either windscreen.
  if(kind==='compact')q.body.box(0,H+.019,L-.091,1.337,.082,.157,paint)
  if(kind==='hardtop')hardtopTrim(q.trim,s,sky?2:1)
  if(kind==='muscle'){
    fastback(q.trim,s,top.filter(row=>row[0][2]<=nose),true,sky?2:1)
    fastback(q.trim,s,top.filter(row=>row[0][2]>=roof.end),false,sky?2:1)
  }
  if(sky&&!s.open&&kind!=='truck')surface(q.body,top,[paint])
  else{
    const front=top.filter(row=>row[0][2]<=nose)
    const back=top.filter(row=>row[0][2]>=roof.end)
    surface(q.body,front,[paint])
    if(!s.open)surface(q.trim,[front[front.length-1],back[0]],[black])
    if(kind!=='truck')surface(q.body,back,[paint])
    else{
      const depth=L-.145-roof.end,z=roof.end+depth*.5
      // Recess the load floor below the bed rails, including in overhead views.
      const floor=sky?H-.109:.694
      q.trim.plane(0,floor,z,2*W-.299,depth,iron)
      if(!sky)for(let i=-4;i<=4;i++)q.trim.plane(i*.139,floor+.009,z,.061,depth-.115,0x464547)
      for(const d of [-1,1]){
        q.trim.frame(d*(W-.17),floor,z,-d*PI/2)
        q.trim.panel(0,(H-floor)/2,0,depth,H-floor+.083,iron)
        q.trim.frame(0,floor,z-d*depth*.5,d<0?PI:0)
        q.trim.panel(0,(H-floor)/2,0,2*W-.269,H-floor+.083,iron)
        q.trim.frame()
        q.trim.box(d*(W-.155),H+.037,z,.126,.089,depth+.028,black)
        if(!sky)q.trim.box(d*(W-.268),.801,A,.245,.277,.86,0x373639)
      }
      q.body.plane(0,H+.015,L-.081,2*W-.309,.162,paint)
    }
  }
  // Close the panel under the lamps without using another full box.
  for(const d of [-1,1]){
    const j=d<0?0:zs.length-1
    const row=[...sides[1][j].slice(0,-1),...top[j],...sides[0][j].slice(0,-1).reverse()]
    const centre=q.body.vertex(0,H-.231,d*L,0,0,d,0xebebeb)
    for(const point of row)q.body.vertex(...point,0,0,d,0xf6f6f6)
    for(let i=0;i<row.length;i++){
      const a=centre+1+i,b=centre+1+(i+1)%row.length
      if(d<0)q.body.idx.push(centre,b,a)
      else q.body.idx.push(centre,a,b)
    }
  }
  if(!sky)q.trim.box(0,low+.056,0,W*2-.46,.12,L*2-.26,black)
  for(const d of [-1,1]){
    const width=2*(A-s.arch)-.069
    if(sky){
      q.trim.frame(d*(W+(big?.064:-.011)),low+.036,0,d*PI/2)
      q.trim.panel(0,0,0,width,.085,iron)
      q.trim.frame()
      continue
    }
    q.trim.box(d*(W-(big?.042:.074)),low+.036,0,big?.218:.123,.085,width,iron)
    if(big||s.open||kind==='sedan'){
      q.metal.frame(d*(W+(big?.077:.005)),low+.056,0,d*PI/2)
      q.metal.panel(0,0,0,width-.036,big?.038:.025,steel)
      q.metal.frame()
    }
  }
}

// Broad silhouettes of the headrests and dash against the glass. Keep
// the dark layer on the plane itself so it cannot detach at grazing angles.
function interior(q:Parts,s:Shape,rear:boolean){
  const {l,W,nose,H,roof,open,model,big}=s
  const {end,front,back,half}=roof
  const base=rear?station(s,end).top+.012:H+.039
  const top=open?model.height:roof.y-.017
  const at=(x:number,t:number):XYZ=>[x*mix(W-.087,half,t),mix(base,top,t),
    rear?mix(end,back,t)+.005:mix(nose,front,t)-.005]
  const panel=(x:number,w:number,y:number,h:number,tint:Tint)=>{
    const a=at(x-w,y),b=at(x+w,y),c=at(x+w,y+h),d=at(x-w,y+h)
    if(rear)q.trim.quad(a,b,c,d,tint)
    else q.trim.quad(b,a,d,c,tint)
  }
  const bottom=open?0x64463b:0x273442
  for(const d of [-1,1]){
    const x=d*l.seatX/(W-.087),rise=big?.357:.362
    const seat=(width:number,cap:number,t:number,dy:number,color:Tint)=>{
      const a=at(x-width,t),b=at(x+width,t),c=at(x+cap,t+dy),e=at(x-cap,t+dy)
      if(rear)q.glass.pane(a,b,c,e,color,0x0b1016)
      else q.glass.pane(b,a,e,c,color,0x0b1016)
    }
    seat(.277,.205,.035,rise,bottom)
    seat(.176,.147,rise+.035,.275,open?0x897560:0x343945)
  }
  if(!rear){
    panel(0,.987,.004,.129,0x21262f)
    panel(0,.162,.74,.116,0x192029)
    panel(0,.016,.856,.144,black)
  }
}

function cabin(q:Parts,s:Shape,sky:boolean){
  const {H,W,nose,l,open,roof,kind,model}=s
  const {half:u,front,back,end,peak,y}=roof
  const w=W-.087
  const a=H+.039,b=station(s,end).top+.012,h=open?model.height:y-.017
  // Same four corners as the close sheet, including the low fastback.
  const wind:XYZ[]=[[-w,a,nose],[w,a,nose],[u,h,front],[-u,h,front]]
  q.glass.pane(wind[1],wind[0],wind[3],wind[2])
  if(!sky)interior(q,s,false)
  if(open){
    q.glass.pane(wind[0],wind[1],wind[2],wind[3],0x4e5c65,0x5b6771)
    const z=(nose+end)*.5
    const floor=H-(sky?.034:.165)
    q.trim.plane(0,floor,z,w*2,end-nose+.148,0x402a24)
    for(const d of [-1,1]){
      q.trim.frame(d*(W-.152),(H+floor)*.5,z,-d*PI/2)
      q.trim.panel(0,0,0,end-nose,H-floor+.031,0x674333)
      q.trim.frame()
    }
    q.trim.panel(0,(H+floor)*.5,nose,w*2,H-floor+.038,0x332522)
    q.trim.frame(0,0,0,PI).panel(0,(H+floor)*.5,-end,w*2,H-floor+.038,0x563627)
    q.trim.frame()
    // The upper portions of the seat backs are visible from every angle.
    // Join the front, sides and back, leaving the hidden underside open.
    const cushion=(x:number,y:number,z:number,w:number,h:number,t:number,color:Tint)=>{
      const l=x-w,r=x+w,a=y-h,b=y+h,f=z-t,k=z+t
      const edge=(u:number):XYZ[]=>[[l,u,f],[l,u,k],[r,u,k],[r,u,f],[l,u,f]]
      surface(q.trim,[edge(a),edge(b)],[color])
      q.trim.plane(x,b,z,2*w,2*t,color)
    }
    cushion(0,H+.122,.961,w*.908,.103,.106,0x855133)
    q.trim.plane(0,H+.073,1.229,w*1.881,.307,0x36302e)
    for(const d of [-1,1]){
      const x=d*l.seatX
      cushion(x,H+.084,l.seatZ+.221,.266,.136,.087,0x915337)
      cushion(x,l.seatY+.619,l.seatZ+.249,.157,.097,.076,0xe1b683)
      if(!sky){
        q.trim.panel(x,H+.032,l.seatZ+.309,.317,.168,0xc69d6a)
        q.trim.frame(0,0,0,PI)
        q.trim.panel(-x,H+.071,-l.seatZ-.131,.374,.259,0xe1b683)
        q.trim.frame()
        q.trim.plane(x,H-.064,l.seatZ-.127,.443,.434,0xc99c6e)
        q.metal.plane(d*(W-.109),H+.043,z,.046,end-nose,steel)
      }
    }
    if(!sky){
      q.trim.box(0,H+.043,nose+.137,w*2,.125,.239,0x322522)
      q.trim.panel(-l.seatX,H+.124,nose+.265,.471,.118,iron)
      q.trim.plane(0,H+.033,.034,.246,1.526,0x422c24)
      // Elliptical rim and spoke, visible over the dashboard from behind.
      const y=l.seatY+.405
      const wheel:XYZ[][]=[]
      for(let i=0;i<=10;i++){
        const a=TAU*i/10
        wheel.push([.148,.184].map(r=>[-l.seatX+r*cos(a),y+r*.883*sin(a),-.45+r*.471*sin(a)]))
      }
      surface(q.trim,wheel,[0x311915,0x70371e])
      q.metal.panel(-l.seatX,y,-.448,.316,.051,steel)
    }
    q.metal.box(0,h,front,u*2,.051,.05,steel)
  }else{
    const line=(z:number,k:number):XYZ[]=>{
      const width=u+.029-.017*k
      const edge=peak-roof.crown-.031-.016*k
      return [[-width,edge,z],[0,peak-.021*k,z],[width,edge,z]]
    }
    const start=line(front-.046,1),finish=line(back+.054,1)
    const top=sky&&kind!=='trail'?[start,finish]:[start,line((front+back)/2,0),finish]
    const {skin,colour}=roofSkin(q,s)
    surface(skin,top,[colour],true)
    for(const d of [-1,1]){
      const row=d<0?start:finish
      const z=d<0?front:back
      surface(skin,[[[-u,h-.026,z],[0,h-.026,z],[u,h-.026,z]],row],[colour],d<0)
      const edge=top.map(p=>p[d<0?0:2])
      surface(skin,edge.map(([x,y,z])=>[[x,h-.031,z],[x,y,z]]),[0xb3b3b3,colour],d<0)
    }
    q.glass.pane([-w,b,end],[w,b,end],[u,h,back],[-u,h,back])
    if(!sky){
      interior(q,s,true)
      if(s.big||kind==='hatch'){
        const z=back+(kind==='suv'||kind==='hatch'||kind==='crossover'?.18:.086)
        if(kind==='crossover')q.trim.box(0,model.height-.041,z-.097,2*u,.053,.241,0x182732)
        if(kind==='hatch')q.trim.box(0,model.height-.041,z-.097,2*u,.053,.241,0xffefcd)
        const brake=model.height-(kind==='trail'?.054:.074)
        q.trim.panel(0,brake+.001,z+.032,.498,.064,black)
        q.tail.panel(0,brake,z+.037,.414,.04,ruby)
      }else{
        const z=mix(end,back,.083/(h-b))+.027
        q.tail.panel(0,b+.083,z,.387,.025,ruby)
      }
      q.trim.frame(0,0,0,PI).panel(0,a-.012,-nose+.019,2*w,.049,black)
      q.trim.frame().panel(0,b,end+.019,2*w,.052,black)
    }
  }
  for(const d of [-1,1]){
    // Painted A- and C-pillars, framed side glass and dark centre post.
    const pillar=(batch:Batch,lo:XYZ,hi:XYZ,base:number,cap:number,color:Tint)=>{
      const strip=([x,y,z]:XYZ,span:number):XYZ[]=>[
        [x-d*.081,y,z-span*.45],[x,y,z-span*.51],[x+d*.031,y,z],[x,y,z+span*.52],[x-d*.064,y,z+span*.46]]
      const lower=strip(lo,base),upper=strip(hi,cap)
      const section=(p:XYZ[])=>sky?[p[1],p[2],p[3]]:p
      surface(batch,[section(lower),section(upper)],[color],d>0)
    }
    pillar(open?q.metal:q.body,[d*w,H,nose],[d*u,h+.009,front],open?.068:.132,.078,open?steel:paint)
    if(open)continue
    const side:XYZ[]=[[d*w,H+.004,nose],[d*w,b,end],[d*u,h,back],[d*u,h,front]]
    if(d<0)q.glass.pane(side[0],side[1],side[2],side[3])
    else q.glass.pane(side[1],side[0],side[3],side[2])
    const width=kind==='hardtop'?.391:kind==='muscle'?.419:s.sport?.295:s.big?.177:.225
    pillar(q.body,[d*w,b-.034,end-width*.35],[d*u,h+.008,back-.023],width+.064,width*.61,paint)
    if(kind==='compact'&&!sky)pillar(q.trim,[d*w,H+.029,1.034],[d*u,h,.798],.056,.061,iron)
    if(kind==='lander')pillar(q.body,[d*w,H,1.31],[d*u,h,1.27],.15,.14,paint)
    if(kind!=='truck')pillar(q.trim,[d*(w+.002),H,l.back],[d*u,h,l.back-.046],.089,.102,black)
    if(!sky){
      // A single hint of a seat back keeps the flanks from turning into
      // an uninterrupted blue strip at the first transition.
      const edge=(t:number,z:number):XYZ=>[d*(mix(w,u,t)+.013),mix(H+.004,h,t),z]
      const seat=l.seatZ+.19
      const corners=[edge(.042,seat-.145),edge(.042,seat+.102),edge(.68,seat+.121),edge(.68,seat-.071)]
      const [a,b,c,e]=d>0?corners.reverse():corners
      q.glass.pane(a,b,c,e,0x27333a,0x25303b)
      q.trim.frame(d*(u+.036),h-.021,(front+back)*.5,d*PI/2)
      q.trim.panel(0,0,0,back-front+.074,.044,iron)
      q.trim.frame()
      q.metal.frame(d*(w+.026),H+.021,(nose+end)*.5,d*PI/2)
      q.metal.panel(0,0,0,end-nose-.058,.037,kind==='sedan'?steel:iron)
      q.metal.frame()
    }
    if(kind==='limo'){
      for(const z of [.662,2.038])pillar(q.trim,[d*w,H,z],[d*u,h,z-.018],.121,.129,black)
      if(!sky){
        q.metal.frame(d*(u+.04),h-.003,(l.back+back)*.5,d*PI/2)
        q.metal.panel(0,0,0,back-l.back,.024,steel)
        q.metal.frame()
      }
    }
    if(kind==='suv'){
      pillar(q.body,[d*w,H,1.338],[d*u,h,1.31],.125,.11,paint)
      const rail=d*(u-.09)
      q.trim.box(rail,peak+.051,.612,.074,.077,2.2,iron)
      for(const z of [-.35,1.55]){
        q.trim.frame(rail+d*.027,peak-.016,z,d*PI/2)
        q.trim.panel(0,0,0,.146,.112,black)
        q.trim.frame()
      }
    }
  }
  if(kind==='patrol'){
    q.trim.box(0,peak+.036,-.09,1.24,.111,.287,black)
    for(const d of [-1,1])q.lights.box(.322*d,peak+.122,-.09,.574,.097,.276,d<0?0xee3427:0x316dff)
  }
}

function round(b:Batch,x:number,y:number,z:number,r:number,tint:Tint,n=8){
  const first=b.count
  for(let i=0;i<n;i++){
    const a=i*TAU/n
    b.vertex(x+cos(a)*r,y+sin(a)*r,z,0,0,1,tint)
    if(i>=2)b.idx.push(first,first+i-1,first+i)
  }
}

function wheels(q:Parts,s:Shape,sky:boolean){
  const {W,radius:r,A,kind,open,sport}=s
  const b=q.trim,n=sky?8:12
  const rim=r*rimRatio(kind)
  const steelWheel=kind==='truck'||kind==='patrol'
  for(const d of [-1,1])for(const z of [-A,A]){
    b.frame(d*W,r,z,d*PI/2)
    // The tread is centred on the very same axle as the moving wheels.
    const outer=sky?.017:-.021
    b.tube([0,0,-r*.58],[0,0,outer],r,0x1b1a1d,n,r,false)
    if(!sky)b.tube([0,0,outer],[0,0,.014],r,0x242327,n,.903*r,false)
    round(b,0,0,.018,sky?r:r*.903,0x1f1d20,n)
    if(open){
      round(b,0,0,.02,r*.835,0xd9d3be,n)
      round(b,0,0,.022,r*.713,iron,n)
    }
    if(sky){
      // A shaded centre keeps the wheel from changing into a silver disc.
      const at=b.vertex(0,0,.025,0,0,1,kind==='patrol'?0x81807e:0x22222a)
      const color=kind==='patrol'?0x343637:open?0x9c9583:0x747378
      for(let i=0;i<6;i++){
        const a=i*TAU/6
        b.vertex(rim*cos(a),rim*sin(a),.024,0,0,1,color)
        b.idx.push(at,at+1+i,at+1+(i+1)%6)
      }
    }else{
      round(b,0,0,.024,rim,kind==='patrol'?0x515558:open?steel:0x858586,n)
      round(b,0,0,.026,rim*.9,steelWheel?kind==='patrol'?0x363639:0x6b6965:0x25252b,n)
      const spokes=kind==='crossover'?10:kind==='hatch'||kind==='muscle'||kind==='hardtop'||sport?5:kind==='limo'?14:kind==='suv'||kind==='lander'?6:open?12:8
      if(kind==='trail')keylineRim(b,b,0,0,.028,r,true)
      else if(!steelWheel)for(let i=0;i<spokes;i++){
        const a=i*TAU/spokes
        const tip=kind==='hardtop'?.214:kind==='muscle'?.197:sport?.128:kind==='suv'?.136:.094
        const at=(d:number,t:number):XYZ=>[rim*d*cos(a+t),rim*d*sin(a+t),.028]
        b.quad(at(.226,-.29),at(.914,-tip),at(.914,tip),at(.226,.29),open?steel:0x979495)
      }
      if(steelWheel)for(let i=0;i<8;i++){
        const a=i*TAU/8
        round(b,.667*rim*cos(a),.667*rim*sin(a),.028,rim*.119,0x18181b,4)
      }
      round(b,0,0,.031,r*.151,kind==='trail'?0xffae27:0xaeada4,8)
    }
    b.frame()
  }
}

function bumper(q:Parts,s:Shape,rear:boolean,sky:boolean){
  const {big,open,kind,sport,bumper:y}=s
  const size=big?.119:sport?.075:.109
  const row=(dy:number,t:number)=>bumperLine(s,dy,t,sky?1:3)
  const band=(batch:Batch,lo:number,hi:number,t:number,color:Tint)=>{
    surface(batch,[row(lo,t),row(hi,t)],[color])
  }
  const air=sport?-.142:-.178
  if(sky){
    band(q.body,-size,size,0,paint)
    band(q.trim,air,-size,0,black)
  }else{
    surface(q.body,[row(-size,-.036),row(-.034,-.003),row(size-.016,0),row(size,-.116)],[paint])
    band(q.trim,air,-size+.012,sport?.012:-.012,black)
  }
  if(open||big||kind==='muscle'){
    const dark=kind==='suv'||kind==='trail'
    band(dark?q.trim:q.metal,-.06,.048,.011,dark?iron:steel)
    if(!sky)band(q.trim,-.033,.011,.016,black)
  }else if(kind==='sedan'&&!sky)band(q.metal,.047,.065,.007,steel)
  if(!sky){
    if(sport)q.trim.panel(0,y-.048,.094,1.26,.121,black)
    else if(!rear&&kind!=='compact')q.trim.panel(0,y+(big?.014:open?-.129:-.028),.112,big?.818:open?.84:.915,big?.089:open?.058:.092,black)
    if(big)q.metal.panel(0,y-.103,.098,.997,.082,0x787c7b)
    if(open)for(const d of [-1,1])q.metal.panel(d*.697,y-.003,.127,.067,.189,steel)
  }
  if(rear&&!sky){
    for(const d of [-1,1]){
      if(kind==='lander'||kind==='hardtop'||kind==='crossover'||(big||kind==='hatch'||kind==='compact')&&d<0)continue
      const x=d*(sport?.581:big?.694:.529),h=y-(sport?.084:kind==='muscle'?.109:big?.15:.139)
      if(kind==='compact'){
        q.metal.panel(x,h,.087,.08,.08,steel)
        q.trim.panel(x,h,.088,.068,.068,black)
        continue
      }
      q.metal.panel(x,h,.109,sport?.178:.116,.097,steel)
      q.trim.panel(x,h,.111,sport?.136:.086,.067,black)
    }
  }
}

function rear(q:Parts,s:Shape,sky:boolean){
  const {W,H,tail:y,open,sport,big,kind}=s
  const police=kind==='patrol'
  q.trim.panel(0,y-.067,.037,.493,.248,black)
  q.trim.panel(0,y-.067,.054,.412,.199,0xefe8d2)
  if(!sky){
    for(let i=0;i<6;i++)q.trim.panel(.054*(i-2.5)+(i<3?-.019:.019),y-.06,.057,.031,.083,0x38353c)
    if(open)q.metal.panel(0,station(s,s.L).top-.049,.009,1.503,.018,steel)
  }
  if(!open&&!big){
    const strip=H-(sport?.068:police?.109:.086)
    q.trim.panel(0,strip,.017,W*2-.262,.116,0x28151a)
    if(!sky)q.tail.panel(0,strip+.017,.022,W*2-.366,sport?.026:.015,ruby)
  }
  if(big)q.trim.panel(0,H-.117,.017,1.119,.102,black)
  for(const d of [-1,1]){
    if(open){
      const x=d*.56
      q.trim.panel(x,y,.046,.535,.169,black)
      q.tail.panel(x,y,.061,.326,.123,ruby)
      if(!sky){
        q.trim.panel(x,y,.064,.025,.131,black)
        q.lights.panel(d*.757,y,.062,.056,.116,amber)
        q.metal.panel(d*.363,y,.062,.061,.116,opal)
      }
    }else if(big){
      const x=d*(W-.236)
      q.trim.panel(x,y,.046,.217,.429,iron)
      q.tail.panel(x,y,.06,.171,.373,ruby)
      if(!sky)q.metal.panel(x,y,.068,.134,.067,opal)
    }else{
      const x=d*(W-.378)
      if(sport){
        accent(q.trim,x,y+.058,.031,.532,.136,black,d*.118)
        for(const k of [0,.046])accent(q.tail,x,y+.038+k,.042,.451,.029,ruby,d*.112)
      }else{
        q.trim.panel(x,y+.016,.034,.503,.183,black)
        q.tail.panel(x,y+.021,.057,.451,.129,ruby)
        if(!sky){
          if(police)q.trim.panel(x,y+.021,.061,.043,.131,iron)
          else for(const k of [-1,1])q.trim.panel(x+k*.072,y+.021,.061,.021,.138,0x53121a)
        }
      }
    }
  }
}

function front(q:Parts,s:Shape,sky:boolean){
  const {W,H,big,open,sport,kind}=s
  const y=H-.222,h=big?.352:open?.205:sport?.137:.217
  const width=open?.856:big?1.023:sport?1.097:.945
  const top=y-(sport?.109:.019)
  q.trim.panel(0,top,.037,width,h,sky&&!sport?0x4b4c50:black)
  q.metal.panel(0,sport?y+.014:top,.051,.144,.061,steel)
  if(!sky){
    if(kind==='suv'||kind==='sedan'){
      const bars=kind==='suv'?4:6
      for(let j=-bars;j<=bars;j++)q.metal.panel(j*(width-.098)/(bars*2),top,.042,.028,h-.039,steel)
    }else{
      for(let j=-1;j<=1;j++)q.metal.panel(0,top+h*.291*j,.042,width-.061,kind==='truck'?.042:.016,
        sport||kind==='patrol'?0x515054:steel)
    }
  }
  for(const d of [-1,1]){
    const x=d*(W-.333)
    if(open&&sky){
      for(const k of [-1,1])q.lights.panel(x+k*.101,y,.06,.161,.148,opal)
    }else if(open){
      for(const k of [-1,1]){
        round(q.metal,x+k*.101,y,.048,.101,steel)
        round(q.lights,x+k*.101,y,.06,.078,opal)
      }
      q.lights.panel(x,y-.145,.041,.193,.034,amber)
    }else{
      const tilt=sport?d*.16:d*(kind==='patrol'?.076:.047)
      const high=big?kind==='truck'?.312:.205:sport?.111:.165
      accent(q.trim,x,y,.021,big?.324:.379,high,iron,tilt)
      accent(q.lights,x,y,.057,big?.261:.304,high-.052,opal,tilt)
      if(!sky)accent(q.lights,x+d*(big?.139:.154),y+.005,.061,.027,big?high*.73:high*.53,amber,tilt)
      if(!sky){
        if(kind==='truck')accent(q.trim,x,y,.059,.266,.034,iron)
        else accent(q.trim,x,y,.059,.019,high-.046,iron)
      }
    }
    if(!sky&&!open)q.lights.panel(d*(W-.314),s.bumper+.01,.109,.15,.038,opal)
  }
}

export function trafficGeometry(kind:CarKind,sky:boolean){
  const s=vehicleShape(kind),q=sections()
  shell(q,s,sky)
  cabin(q,s,sky)
  if(kind==='lander')torrenTrim(q,s,sky?2:1)
  if(kind==='trail')canvasTop(q,s,sky?2:1)
  wheels(q,s,sky)
  for(const d of [-1,1]){
    for(const part of Object.values(q))part.frame(0,0,d*s.L,d<0?PI:0)
    bumper(q,s,d>0,sky)
    const fit=modelFaces[kind]
    if(fit)fit(q,s,d>0,sky?2:1)
    else if(d>0)rear(q,s,sky)
    else front(q,s,sky)
  }
  return assemble(q)
}
