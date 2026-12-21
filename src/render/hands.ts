import * as T from 'three'
import {PI,TAU,angle,clamp,cos,max,min,mix,sin,smooth} from '../core/math'
import type {Vehicle} from '../sim/vehicle'
import type {Vault} from '../sim/vault'
import type {Limb} from './rig'
import {rimPose} from './driver-pose'
import {Batch,shade,tint} from './mesh'

/** All profiles are in millimetres around the palm control point. They share
 * topology, including the web of the thumb and the creases at each joint. */
type Pose='loose'|'curl'|'rim'|'flat'|'rail'|'bar'|'stroke'
type Digit=[number,number,number,number][]
const fingerCount=8
const vector=(a:number[])=>new T.Vector3(a[0],a[1],a[2])

function digit(b:Batch,s:number,skin:number,path:Digit,thumb=false){
  const n=fingerCount,base=b.count
  const vertical=new T.Vector3(0,0,1)
  const normal=new T.Vector3()
  const nail=tint(skin,0xe3aca0,.49)
  const points=path.map(([x,y,z])=>vector([x*s,y,z]))
  for(let j=0;j<path.length;j++){
    const tangent=points[min(j+1,path.length-1)].clone().sub(points[max(0,j-1)]).normalize()
    const across=vertical.clone().cross(tangent).normalize()
    const side=tangent.clone().cross(across)
    const p=points[j],r=path[j][3]
    for(let k=0;k<n;k++){
      const theta=k*TAU/n
      const a=cos(theta),c=sin(theta)
      normal.copy(across).multiplyScalar(a).addScaledVector(side,c)
      const edge=j===path.length-1?1:j===0?-.21:0
      const dir=normal.clone().addScaledVector(tangent,edge).normalize()
      const lit=(j===2||j===4?.89:1)*(.954+.059*a*s)
      const gloss=(thumb?c<-.55:a*s>.56)&&j>=path.length-3&&j<path.length-1
      b.vertex((p.x+normal.x*r)*.001,(p.y+normal.y*r)*.001,(p.z+normal.z*r)*.001,
        dir.x,dir.y,dir.z,gloss?nail:shade(skin,lit))
      if(j){
        const i=base+j*n+k,l=base+j*n+(k+1)%n
        b.idx.push(i-n,l-n,l,i-n,l,i)
      }
    }
  }
  const last=base+(path.length-1)*n
  for(let k=1;k<n-1;k++)b.idx.push(base,base+k+1,base+k,last,last+k,last+k+1)
}

function fingers(b:Batch,s:number,skin:number,pose:Pose){
  const rim=pose==='rim',flat=pose==='flat',rail=pose==='rail',closed=pose==='curl'
  const bar=pose==='bar'
  const lengths=[70,77,71,55],widths=[10.1,10.5,9.9,8.8]
  for(let i=0;i<4;i++){
    const z=(i-1.5)*20.7,t=(i-1.5)/1.5
    const length=lengths[i],r=widths[i]
    const arc=pose==='stroke'?.048:closed?2.76:1.02+i*.157
    let path:Digit
    if(rim){
      // Four fingertips hook over the far side, the thumb opposes them
      // from the driver's side. The rim itself has a 17–19 mm section.
      const end=i===3?-.67:1
      path=[[30,4,z,r*1.12],[31,-9,z,r],[25,-20,z,r*.9],[14,-27,z*.99,r*.96],
        [-3,-29,z*.97,r*.875],[-14,-24,z*.96,r*.86],[-20-5*end,-18+4*end,z*.94,r*.78],
        [-23-5*end,-15+6*end,z*.94,r*.29]]
    }else{
      path=[]
      let x=closed?9:0,y=-15+(i===3?5:0),last=0
      const ext=flat?14:rail||bar?3:pose==='stroke'?1.75:closed?-1:5
      for(const [portion,alpha,radius] of [
        [0,0,1.17],[.13,.1,1.06],[.369,.187,.91],[.46,.36,1],[.686,.68,.87],[.774,.87,.89],[.933,1,.77],[1,1,.31]
      ]){
        const advance=portion-last
        last=portion
        if(bar){
          // Tighter than the vault rail. Follow the front and underside
          // of the grip rather than stretching the hand over the brake.
          const theta=.195+portion*length*.0329
          const shell=24.6+radius*r
          x=-63+shell*cos(theta)
          y=-shell*sin(theta)
        }else if(rail){
          // Curl around the 45 mm round bar, keeping all four pads in contact.
          const theta=.205+portion*length*.0176
          const shell=46.2+radius*r
          x=-85+shell*cos(theta)
          y=-shell*sin(theta)
        }else if(flat){
          x=-40+radius*r+4*(1-smooth(0,.39,portion))
          y-=length*advance
        }else{
          x-=length*advance*sin(alpha*arc)
          y-=length*advance*cos(alpha*arc)
        }
        path.push([x,y,z+ext*t*portion,radius*r])
      }
    }
    digit(b,s,skin,path)
  }
  const thumb:Digit=rim?[[8,43,-19,17],[-3,36,-26,15],[-13,30,-32,13],
    [-24,22,-35,12],[-29,12,-33,11],[-32,5,-29,11],[-32,-3,-25,10],[-32,-6,-24,4]]:
    bar?[[-18,35,-23,17],[-26,26,-35,15],[-39,29,-43,13],[-55,36,-45,13],
      [-68,35,-42,11],[-79,31,-37,11],[-87,24,-34,10],[-89,19,-31,3]]:
    flat||rail?[[-18,36,-23,17],[-21,28,-36,15],[-23,22,-45,13],[-24,15,-56,13],
      [-25,7,-64,11],[-26,1,-67,11],[-27,-6,-69,10],[-27,-10,-70,3]]:
    closed?[[-4,36,-20,17],[-10,26,-31,15],[-16,12,-40,14],[-23,-2,-39,13],
      [-27,-11,-34,12],[-30,-16,-29,11],[-33,-21,-16,9],[-33,-22,-13,4]]:
    [[-4,35,-21,17],[-8,25,-34,16],[-13,14,-42,14],[-17,4,-48,13],
      [-21,-9,-52,12],[-23,-16,-52,11],[-24,-23,-51,9],[-24,-27,-51,3]]
  digit(b,s,skin,thumb,true)
}

function form(s:number,skin:number,pose:Pose){
  const b=new Batch(),rim=pose==='rim',flat=pose==='flat'||pose==='rail'||pose==='bar'
  const shift=flat?-.019:rim?.034:pose==='curl'?.009:0
  b.loft([
    [-.024,.012,.034,s*shift],[-.017,.016,.042,s*shift],
    [-.006,rim?.014:.02,.044,s*shift],[.016,rim?.015:.022,.043,s*shift*.95,-.002],
    [.032,.021,.04,s*shift*.68,-.003],[.044,.021,.037,s*shift*.33,-.004],
    [.055,.022,.033,0,-.002],[.07,.026,.031],[.084,.029,.031]
  ],skin,12,.907)
  for(let i=0;i<b.count;i++){
    const k=i*3
    const warmth=.935+.057*b.norm[k]*s+.046*sin(b.pos[k+2]*310)*smooth(.019,-.019,b.pos[k+1])
    b.col[k]*=warmth;b.col[k+1]*=warmth;b.col[k+2]*=warmth
  }
  fingers(b,s,skin,pose)
  if(rim)for(let j=0;j<b.pos.length;j+=3){
    b.pos[j]-=s*b.pos[j+2]**2/.334*smooth(.055,.01,b.pos[j+1])
  }
  return b
}

const basis=new T.Matrix4(),turn=new T.Quaternion(),hinge=new T.Quaternion()
const owner=new T.Quaternion(),identity=new T.Quaternion(),twist=new T.Quaternion()
const axis=new T.Vector3(0,1,0)
const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
const p=new T.Vector3(),n=new T.Vector3()

/** The palm shares a draw with its forearm. Move just the final section of
 * that buffer, fading the wrist twist to zero at the watch. */
export class Hand {
  readonly start:number
  readonly length:number
  readonly fingers:number
  private forms:Record<Pose,{pos:Float32Array;norm:Float32Array}>
  private position!:T.BufferAttribute
  private normal!:T.BufferAttribute
  private last=new T.Quaternion()
  private pose:Pose='loose'
  private weight=0
  constructor(b:Batch,side:number,skin:number){
    const loose=form(side,skin,'loose')
    const build=(pose:Pose)=>{
      const source=pose==='loose'?loose:form(side,skin,pose)
      return {pos:Float32Array.from(source.pos),norm:Float32Array.from(source.norm)}
    }
    this.forms={loose:build('loose'),curl:build('curl'),rim:build('rim'),flat:build('flat'),rail:build('rail'),bar:build('bar'),stroke:build('stroke')}
    this.start=b.count
    this.length=loose.count
    this.fingers=this.start+13*9
    for(let i=0;i<this.length;i++){
      const j=i*3
      b.vertex(loose.pos[j],loose.pos[j+1]-.318,loose.pos[j+2],
        loose.norm[j],loose.norm[j+1],loose.norm[j+2],new T.Color().fromArray(loose.col,j))
    }
    for(const i of loose.idx)b.idx.push(i+this.start)
  }
  bind(fore:T.Group){
    const geo=(fore.children[0] as T.Mesh).geometry
    this.position=geo.getAttribute('position') as T.BufferAttribute
    this.normal=geo.getAttribute('normal') as T.BufferAttribute
    this.position.setUsage(T.DynamicDrawUsage)
    this.normal.setUsage(T.DynamicDrawUsage)
    geo.boundingSphere=new T.Sphere(new T.Vector3(0,-.191,0),.257)
  }
  private set(pose:Pose,weight:number,orient=identity){
    const w=clamp(weight)
    if(this.pose===pose&&Math.abs(this.weight-w)<.001&&1-Math.abs(this.last.dot(orient))<1e-7)return
    this.last.copy(orient);this.weight=w;this.pose=pose
    const a=this.forms.loose,b=this.forms[pose]
    let twist=-1
    for(let i=0;i<this.length;i++){
      const j=i*3
      const px=mix(a.pos[j],b.pos[j],w),py=mix(a.pos[j+1],b.pos[j+1],w),pz=mix(a.pos[j+2],b.pos[j+2],w)
      const nx=mix(a.norm[j],b.norm[j],w),ny=mix(a.norm[j+1],b.norm[j+1],w),nz=mix(a.norm[j+2],b.norm[j+2],w)
      // Rotate each cross section as one unit to preserve wrist volume at
      // large bend angles. The centreline still follows the shorter arc.
      const t=this.start+i>=this.fingers?1:smooth(.083,.028,py)
      if(t!==twist){
        twist=t
        hinge.copy(identity).slerp(orient,t)
      }
      p.set(px,0,pz).applyQuaternion(hinge)
      n.set(0,py,0).applyQuaternion(orient)
      this.position.setXYZ(this.start+i,p.x+n.x*t,p.y+mix(py,n.y,t)-.318,p.z+n.z*t)
      n.set(nx,ny,nz).applyQuaternion(hinge).normalize()
      this.normal.setXYZ(this.start+i,n.x,n.y,n.z)
    }
    for(const attr of [this.position,this.normal]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(this.start*3,this.length*3)
      attr.needsUpdate=true
    }
  }
  relax(curl=0){this.set(curl>.01?'curl':'loose',curl)}
  swim(){this.set('stroke',1)}
  private orient(q:Limb,body:T.Group,pose:Pose,w:number){
    // X points out from the back of the right hand, Y toward the wrist.
    // Convert the supplied actor-space frame to the forearm's coordinates.
    if(w===0){this.relax();return}
    z.crossVectors(x,y)
    owner.copy(body.quaternion).multiply(q.arm.quaternion).multiply(q.fore.quaternion).invert()
    turn.setFromRotationMatrix(basis.makeBasis(x,y,z)).premultiply(owner).normalize()
    // The two-bone solver sets the bend but leaves roll unconstrained.
    // Split pronation from wrist flexion. Choose a continuous branch on each
    // side of the wheel, even when the roll passes through a half-turn.
    const rest=pose==='rim'?q.s*1.28:0
    const roll=rest+angle(2*Math.atan2(turn.y,turn.w)-rest)
    q.fore.quaternion.multiply(twist.setFromAxisAngle(axis,w*roll))
    turn.premultiply(twist.setFromAxisAngle(axis,-roll)).slerp(identity,1-w)
    this.set(pose,w,turn)
  }
  plant(q:Limb,body:T.Group,v:Vault){
    const t=v.phase,w=smooth(.055,.32,t)*(1-smooth(.614,.857,t))
    const bar=v.ledge.style==='bars'
    let heading=0
    if(bar){
      const across=v.ledge.w<v.ledge.d
      const normal=across?(v.end.x>v.start.x?PI*.5:-PI*.5):(v.end.z>v.start.z?PI:0)
      heading=v.heading-normal
    }
    x.set(0,q.s,0);y.set(sin(heading),0,cos(heading))
    this.orient(q,body,bar?'rail':'flat',w)
  }
  tap(q:Limb,body:T.Group,w:number){
    x.set(0,q.s,0)
    y.set(0,0,1)
    this.orient(q,body,'flat',w)
  }
  handlebar(q:Limb,body:T.Group,turn:number,w=1){
    x.set(0,q.s,0)
    y.set(-sin(turn),0,cos(turn))
    this.orient(q,body,'bar',w)
  }
  wheel(q:Limb,body:T.Group,c:Vehicle,w=1){
    const {angle:a,tilt}=rimPose(c,q.s)
    x.set(cos(a),sin(a)*cos(tilt),sin(a)*sin(tilt)).multiplyScalar(q.s)
    y.set(0,-sin(tilt),cos(tilt))
    this.orient(q,body,'rim',w)
  }
}
