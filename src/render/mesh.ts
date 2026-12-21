import * as T from 'three'
import { TAU, cos, sin, max, min } from '../core/math'

export type XYZ = [number, number, number]
export type UV = [number, number]
export type Tint = number | T.Color
const colors = new Map<number,T.Color>()
export function rgb(c: Tint) {
  if (c instanceof T.Color) return c
  let r=colors.get(c)
  if(!r) {r=new T.Color(c);colors.set(c,r)}
  return r
}
export const shade = (c: Tint, k: number) => rgb(c).clone().multiplyScalar(k)
export const tint = (a: Tint,b: Tint,t: number) => rgb(a).clone().lerp(rgb(b),t)
const a0=new T.Vector3(), b0=new T.Vector3(), n=new T.Vector3()
const mat4=new T.Matrix4(), nmat=new T.Matrix3(), quat=new T.Quaternion(), v0=new T.Vector3(), scl=new T.Vector3()
const sph = new Map<number,T.SphereGeometry>()
const up=new T.Vector3(0,1,0)
const cyl = new Map<number,T.CylinderGeometry>()
const tor = new Map<string,T.TorusGeometry>()
export interface Style {
  cast?: boolean
  receive?: boolean
  order?: number
  name?: string
}

/** Indexed mesh assembler. Combines hundreds of details into one draw per material.
 * Coordinates and normals can be given in a rotated local horizontal basis. */
export class Batch {
  pos: number[] = []
  norm: number[] = []
  col: number[] = []
  uv: number[] = []
  idx: number[] = []
  ox=0;oy=0;oz=0;c=1;s=0
  uvScale=1
  panelBoxes=false
  constructor(public material?: T.Material) {}
  get count() {return this.pos.length/3}
  frame(x=0,y=0,z=0,yaw=0) {
    this.ox=x;this.oy=y;this.oz=z;this.c=cos(yaw);this.s=sin(yaw)
    return this
  }
  vertex(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:Tint,u=0,v=0) {
    this.pos.push(this.ox+this.c*x+this.s*z,this.oy+y,this.oz-this.s*x+this.c*z)
    this.norm.push(this.c*nx+this.s*nz,ny,-this.s*nx+this.c*nz)
    const color=rgb(c)
    this.col.push(color.r,color.g,color.b)
    this.uv.push(u,v)
    return this.count-1
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,color:Tint,u0=0,v0=0,u1=1,v1=1,high?:Tint) {
    const i=this.count
    a0.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    b0.set(d[0]-a[0],d[1]-a[1],d[2]-a[2])
    n.crossVectors(a0,b0).normalize()
    this.vertex(...a,n.x,n.y,n.z,color,u0,v0)
    this.vertex(...b,n.x,n.y,n.z,color,u1,v0)
    this.vertex(...c,n.x,n.y,n.z,high??color,u1,v1)
    this.vertex(...d,n.x,n.y,n.z,high??color,u0,v1)
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
    return this
  }
  /** Face towards positive local Z. */
  panel(x:number,y:number,z:number,w:number,h:number,color:Tint,u0=0,v0=0,u1=1,v1=1,high?:Tint) {
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5
    return this.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],color,u0,v0,u1,v1,high)
  }
  plane(x:number,y:number,z:number,w:number,d:number,color:Tint,repeat=0) {
    const l=x-w*.5,r=x+w*.5,a=z+d*.5,b=z-d*.5
    if(repeat) return this.quad([l,y,a],[r,y,a],[r,y,b],[l,y,b],color,l/repeat,-a/repeat,r/repeat,-b/repeat)
    return this.quad([l,y,a],[r,y,a],[r,y,b],[l,y,b],color)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:Tint,high?:Tint) {
    if(this.panelBoxes)return this.panel(x,y,z+d*.5,w,h,color,0,0,w/this.uvScale,h/this.uvScale,high)
    const x0=x-w*.5,x1=x+w*.5,y0=y-h*.5,y1=y+h*.5,z0=z-d*.5,z1=z+d*.5
    const u=w/this.uvScale,v=h/this.uvScale,t=d/this.uvScale
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],color,0,0,u,v,high)
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],color,0,0,u,v,high)
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],color,0,0,t,v,high)
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],color,0,0,t,v,high)
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],high??color,0,0,u,t)
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],color,0,0,u,t)
    return this
  }
  add(g:T.BufferGeometry, color:Tint, transform?: T.Matrix4) {
    const p=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv')
    const index=g.index
    const offset=this.count
    if(transform)nmat.getNormalMatrix(transform)
    for(let i=0;i<p.count;i++) {
      a0.fromBufferAttribute(p,i)
      n.fromBufferAttribute(normal,i)
      if(transform) {a0.applyMatrix4(transform);n.applyNormalMatrix(nmat)}
      this.vertex(a0.x,a0.y,a0.z,n.x,n.y,n.z,color,uv?.getX(i)??0,uv?.getY(i)??0)
    }
    if(index)for(let i=0;i<index.count;i++)this.idx.push(offset+index.getX(i))
    else for(let i=0;i<p.count;i++)this.idx.push(offset+i)
    return this
  }
  sphere(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:Tint,segments=8,angles?:XYZ) {
    if(!sph.has(segments)) sph.set(segments,new T.SphereGeometry(1,segments,max(4,Math.round(segments*.65))))
    if(angles)quat.setFromEuler(new T.Euler(...angles))
    else quat.identity()
    mat4.compose(v0.set(x,y,z),quat,scl.set(rx,ry,rz))
    return this.add(sph.get(segments)!,color,mat4)
  }
  tube(from:XYZ,to:XYZ,r:number,color:Tint,sides=8,top=r,caps=true) {
    const id=sides*(caps?1:-1)
    if(!cyl.has(id)) cyl.set(id,new T.CylinderGeometry(1,1,1,sides,1,!caps))
    const g=cyl.get(id)!
    a0.set(...from);b0.set(...to)
    const len=a0.distanceTo(b0)
    if(len<.00001)return this
    quat.setFromUnitVectors(up,n.subVectors(b0,a0).normalize())
    mat4.compose(v0.lerpVectors(a0,b0,.5),quat,scl.set(r,len,r))
    if(top===r)return this.add(g,color,mat4)
    const p=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv')
    const offset=this.count
    for(let i=0;i<p.count;i++) {
      a0.fromBufferAttribute(p,i);n.fromBufferAttribute(normal,i)
      const factor=a0.y>0?top/r:1
      a0.x*=factor; a0.z*=factor; a0.applyMatrix4(mat4)
      if(n.y===0)n.y=(r-top)/len
      n.normalize().applyQuaternion(quat)
      this.vertex(a0.x,a0.y,a0.z,n.x,n.y,n.z,color,uv.getX(i),uv.getY(i))
    }
    for(let i=0;i<g.index!.count;i++)this.idx.push(offset+g.index!.getX(i))
    return this
  }
  ring(x:number,y:number,z:number,radius:number,tube:number,color:Tint,angles:XYZ=[0,0,0],segments=20,radial=6) {
    const key=[radius,tube,segments,radial].join('/')
    if(!tor.has(key))tor.set(key,new T.TorusGeometry(radius,tube,radial,segments))
    quat.setFromEuler(new T.Euler(...angles))
    mat4.compose(v0.set(x,y,z),quat,scl.set(1,1,1))
    return this.add(tor.get(key)!,color,mat4)
  }
  /** Smooth elliptical section loft, sections are [height, radiusX, radiusZ, centreX, centreZ]. */
  loft(rows: [number,number,number,number?,number?][], color:Tint, sides=12, power=1) {
    const base=this.count
    for (let j=0;j<rows.length;j++) {
      const [y,rx,rz,x=0,z=0]=rows[j]
      const p=rows[max(j-1,0)],q=rows[min(j+1,rows.length-1)]
      for(let k=0;k<=sides;k++) {
        const a=k*TAU/sides
        const sa=sin(a),ca=cos(a)
        const dx=Math.sign(sa)*Math.pow(Math.abs(sa),power),dz=Math.sign(ca)*Math.pow(Math.abs(ca),power)
        const nx=Math.sign(sa)*Math.pow(Math.abs(sa),2-power)/max(rx,.0001)
        const nz=Math.sign(ca)*Math.pow(Math.abs(ca),2-power)/max(rz,.0001)
        const ny=-((dx*(q[1]-p[1])+(q[3]??0)-(p[3]??0))*nx+(dz*(q[2]-p[2])+(q[4]??0)-(p[4]??0))*nz)/max(.00001,q[0]-p[0])
        n.set(nx,ny,nz).normalize()
        const i=this.vertex(x+rx*dx,y,z+rz*dz,n.x,n.y,n.z,color,k/sides,j/(rows.length-1))
        if(j&&k)this.idx.push(i-sides-2,i-sides-1,i,i-sides-2,i,i-1)
      }
    }
    const last=base+(rows.length-1)*(sides+1)
    for(let k=1;k<sides-1;k++)this.idx.push(base,base+k+1,base+k,last,last+k,last+k+1)
    return this
  }
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.idx)
    return g
  }
  finish(parent:T.Object3D,style:Style={}) {
    if(!this.count)return
    const m=new T.Mesh(this.geometry(),this.material!)
    m.name=style.name??''
    m.castShadow=style.cast??true
    m.receiveShadow=style.receive??true
    if (style.order)m.renderOrder=style.order
    parent.add(m)
    return m
  }
}

export function canvasTexture(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d')!)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
export function disposeGeometry(group:T.Object3D) {
  group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  group.removeFromParent()
}
