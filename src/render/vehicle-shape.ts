import { Vector3 } from 'three'
import { abs, clamp, cos, max, min, PI, sin, smooth, sq, TAU } from '../core/math'
import { accessLayout } from '../sim/access'
import { models } from '../sim/vehicle'
import type { CarKind } from '../sim/vehicle'
import { type Batch, shade } from './mesh'
import type { Tint, UV, XYZ } from './mesh'

export interface Sections {
  body:Batch; trim:Batch; glass:Batch; metal:Batch; chrome:Batch; cabin:Batch; wind:Batch; lights:Batch; tail:Batch
}
export interface Door {side:number;q:Sections}

export function panelKind(kind:CarKind){
  if(kind==='trail')return 'gauges'
  return kind==='coupe'||kind==='compact'||kind==='lander'||kind==='crossover'||kind==='hatch'||kind==='suv'||kind==='patrol'
    ?'map':'radio'
}

export function bodyHeight(kind:CarKind) {
  if(kind==='compact')return .869
  if(kind==='lander')return 1.188
  if(kind==='hardtop')return .914
  if(kind==='crossover')return 1.041
  return kind==='trail'?1.131:kind==='muscle'?.857:kind==='hatch'?.873:kind==='limo'?.958:kind==='coupe'?.773:kind==='cabrio'?.866:kind==='suv'?1.095:kind==='truck'?1.078:.907
}

// Distances above the seat base. Shared by the mounted column and the
// full-detail wrist solver so changing an eye line cannot detach the hands.
export function columnPosition(kind:CarKind,l=accessLayout(kind)){
  return kind==='cabrio'?{x:-.41,y:l.seatY+.405,z:-.45}:{x:-l.seatX,y:l.seatY+.393,z:l.seatZ-.418}
}
export function clusterPosition(kind:CarKind){
  const l=accessLayout(kind)
  return {x:-l.seatX,y:l.seatY+(kind==='cabrio'?.494:.482),z:min(l.front+.191,l.seatZ-.704)+.037}
}

// The glass meets the roof between front and back. The front edge at the base
// is dictated by the door hinge. Keep the same outlines on the traffic meshes.
const profiles={
  // roof front, rear, rear glass foot, tumblehome, bonnet drop, rear rise, waist inset
  cabrio:[-.64,1.128,1.128,.09,.073,.048,.014],
  coupe:[-.438,.692,1.545,.172,.136,.082,.037],
  sedan:[-.507,.864,1.473,.139,.093,.031,.021],
  suv:[-.698,1.916,2.152,.084,.098,.008,.019],
  truck:[-.752,.481,.659,.063,.072,.003,.012],
  limo:[-1.682,2.329,2.928,.104,.052,.027,.018],
  hatch:[-.424,1.37,1.596,.095,.089,.024,.027],
  muscle:[-.142,.93,2.106,.157,.033,.053,.047],
  trail:[-.537,1.636,1.803,.05,.022,.006,.012],
  crossover:[-.51,1.351,2.224,.142,.124,.019,.034],
  hardtop:[-.236,1.077,1.792,.119,.035,.034,.021],
  lander:[-.705,2.084,2.222,.046,.026,.002,.015],
  compact:[-.435,.87,1.611,.131,.121,.036,.024],
  patrol:[-.569,1.01,1.551,.117,.081,.047,.03],
}
// Wheel gap, sill and bumper heights in metres. Keep those hard points
// together when changing ride height, including for the distant meshes.
type Clearance=[gap:number,sill:number,bumper:number]
const clearances:Partial<Record<CarKind,Clearance>>={
  coupe:[.038,.161,.291],hatch:[.049,.178,.318],muscle:[.074,.171,.318],
  trail:[.085,.358,.491],crossover:[.068,.266,.395],hardtop:[.069,.176,.314],
  lander:[.094,.386,.537],compact:[.053,.19,.315],
}
const utility:Clearance=[.068,.326,.427],standard:Clearance=[.049,.203,.346]
export const tallBody=(kind:CarKind)=>kind==='suv'||kind==='truck'||kind==='trail'||kind==='crossover'||kind==='lander'

export function vehicleShape(kind:CarKind){
  const model=models[kind],l=accessLayout(kind)
  const {radius}=model
  const [front,back,end,rake,drop,rise,inset]=profiles[kind]
  const open=kind==='cabrio',sport=kind==='coupe',big=tallBody(kind)
  const W=l.w,L=model.length*.5,H=bodyHeight(kind),A=model.wheelbase*.5
  const [gap,low,bumper]=clearances[kind]??(big?utility:standard)
  const arch=radius+gap
  const tail=H-(open?.195:big?.245:.18)
  const roof={front,back,end,half:W-.087-rake,y:model.height-(sport?.046:.066),
    peak:model.height+(sport?.032:0),crown:sport?.036:big?.029:.041}
  const nose=open?-.99:l.front-.046
  return {kind,model,l,W,L,H,A,radius,arch,low,bumper,tail,roof,nose,open,sport,big,drop,rise,inset}
}
export type Shape=ReturnType<typeof vehicleShape>

// A fixed finish stays independent of the car's paint in every batch.
export function roofSkin(q:Pick<Sections,'body'|'trim'>,s:Shape){
  if(s.kind==='hardtop')return {skin:q.trim,colour:0x211e24}
  if(s.kind==='crossover')return {skin:q.trim,colour:0x182732}
  if(s.kind==='trail')return {skin:q.trim,colour:0xe0c89d}
  return s.kind==='hatch'?{skin:q.trim,colour:0xffefcd}:{skin:q.body,colour:0xffffff}
}

// Keep the mounting positions and the outline shared across all distances.
export function mirrorMount(s:Shape,d:number){
  const {big,sport,W,H,l}=s
  const x=d*(W+(big?.13:.099)),y=H+(big?.188:sport?.099:.129)
  const z=l.front+(sport?.23:.173)
  const u=big?.144:sport?.114:.104,h=big?.093:sport?.052:.061
  return {x,y,z,u,h}
}

// Both ends use +Z as their outward axis. Keep the radius and face depth
// at distance, sampling the turns with fewer corners and shorter returns.
export function bumperLine(s:Shape,dy:number,offset:number,steps:1|3|5){
  const {W,big,sport,bumper:y}=s
  const radius=big?.192:sport?.304:.252
  const x=W-radius-.012,depth=big?.092:.081
  const r=radius+offset,points:XYZ[]=[]
  for(const d of [-1,1]){
    const half:XYZ[]=[]
    for(let i=0;i<=steps;i++){
      const a=i*PI/(2*steps)
      half.push([d*(x+sin(a)*r),y+dy,depth-radius+r*cos(a)])
    }
    // On a short overhang the bumper return ends before the wheel well.
    const end=min(.422,s.L-s.A-s.arch-.016)
    const inner=end===.422?.352:(end+radius-depth)*.5
    if(steps===5)half.push([d*(x+r-.015),y+dy,-inner],[d*(x+r-.043),y+dy,-end])
    if(steps<5)half.push([d*(x+r-.021),y+dy,-min(.383,end)])
    points.push(...(d<0?half.reverse():half))
  }
  return points
}

/** Longitudinal stations of the outer wing. The broad shoulder overtakes
 * the waist near each axle and curls into the lamp panel at either end. */
export function station(s:Shape,z:number){
  const {W,H,L,A,low,drop,rise,inset,sport,big}=s
  const nose=smooth(L-(sport?.91:.72),L,-z),tail=smooth(L-.42,L,z)
  const flare=1-smooth(.09,.83,abs(abs(z)-A))
  const waist=1-smooth(.31,1.29,abs(z))
  const hip=smooth(.24,A,z)
  const curl=1-Math.sqrt(max(0,1-sq(clamp(1-(L-abs(z))/(big?.264:.351)))))
  const haunch=s.kind==='hardtop'?.76*smooth(.17,1.114,z)*(1-smooth(1.97,L,z)):
    s.kind==='muscle'?smooth(.36,1.313,z)*(1-smooth(1.765,L-.06,z)):0
  const w=W-inset*waist+.012*flare+.043*haunch-.024*nose-.012*tail-curl*(big?.093:.124)
  const top=H-drop*nose+rise*hip+.012*flare+.064*haunch-(sport?.012:.03)*tail-.024*curl
  const floor=low+.059*nose+.046*tail
  return {z,w,top,floor,waist,flare}
}

// Row-major indexed surface. Calculate the central tangents before splitting
// at a moving joint. Adjacent pieces then have identical reflections at rest.
const u=new Vector3(),v=new Vector3(),n=new Vector3(),t=new Vector3()
function tangent(out:Vector3,a:XYZ|undefined,b:XYZ,c:XYZ|undefined){
  out.fromArray(b)
  if(!a)return out.fromArray(c!).sub(t.fromArray(b))
  out.sub(t.fromArray(a)).normalize()
  if(c)out.add(t.fromArray(c).sub(n.fromArray(b)).normalize())
  return out
}
export function surface(batch:Batch,rows:XYZ[][],colors:Tint[],reverse=false,part?:(j:number)=>Batch){
  const last=rows.length-1,width=rows[0].length
  let previous:Batch|undefined
  function addStrip(b:Batch,j:number){
    const row=rows[j]
    for(let i=0;i<width;i++){
      const p=row[i]
      tangent(u,row[i-1],p,row[i+1])
      tangent(v,rows[j-1]?.[i],p,rows[j+1]?.[i])
      n.crossVectors(u,v).normalize()
      if(reverse)n.negate()
      b.vertex(...p,n.x,n.y,n.z,colors[i]??colors[0])
    }
  }
  for(let j=0;j<last;j++){
    const b=part?part(j):batch
    if(previous!==b)addStrip(b,j)
    const start=b.count-width
    addStrip(b,j+1)
    for(let i=0;i<width-1;i++){
      const a=start+i,c=a+width
      if(reverse)b.idx.push(a,c,c+1,a,c+1,a+1)
      else b.idx.push(a,a+1,c+1,a,c+1,c)
    }
    previous=b
  }
}

/** A shallow die-stamped fitting facing local +Z. The shoulders are bevelled
 * into a smaller face. Applied in a rotated Batch frame on the nose and sides. */
export function bezel(b:Batch,x:number,y:number,z:number,w:number,h:number,r:number,color:Tint,depth=.012,tilt=0,
  mapFace?:(u:number,v:number)=>UV){
  const dx=w*.5,dy=h*.5
  r=min(r,dx*.96,dy*.96)
  const edge=min(r*.49,depth*.69)
  const loop=(inset:number,d:number):XYZ[]=>{
    const a=dx-inset,c=dy-inset,k=min(a*.95,c*.95,r-inset*.55)
    return [[-a+k,-c],[a-k,-c],[a,-c+k],[a,c-k],[a-k,c],[-a+k,c],[-a,c-k],[-a,-c+k]]
      .map(([i,j])=>[x+i,y+j+i*tilt,z+d])
  }
  const outer=loop(0,-depth),face=loop(edge,0)
  const dark=shade(color,.48),light=shade(color,1.26)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    b.quad(outer[i],outer[j],face[j],face[i],i<2||i===7?dark:i>=3&&i<6?light:color)
  }
  const first=b.count
  for(const p of face){
    if(!mapFace)b.vertex(...p,0,0,1,color)
    else{
      const uv=mapFace(.5+.5*(p[0]-x)/(dx-edge),.5+.5*(p[1]-y-(p[0]-x)*tilt)/(dy-edge))
      b.vertex(...p,0,0,1,color,...uv)
    }
  }
  for(let i=1;i<7;i++)b.idx.push(first,first+i,first+i+1)
}

// A circular lens, or a metal ring that slopes inwards around it.
export function optic(b:Batch,x:number,y:number,z:number,r:number,colour:number,n:number,hole=0,depth=0){
  const base=b.count
  for(let i=0;i<n;i++){
    const a=i*TAU/n,u=cos(a),v=sin(a)
    const j=base+i,k=base+(i+1)%n
    b.vertex(x+u*r,y+v*r,z,0,0,1,colour)
    if(hole)b.idx.push(j,k,k+n,j,k+n,j+n)
    else b.idx.push(j,k,base+n)
  }
  if(!hole)b.vertex(x,y,z,0,0,1,colour)
  else for(let i=0;i<n;i++){
    const a=i*TAU/n
    b.vertex(x+cos(a)*hole,y+sin(a)*hole,z-depth,0,0,1,colour)
  }
}

// A shallow strip with a sloped centre line. No back faces are needed for
// inlaid trim and optical elements.
export function accent(b:Batch,x:number,y:number,z:number,w:number,h:number,color:Tint,tilt=0){
  const a=x-w*.5,c=x+w*.5,l=y-tilt*w*.5,r=y+tilt*w*.5
  b.quad([a,l-h*.5,z],[c,r-h*.5,z],[c,r+h*.5,z],[a,l+h*.5,z],color,0,0,1,1,shade(color,1.23))
}
