import { floor, max, min, Random, round } from '../core/math'
import { STORE_NAMES } from '../world/city'
import type { Building } from '../world/city'
import { Batch, shade, tint } from './mesh'
import { overhang } from './facades'
import { windowBox } from './planters'
import { shopIndex, shops } from './shop-art'
import type { ShopWindows } from './shop-windows'

const ivory=0xfff4de, bronze=0x403328

export function signLetters(sign:Batch,id:number,x:number,y:number,z:number,w:number,h:number,color:number){
  const u=(id%4)/4, v=1-floor(id/4)/8
  sign.panel(x,y,z,w,h,color,u+.0085,v-.122,u+.2415,v-.003)
}

/** One shared measurement for the glass, the clear aisle, both jambs and
 * the shade above each bay. Widths and offsets are local to the facade. */
export function shopPlan(b:Building,span:number){
  const tenant=shopIndex[b.sign],shop=shops[tenant]
  const width=span-1.48
  const bays=max(3,round(width/(b.style==='tower'?5.2:4.4)))
  const bay=width/bays
  const entrance=floor(bays/2)-(bays%2===0&&b.seed%2?1:0)
  const door=(entrance+.5-bays/2)*bay
  const canopy=b.style==='tower'||shop.type==='music'||shop.type==='hotel'
  return {tenant,shop,width,bays,bay,entrance,door,canopy}
}
type Plan=ReturnType<typeof shopPlan>
interface FrontBatches {body:Batch;trim:Batch;signs:Batch;glass:ShopWindows;fabric:Batch}

// Extrude only the three visible faces of a jamb. Their sides reveal the
// depth of the opening in the long grazing views down the pavement.
function jamb(body:Batch,x:number,w:number,top:number,z:number,color:number){
  body.panel(x,(top+.15)*.5,z,w,top-.15,shade(color,.56),0,0,1,1,color)
  if(body.panelBoxes)return
  for(const s of [-1,1]){
    const a=x+w*.5*s,l=s>0?z:.05,r=s>0?.05:z
    body.quad([a,.15,l],[a,.15,r],[a,top,r],[a,top,l],shade(color,.61))
  }
}

function entrance({body,trim,signs}:FrontBatches,b:Building,p:Plan){
  const {door:x,bay,shop,tenant}=p
  const {ink,metal}=shop
  const w=shop.type==='hotel'?2.65:2.18
  const top=2.72
  body.box(x,.202,.183,w+.23,.088,.34,0xc6bfb0)
  trim.panel(x,.341,.124,w,.2,ink)
  trim.panel(x,.426,.131,w,.027,metal)
  trim.box(x,top,.142,w+.23,.151,.151,ink)
  jamb(trim,x,.097,top,.187,ink)
  for(const s of [-1,1]){
    jamb(trim,x+s*(w/2+.043),.139,top,.226,ink)
    trim.panel(x+s*w*.5,1.47,.232,.022,2.38,metal)
    const pull=x+s*.162
    if(!trim.panelBoxes){
      for(const y of [1.096,1.742])trim.box(pull,y,.18,.047,.046,.21,bronze)
    }
    trim.box(pull,1.418,.296,.045,.741,.055,metal)
  }
  // A narrow painted transom also stops lettering disappearing against sky glare.
  body.panel(x,2.37,.198,w-.05,.396,ink)
  signLetters(signs,STORE_NAMES.length+tenant,x,2.37,.206,w-.24,.391,ivory)
  const size=min(bay-.07,5.21)
  const z=p.canopy?2.16:1.61
  const face=shade(ink,.56)
  overhang(body,x,3.298,size,.833,z,face)
  body.panel(x,3.296,z+.012,size-.15,.703,ink)
  for(const y of [2.929,3.658])trim.panel(x,y,z+.017,size-.08,.03,metal)
  signLetters(signs,b.sign,x,3.328,z+.027,min(size-.32,3.78),.748,ivory)
  if(!body.panelBoxes){
    for(const s of [-1,1]){
      const dx=x+s*(size*.5-.13)
      trim.box(dx,3.299,z+.024,.044,.686,.046,metal)
      const lamp=x+s*size*.337
      trim.box(lamp,2.873,z*.56,.61,.036,.156,bronze)
      // Small opaque texel in the shared sign atlas lights the recessed lens.
      const left=lamp-.264,right=lamp+.264,back=z*.56-.054,front=back+.108
      signs.quad([left,2.85,back],[right,2.85,back],[right,2.85,front],[left,2.85,front],
        ivory,.004,.992,.004,.992)
    }
  }
}

function shadeCloth({fabric,trim}:FrontBatches,x:number,width:number,d:number,tenant:number){
  const a=x-width/2,b=x+width/2
  const u=tenant%2*.5+.002,v=1-floor(tenant/2)*.25-.002
  const high=3.785,low=3.071
  const cloth=0xffffff
  // The upper surface, bend and hanging valance share a continuous pattern.
  const bend=d*.73
  fabric.quad([a,low+.271,bend],[b,low+.271,bend],[b,high,.13],[a,high,.13],cloth,u,v-.126,u+.496,v)
  fabric.quad([a,low,d],[b,low,d],[b,low+.271,bend],[a,low+.271,bend],cloth,u,v-.193,u+.496,v-.126)
  fabric.panel(x,low-.181,d,width,.364,cloth,u,v-.247,u+.496,v-.193)
  if(!trim.panelBoxes){
    for(const e of [a+.055,b-.055]){
      trim.tube([e,2.545,.069],[e,low-.031,d-.05],.021,bronze,4,.021,false)
      trim.tube([e,high,.157],[e,low+.014,d-.052],.023,bronze,4,.023,false)
    }
  }
  trim.panel(x,low+.026,d-.041,width,.072,bronze)
}

function wing(batch:FrontBatches,b:Building,p:Plan,start:number,count:number,r:Random){
  const {body,trim}=batch
  const {width,bay,shop,canopy}=p
  const length=count*bay
  const x=(start+count*.5)*bay-width/2
  const paint=b.style==='brick'?0x574235:shop.ink
  body.box(x,.34,.143,length,.403,.268,shade(paint,.33),paint)
  trim.panel(x,.536,.287,length,.033,shop.metal)
  trim.box(x,2.812,.136,length,.087,.122,paint)
  if(canopy){
    const d=shop.type==='hotel'?1.49:1.06
    overhang(body,x,3.204,length-.08,.297,d,paint)
    trim.panel(x,3.229,d+.012,length-.138,.05,shop.metal)
    if(shop.type==='hotel')trim.panel(x,3.153,d+.016,length-.39,.026,ivory)
  }else{
    const sections=Math.ceil(count/(shop.type==='surf'?1:2))
    const size=length/sections
    const d=shop.type==='surf'?1.42:r.range(1.82,2.28)
    for(let i=0;i<sections;i++){
      shadeCloth(batch,x+((i+.5)-sections/2)*size,size-.136,d,p.tenant)
    }
  }
}

export function storefront(batch:FrontBatches,b:Building,span:number,main:boolean){
  const {body,trim,glass}=batch
  const plan=shopPlan(b,span)
  const {tenant,shop,bays,width,bay,door}=plan
  const r=new Random(b.seed+(main?317:371))
  glass.front(width,door,tenant,r.next())
  const paint=b.style==='brick'?0x714b39:b.style==='tower'?b.trim:ivory
  const frame=tint(shop.ink,0x191b1c,.61)
  body.box(0,3.717,.141,width+.2,.478,.26,shop.ink)
  trim.panel(0,3.934,.285,width+.145,.051,shop.metal)
  for(let i=0;i<=bays;i++){
    const x=(i-bays/2)*bay
    const entranceSide=i===plan.entrance||i===plan.entrance+1
    const pier=entranceSide||!i||i===bays||b.style==='brick'&&i%2===0
    jamb(body,x,pier?.292:.121,3.86,pier?.358:.255,pier?paint:shop.ink)
    if(pier)trim.panel(x,1.94,.365,.052,3.38,shop.metal)
    if(i===bays||i===plan.entrance)continue
    const center=x+bay*.5
    trim.box(center,1.99,.131,.052,2.954,.079,frame)
    if(main&&(i===0||i===bays-1)&&(shop.type==='gelato'||r.chance(.81))){
      windowBox(body,r.fork(),center,min(2.36,bay-.81),paint,body.panelBoxes)
    }
  }
  wing(batch,b,plan,0,plan.entrance,r)
  wing(batch,b,plan,plan.entrance+1,bays-1-plan.entrance,r)
  entrance(batch,b,plan)
}
