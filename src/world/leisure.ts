import {cos,Random,sin} from '../core/math'
import type {Point} from '../core/math'
import type {Solid} from './spatial'
import {sandMeshHeight,slope} from './sand'

export interface Picnic extends Point {
  id:number
  y:number
  angle:number
  incline:number
  theme:number
}

export const chairs=[{x:-.391,z:-.823},{x:-.266,z:.879}]
export const cooler={x:.658,z:.034}
export const parasol={radius:1.586,top:2.736,rim:2.183}
export const variations=6

/** Spaced groups face the water with footpaths in between. The wide empty
 * strips are the pier approach, lifeguard sight lines and racing lanes. */
function arrange(){
  const spots:Picnic[]=[],rng=new Random(427032)
  function place(x:number,z:number,theme:number,angle:number){
    spots.push({id:spots.length,x,z,y:sandMeshHeight(x),incline:slope(x),angle,theme})
  }
  function row(x:number,z:number,count:number,theme:number){
    for(let i=0;i<count;i++){
      const k=i-(count-1)*.5
      place(x+rng.range(-1.315,1.315),z+5.91*k+rng.range(-.57,.57),
        (theme+i*5)%variations,rng.range(-.232,.232))
    }
  }
  row(-58,-525,3,2)
  row(-66,-488,2,1)
  row(-51,-438,2,5)
  row(-62,-412,3,1)
  row(-57,-342,4,3)
  row(-67,-283,2,2)
  row(-56,-240,3,0)
  row(-65,-226,1,4)
  row(-47,-148,2,0)
  row(-55,-132,3,4)
  row(-65,-98,2,5)
  row(-62,-65,2,3)
  row(-51,-33,4,5)
  row(-65,-21,3,2)
  row(-58,33,2,3)
  row(-49,56,3,0)
  row(-66,59,3,2)
  place(-61.48,90.74,3,-.166)
  place(-56.47,92.21,5,.198)
  place(-64.53,106.66,0,.128)
  place(-59.21,109.54,1,-.185)
  place(-51.17,131.12,4,.17)
  place(-58.32,133.21,2,-.099)
  row(-66,151,4,5)
  row(-52,182,3,0)
  row(-62,199,2,3)
  row(-65,221,2,2)
  row(-56,264,5,0)
  row(-65,267,3,4)
  row(-51,315,3,5)
  row(-62,344,2,2)
  row(-54,375,3,3)
  row(-59,425,2,1)
  row(-63,493,3,2)
  row(-56,538,4,4)
  row(-61,588,2,0)
  return spots
}
export const picnics=arrange()
export const hasSecondChair=(theme:number)=>theme===0||theme===2||theme===4
export const hasCooler=(theme:number)=>theme!==2&&theme!==3

/** Match the render transform, including the local grade. */
export function onSand(p:Picnic,x:number,z:number,h=0){
  const dx=x*cos(p.angle)+z*sin(p.angle)
  return {x:p.x+dx*cos(p.incline)-h*sin(p.incline),y:p.y+dx*sin(p.incline)+h*cos(p.incline),
    z:p.z+z*cos(p.angle)-x*sin(p.angle)}
}

export function beachProps(p:Picnic){
  const result:Solid[]=[{x:p.x,z:p.z,w:.117,d:.117,top:p.y+parasol.top,round:true,type:'prop'}]
  for(const seat of chairs.slice(0,hasSecondChair(p.theme)?2:1)){
    const {x,z,y}=onSand(p,seat.x,seat.z)
    // A low seat and a separate raised back let a runner jump onto the
    // canvas while retaining the wooden support against an approaching car.
    result.push({x,z,w:1.355,d:.707,top:y+.372,type:'prop'})
    const back=onSand(p,seat.x+.81,seat.z)
    result.push({x:back.x,z:back.z,w:.437,d:.673,top:back.y+.919,type:'prop'})
  }
  if(hasCooler(p.theme)){
    const {x,z,y}=onSand(p,cooler.x,cooler.z)
    result.push({x,z,w:.428,d:.591,top:y+.363,type:'prop'})
  }
  return result
}
