import * as T from 'three'
import {PI} from '../core/math'
import type {Building} from '../world/city'
import {awning,ceiling,columns,door,entryWidth,posts,suiteCeiling,suiteWidth,suiteY} from '../world/orla'
import {Batch,shade} from './mesh'
import type {Materials} from './materials'
import {berry,brass,bright,coral,deep,jade,rosette,sign,turquoise} from './orla-art'

const both=[-1,1]
const stone=0xe3d8c2,shadow=0x244951

// Retain the city lot and its full-height silhouette. The ground floor is
// open in the distant batch as well, so its facade never seals the entrance.
export function tower(root:T.Group,b:Building,m:Materials,glow:T.Material,signs:T.Material){
  const wall=new Batch(m.solid),glass=new Batch(m.buildingGlass),light=new Batch(glow),art=new Batch(signs)
  const {w:depth,d:width,h}=b
  const step=(h-ceiling)/(b.storeys-1)
  const distant=new Batch(m.buildingGlass)
  const half=(width-suiteWidth)/2
  // Recess the structural slab so the parquet never shares its depth.
  wall.box(0,(suiteY+ceiling-.075)/2,-depth/2,width,suiteY-ceiling-.075,depth,shadow,stone)
  wall.box(0,(h+suiteCeiling)/2,-depth/2,width,h-suiteCeiling,depth,stone)
  wall.box(0,(suiteCeiling+suiteY)/2,-(depth+16)/2,suiteWidth,suiteCeiling-suiteY,depth-16,shadow,stone)
  for(const s of both)wall.box(s*(suiteWidth+half)/2,(suiteCeiling+suiteY)/2,-depth/2,half,suiteCeiling-suiteY,depth,stone)
  wall.box(0,ceiling/2,-(depth+16)/2,26,ceiling,depth-16,deep)
  for(const side of both){
    wall.box(side*(width+26)/4,ceiling/2,-depth/2,(width-26)/2,ceiling,depth,deep,jade)
    for(let i=0;i<3;i++){
      const x=side*(15.22+i*3.76)
      wall.box(x,2.59,.05,3.38,4.63,.29,brass)
      glass.panel(x,2.59,.205,3.18,4.39,shadow)
      wall.panel(x,3.5,.21,3.35,.077,brass)
      wall.panel(x,2.54,.215,.109,4.55,deep)
    }
  }
  for(const k of [0,1,2,3]){
    const run=k%2?depth:width,bays=k%2?9:12,dx=run/bays,origin=k===1?width/2:k===3?-width/2:0
    for(const batch of [wall,glass,light])batch.frame(origin,0,k===0?0:k===2?-depth:-depth/2,k*PI/2)
    for(let j=1;j<b.storeys;j++){
      const y=ceiling+step*(j-.5)
      for(let i=0;i<bays;i++){
        const x=(i+.5)*dx-run/2
        const pane=k===0&&j>=17&&j<=18&&i>=3&&i<9?distant:glass
        pane.panel(x,y,.049,dx-.21,step-.58,(i+j)%3?0x214453:0x184553)
      }
      wall.panel(0,y-step*.43,.095,run,.45,j%5===0?brass:stone)
    }
    for(let i=0;i<=bays;i++){
      const x=i*dx-run/2
      if(k===0&&i===6){
        for(const [bottom,top] of [[ceiling,suiteY],[suiteCeiling,h]]){
          wall.box(x,(bottom+top)/2,.157,.456,top-bottom,.39,stone)
          wall.panel(x,(bottom+top)/2,.36,.155,top-bottom,brass)
        }
        continue
      }
      wall.box(x,(h+ceiling)/2,.157,i%3?.192:.456,h-ceiling,.39,stone)
      if(i%3===0)wall.panel(x,(h+ceiling)/2,.36,.155,h-ceiling,brass)
    }
    for(const y of [5.41,h-.43]){
      wall.box(0,y,.18,run+.78,.71,.77,deep,jade)
      light.panel(0,y-.27,.576,run+.78,.085,turquoise)
      wall.box(0,y+.349,.18,run+.85,.093,.82,brass)
    }
  }
  for(const q of [wall,light])q.frame()
  // Tapered piers and twin illuminated blades above the cornice.
  for(const s of both){
    for(let i=0;i<3;i++){
      const x=s*(5.6+i*.47),height=h-5.18-1.01*i
      wall.box(x,5.18+height/2,.56,.38,height,.79,deep,jade)
      light.panel(x,5.18+height/2,.969,.084,height,i?bright:turquoise)
    }
    const x=s*5.95
    wall.box(x,11.47,2.14,.72,11.83,3.01,deep,jade)
    wall.box(x,11.47,3.62,.83,11.69,.22,brass)
    light.box(x,11.47,3.74,.29,11.5,.046,coral)
    for(const facing of both)for(let i=0;i<4;i++){
      sign(art,7,x+facing*.374,15.34-i*2.58,2.14,2.63,2.56,PI*.5*facing,i)
    }
    for(const y of [5.6,6.06,16.87,17.23]){
      wall.box(x,y,2.12,.91,.149,3.34,brass)
      light.box(x,y+.114,2.12,.88,.072,3.28,bright)
    }
  }
  wall.box(0,8.98,.52,10.89,6.27,.94,deep)
  for(let i=-10;i<=10;i++)wall.panel(i*.49,8.98,1.01,.057,6.22,brass)
  rosette(light,0,8.67,1.12,2.96,bright)
  sign(art,1,0,7.22,1.096,9.43,1.63)
  wall.box(0,h+.078,-depth/2,width+.43,.49,depth+.43,stone)
  wall.finish(root,{name:'Orla · tower'})
  glass.finish(root,{name:'Orla · rooms',cast:false})
  light.finish(root,{name:'Orla · neon',cast:false,receive:false})
  art.finish(root,{name:'Orla · blades',cast:false,receive:false})
  return distant.finish(root,{name:'Orla · distant suite glazing',cast:false})!
}

export function forecourt(root:T.Group,m:Materials,glow:T.Material,signs:T.Material){
  const wall=new Batch(m.solid),light=new Batch(glow),art=new Batch(signs)
  const pane=new Batch(new T.MeshPhongMaterial({color:0x7eb6bc,shininess:80,specular:0xd8dbd5,
    transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide}))
  for(const s of both){
    const first=entryWidth*.5,dx=(13-first)/6
    for(let i=0;i<=6;i++){
      const x=s*(first+i*dx)
      wall.box(x,2.68,-.103,.145,5.12,.273,deep,brass)
      wall.panel(x,2.68,.04,.072,4.96,bright)
      if(i===6)continue
      const center=x+s*dx*.5
      pane.panel(center,2.41,-.09,dx,3.82,0xffffff)
      wall.box(center,.349,-.071,dx,.392,.36,jade)
      for(const y of [1.24,1.36])wall.box(center,y,-.088,dx,.031,.042,brass)
      rosette(light,center,1.61,-.045,.209,bright)
      if(i===0){
        // The sliding leaves are parked over the two fixed sidelights.
        wall.box(center,3.52,.091,dx,.128,.13,brass)
        wall.box(x+s*.106,1.85,.096,.066,3.36,.13,brass)
        wall.box(x+s*.246,1.42,.188,.044,.9,.072,bright)
      }
    }
    wall.box(s*first,2.833,.117,.205,.63,.201,brass)
    light.box(s*first,2.833,.228,.162,.516,.116,bright)
    wall.box(s*(13+first)*.5,4.76,-.086,13-first,1.13,.35,jade)
  }
  wall.box(0,4.49,-.065,entryWidth,1.86,.37,deep)
  wall.box(0,4.2,0,26,.15,.66,brass)
  // Cantilever over the kerb. The column line stays clear of sidewalk traffic.
  wall.box(0,4.38,5.08,11,.64,awning.w,deep)
  wall.box(0,4.75,5.08,11.23,.135,awning.w+.16,brass)
  light.box(0,4.671,5.08,11.085,.063,awning.w+.062,turquoise)
  light.box(0,4.132,5.08,11.085,.051,awning.w+.062,bright)
  for(const p of columns){
    const x=p.z-door.z,z=door.x-p.x
    wall.tube([x,.165,z],[x,4.12,z],.303,jade,12)
    for(const y of [.32,1.01,3.38,3.87]){
      wall.tube([x,y-.085,z],[x,y+.086,z],.338,brass,12)
      light.tube([x,y+.081,z],[x,y+.143,z],.326,bright,12)
    }
  }
  for(const p of posts){
    const x=p.z-door.z,z=door.x-p.x
    wall.tube([x,.174,z],[x,1.24,z],.142,deep,12)
    light.tube([x,1.02,z],[x,1.17,z],.146,bright,12)
    wall.tube([x,1.182,z],[x,1.265,z],.149,brass,12)
  }
  wall.plane(0,.175,2.642,3.46,5.381,berry)
  for(const s of both)for(const d of [1.45,1.61])wall.plane(d*s,.18,2.661,.053,5.35,brass)
  for(let i=-11;i<=11;i++)wall.box(.43*i,4.039,5.02,.172,.084,10.12,shade(brass,.63))
  for(const x of [-3.74,-1.74,1.74,3.74])for(const z of [1.27,3.85,6.43,9.01]){
    wall.tube([x,3.94,z],[x,4.056,z],.266,brass,10)
    light.tube([x,3.92,z],[x,3.946,z],.206,bright,10)
  }
  wall.box(0,4.55,10.24,8.45,1.32,.18,brass)
  sign(art,0,0,4.55,10.341,8.29,1.18)
  sign(art,6,0,3.805,.164,3.43,.419)
  sign(art,5,0,3.805,-.26,3.43,.412,PI)
  for(const s of both){
    wall.box(s*5.523,4.38,5.17,.089,.931,6.13,brass)
    sign(art,0,s*5.576,4.38,5.17,6.02,.83,s*PI*.5)
  }
  wall.finish(root,{name:'Orla · sheltered drop-off'})
  pane.finish(root,{name:'Orla · sidelights',cast:false})
  light.finish(root,{name:'Orla · porch lighting',cast:false,receive:false})
  art.finish(root,{name:'Orla · street signs',cast:false,receive:false})
}
