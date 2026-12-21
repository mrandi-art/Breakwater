import * as T from 'three'
import {abs,cos,max,Random,sin,smooth} from '../../core/math'
import type {Model} from '../../sim/vehicle'

// Build a single close-range wreck from the unmodified stock parts. No
// additional materials, door rigs, registration numbers or live lamp masks.
export function wreckShell(body:T.Group,wheel:T.Group,model:Model){
  const xyz:number[]=[],col:number[]=[],tri:number[]=[]
  const rng=new Random(46844)
  const {width,length,wheelbase,radius}=model
  const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),middle=new T.Vector3()
  function metal(x:number,y:number,z:number,light:number){
    const fold=smooth(.34,model.height,y),side=x/width,along=z/length
    const bend=sin(side*10.1+along*8.3)+.59*cos(along*17.4-y*2.3)
    const buckle=fold*(.064*bend-.057)
    // The chassis sags onto the rims. Collapse the roof and kick the
    // bonnet upward. The same mapping meets across the trim and doors.
    const hood=smooth(.18,.54,-along)*smooth(.37,.71,y)
    const lifted=hood*(.141+.067*sin(17*x+4.9*z))*(1-smooth(.59,1.02,2*abs(side)))
    xyz.push(x+.086*fold*bend,max(.013,y*(.97-.217*fold)-.046+buckle+lifted),
      z+.083*fold*sin(x*3.7+along*13.2))
    col.push(light*1.18,light,light*.87)
  }
  // Leave a jagged strip around each broken window. The windscreen and
  // side windows are independent quads on the undamaged vehicle.
  function glazing(p:T.BufferAttribute|T.InterleavedBufferAttribute){
    for(let j=0;j+3<p.count;j+=4){
      middle.set(0,0,0)
      for(let k=0;k<4;k++)middle.add(v.fromBufferAttribute(p,j+k))
      middle.multiplyScalar(.25)
      for(let k=0;k<4;k++){
        a.fromBufferAttribute(p,j+k)
        b.fromBufferAttribute(p,j+(k+1)%4)
        const count=Math.ceil(a.distanceTo(b)*10)
        for(let step=0;step<count;step++){
          const index=xyz.length/3
          v.lerpVectors(a,b,step/count)
          metal(v.x,v.y,v.z,.024)
          v.lerpVectors(a,b,(step+1)/count)
          metal(v.x,v.y,v.z,.055)
          v.lerpVectors(a,b,(step+rng.next())/count).lerp(middle,.025+.23*rng.next()**2)
          metal(v.x,v.y,v.z,rng.range(.103,.27))
          for(let offset=index*3;offset<index*3+9;offset++){
            xyz.push(xyz[offset]);col.push(col[offset])
          }
          tri.push(index,index+1,index+2,index+5,index+4,index+3)
        }
      }
    }
  }
  function append(part:T.Mesh,side=0,end=0){
    const geo=part.geometry as T.BufferGeometry
    const {position:p,color:c}=geo.attributes
    if(part.name==='wind')return glazing(p)
    const first=xyz.length/3
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j),value=c.getX(j)
      if(side){
        // Flatten the lower sidewall against the street without pushing
        // the circular hub below the surface.
        const hub=radius*.84
        const angle=.05*sin(end*3.7+side*1.87)
        xyz.push(side*(width*.5-radius*.322+x+y*angle),max(.008,hub+y-x*angle),end*wheelbase*.5+z*side)
        const light=.009+.24*value
        col.push(light*1.09,light,light*.91)
      }else{
        const paint=part.name==='body',chrome=part.name==='metal'||part.name==='chrome'
        const ash=.82+.21*sin(3*z-2*y+6.3*x)+.14*cos(6*y-13.9*z)
        const tone=paint?.064:chrome?.065+.098*value:part.name==='cabin'?.021+.057*value:.017+.039*value
        metal(x,y,z,ash*tone)
      }
    }
    const index=geo.index!
    for(let j=0;j<index.count;j++)tri.push(first+index.getX(j))
  }
  for(const part of body.children)if(part instanceof T.Mesh)append(part)
  for(const side of [-1,1])for(const end of [-1,1]){
    for(const part of wheel.children)if(part instanceof T.Mesh)append(part,side,end)
  }
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  result.setAttribute('color',new T.Float32BufferAttribute(col,3))
  result.setIndex(tri)
  result.computeVertexNormals()
  return result
}
