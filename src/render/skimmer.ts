import * as T from 'three'
import {abs,cos,max,min,sin,smooth,TAU} from '../core/math'
import type {Dock} from '../world/surf'
import {Batch,shade,tint} from './mesh'
import type {Materials} from './materials'

// The middle deck is flat. Both ends rise out of the water, with a much
// stronger rocker at the bow to keep the nose above a short wave.
export const rocker=(z:number)=>.164*smooth(.504,1.236,-z)**2+.039*smooth(.59,1.061,z)**2
const stations=[
  [-1.226,.012,.019],[-1.217,.055,.028],[-1.181,.113,.042],[-1.112,.18,.054],
  [-1.02,.239,.068],[-.872,.291,.078],[-.714,.326,.086],[-.55,.347,.091],
  [-.34,.362,.096],[-.12,.372,.099],[.14,.371,.098],[.37,.36,.096],
  [.59,.339,.093],[.762,.316,.091],[.915,.287,.089],[.985,.258,.084],
  [1.024,.219,.078],[1.039,.168,.068],[1.045,.01,.047]
]
const grip=0x213640,black=0x0d2029,white=0xfff9d9
const ring=24
const expo=(v:number,k:number)=>Math.sign(v)*Math.abs(v)**k
type Paint=Pick<Materials,'solid'|'detail'>

/** Closed cross sections, indexed along the board. Normals follow the
 * shoulders and rise at the tip instead of shading each band separately. */
export function skimmer(m:Paint,dock:Dock){
  const root=new T.Group()
  const shell=new Batch(m.detail),pad=new Batch(m.solid)
  const {colour,trim}=dock
  const stripe=tint(white,colour,.184)
  const points=stations.map(([z,w,r])=>Array.from({length:ring},(_,i)=>{
    const a=TAU*i/ring
    return new T.Vector3(w*expo(sin(a),.722),rocker(z)+r*(expo(cos(a),.458)-1),z)
  }))
  const last=stations.length-1
  const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3()
  for(let j=0;j<=last;j++)for(let i=0;i<ring;i++){
    const p=points[j][i],side=min(i,ring-i)
    a.subVectors(points[min(last,j+1)][i],points[max(0,j-1)][i])
    b.subVectors(points[j][(i+1)%ring],points[j][(i+ring-1)%ring])
    n.crossVectors(a,b).normalize()
    let color:number|T.Color=side>=8?trim:side===7?black:side===5?white:colour
    if(side<4&&j>4&&j<14)color=stripe
    if(side>=8&&j<4)color=white
    const id=shell.vertex(p.x,p.y,p.z,n.x,n.y,n.z,color)
    const next=i===ring-1?id-i:id+1
    if(j)shell.idx.push(id-ring,id,next,id-ring,next,next-ring)
  }
  for(let i=1;i<ring-1;i++){
    const end=last*ring
    shell.idx.push(0,i,i+1,end,end+i+1,end+i)
  }
  // Two cut traction pads with a central carry slot. The grooves remain
  // parallel to the feet as the board banks and the hips turn.
  for(const s of [-1,1]){
    for(let k=0;k<24;k++){
      const z=-.572+k*.057
      const w=.259-.096*smooth(.32,.79,abs(z))
      const cut=.024+.047*(1-smooth(.05,.158,abs(z-.038)))
      const y=rocker(z)+.0106
      const dx=s*(w-cut)*.5
      const colour=k===0||k===23?trim:k%3===0?0x324750:grip
      pad.box(s*cut+dx,y-.012,z,w-cut,.023,.054,colour)
      pad.plane(s*cut+dx,y+.0007,z+.022,w-cut,.003,0x52646a)
    }
    pad.box(.055*s,-.001,.042,.011,.038,.177,black)
    pad.box(.058*s,.019,.042,.008,.01,.174,0xc2cebc)
    // Side fins, pinstripes and rear reflectors.
    shell.tube([s*.18,-.138,.718],[s*.218,-.349,.896],.032,trim,8,.012)
    shell.tube([s*.18,-.138,.827],[s*.218,-.349,.896],.037,trim,8,.013)
    shell.box(.133*s,-.033,1.036,.125,.025,.012,0xf95737)
    for(const z of [-.48,-.113,.17,.58]){
      shell.tube([.294*s,-.037,z],[.294*s,rocker(z)-.005,z],.014,0xc6ccc2,7)
    }
  }
  for(let k=0;k<4;k++){
    const z=-.98+.07*k,r=.084+.024*k
    pad.quad([0,rocker(z)+.008,z],[-r,rocker(z+.08)+.008,z+.08],
      [0,rocker(z+.028)+.008,z+.028],[r,rocker(z+.08)+.008,z+.08],k===1?trim:white)
  }
  pad.box(0,.009,.04,.079,.007,.159,0x0f1a24)
  for(let i=-1;i<=1;i++)pad.box(i*.021,.015,.04,.012,.005,.12,0x586c72)
  pad.box(0,.051,.835,.312,.066,.061,black,trim)
  pad.box(0,.073,.865,.294,.012,.007,0xb7d8dd)
  // Enclosed impeller and protective ribs under the tail.
  shell.tube([0,-.164,.17],[0,-.164,.974],.106,shade(trim,.6),16,.135)
  shell.tube([0,-.164,.963],[0,-.164,1.028],.139,0x778889,16,.126)
  shell.tube([0,-.164,1.028],[0,-.164,1.036],.106,black,16)
  for(const k of [-2,-1,0,1,2]){
    const y=-.164+.035*k
    shell.tube([-.096,y,1.04],[.096,y,1.04],.0054,0x889999,5)
  }
  shell.finish(root,{name:'Skimmer shell'})
  pad.finish(root,{name:'Traction pads'})
  return root
}
