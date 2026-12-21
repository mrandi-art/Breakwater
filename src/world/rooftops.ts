import type {Building,City} from './city'
import {family,masses} from './districts'

/** Use the same setbacks as the facade meshes. Ground-level traffic still
 * sees exactly the original lot. The top of each slab can carry a pilot
 * and skids. Raised plant, masts and water tanks need their own clearance. */
export function installBuilding(city:City,b:Building){
  const style=family(b)
  const {x,z,w,d,h}=b
  if(b.style==='villa'||style==='exchange'||style==='northlight'){
    // Pitched tiles, arched monitors and sawtooth glazing have no flat deck.
    city.solid({x,z,w,d,top:h+.4,type:'wall'})
    return
  }
  const levels=masses(b)
  const m=levels[levels.length-1]
  for(const level of levels){
    const {x,z,w,d,bottom}=level
    city.solid({x,z,w,d,bottom:bottom||undefined,top:level.top+(level.radius?.53:.19),deck:true,type:'wall'})
  }
  // Architectural details use metres along the facade (u) and towards
  // the street (v). Heights here are relative to the final storey.
  const span=m.d,depth=m.w,hand=b.seed%2?1:-1
  function box(u:number,v:number,width:number,length:number,top:number,deck=false,bottom=.18){
    city.solid({x:m.x+b.face*v,z:m.z-b.face*u,w:length,d:width,
      bottom:h+bottom,top:h+top,type:'wall',deck})
  }
  switch(style){
    case 'picture-house':
      box(0,depth/2-1.22,Math.min(9.6,span*.46)*1.55,2.7,4.84)
      break
    case 'ocean-liner':
      box(0,0,span*.69,depth*.59,1.79,true,.52)
      for(const side of [-1,1])box(side*span*.114,0,2.08,2.08,3.37,false,1.78)
      break
    case 'needle':{
      const size=3+b.seed%4
      box(0,0,span*.83,depth*.7,size+.42,true)
      box(hand*span*.28,0,span*.19,depth*.32,size+2.54,false,size+.18)
      box(hand*span*.28,0,.48,.48,size+10.4,false,size+2.4)
      break
    }
    case 'terraces':
      box(hand*span*.1,0,span*.64,depth*.67,2.66,true)
      break
    case 'foundry':
      box(span*.259*hand,-depth*.17,4.18,4.18,5.98)
      box(-span*.259*hand,-depth*.33,1.72,1.84,4.75)
      break
    case 'port-office':
      box(span*.18*hand,depth*.22,span*.47+1.86,depth*.46+1.6,4.12,true)
      box(span*.18*hand,depth*.22,2.1,.3,8.28,false,3.98)
      break
    case 'veranda':
      box(0,0,span*.77,depth*.64,2.925)
      for(const side of [-1,1])box(side*span*.23,depth*.4,4.39,.88,2.27)
      break
    case 'flutes':
      for(let i=-2;i<=2;i++){
        const n=Math.abs(i)
        box(i*span*.166,0,span*.163,depth*(.69-.12*n),2.53+(2-n)*1.24,true)
      }
  }
  if(style==='picture-house'||style==='foundry'||style==='terraces'||style==='port-office')
    box(-span*.263*hand,-depth*.186,3.86,3.14,2.14)
}
