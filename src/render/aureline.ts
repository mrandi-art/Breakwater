import {PI} from '../core/math'
import {accent,bezel} from './vehicle-shape'
import type {Sections,Shape} from './vehicle-shape'

const piano=0x12131c,nickel=0xc8c4bc,gold=0xeec786,opal=0xe2f5ff
const claret=0x570c1b,ruby=0xd81d2b

// The same dimensions locate the grille, edge lights and three red fins
// in the detailed model and in both instanced batches.
type Face=Pick<Sections,'trim'|'metal'|'lights'|'tail'>
export function aureline(q:Face,s:Shape,rear:boolean,tier=0){
  const {W,H}=s
  const {trim,metal,lights,tail}=q
  if(rear){
    const y=s.tail+.021
    if(!tier){
      bezel(metal,0,H-.078,.017,1.698,.045,.014,nickel,.03)
      bezel(trim,0,H-.071,.022,.193,.049,.017,piano)
      accent(metal,0,H-.071,.025,.14,.011,gold)
    }else metal.panel(0,H-.078,.017,1.685,.032,nickel)
    for(const d of [-1,1]){
      const x=d*(W-.378)
      if(tier===2){
        tail.panel(x,y,.058,.424,.131,ruby)
        continue
      }
      if(!tier){
        bezel(metal,x,y-.022,.027,.488,.199,.026,nickel,.042)
        bezel(trim,x,y-.021,.039,.474,.18,.019,claret,.024)
      }else trim.panel(x,y-.022,.036,.484,.183,claret)
      for(const i of [-1,0,1]){
        const at=x+d*i*.134,h=.12+i*.022
        if(tier)tail.panel(at,y+.022-h*.25,.059,.09,h,ruby)
        else{
          bezel(tail,at,y+.022-h*.25,.058,.095,h,.013,ruby,.025)
          accent(tail,at-d*.022,y+.023-h*.25,.061,.017,h-.014,0xff6548)
          accent(tail,at+d*.023,y+.023-h*.25,.061,.009,h-.019,0xff413f)
        }
      }
      accent(tail,x,y+.051,.062,.423,.018,0xf83236)
      accent(metal,x-d*.147,y-.086,.061,.105,.026,opal)
      if(!tier)accent(tail,x,s.bumper+.009,.091,.234,.024,ruby)
    }
    return
  }
  const y=H-.222,cy=y-.052
  // Two banks of fluted vanes either side of a tapered, gilded spindle.
  if(!tier){
    bezel(metal,0,cy,.056,.881,.421,.054,nickel,.088)
    bezel(trim,0,cy,.062,.834,.376,.038,piano,.026)
    for(let i=-10;i<=10;i++){
      const x=.037*i,h=.344-.026*(i/10)**4
      const z=.081-.01*(i/10)**2
      metal.quad([x-.008,cy-h/2,z-.017],[x,cy-h/2,z],[x,cy+h/2,z],[x-.008,cy+h/2,z-.017],0x716e71)
      metal.quad([x,cy-h/2,z],[x+.008,cy-h/2,z-.017],[x+.008,cy+h/2,z-.017],[x,cy+h/2,z],0xdedbd6)
    }
    bezel(trim,0,cy,.086,.121,.164,.058,piano,.01)
    metal.quad([-.042,cy,.088],[0,cy-.07,.088],[.042,cy,.088],[0,cy+.071,.088],gold,0,0,1,1,opal)
    // A raised spine leads from the grille cap towards the windscreen.
    metal.tube([0,H-.009,-.092],[0,H+.041,-.383],.009,nickel,6,.006,false)
    metal.tube([0,H+.041,-.383],[0,H+.039,-1.446],.006,nickel,6,.003,false)
  }else{
    metal.panel(0,cy,.041,.892,.428,nickel)
    trim.panel(0,cy,.049,.832,.373,tier===2?0x66626a:piano)
    if(tier===1)for(let i=-7;i<=7;i++)metal.panel(.05*i,cy,.064,.021,.332,nickel)
    metal.panel(0,cy,.079,.067,.136,gold)
  }
  for(const d of [-1,1]){
    const x=d*(W-.333)
    if(tier===2){
      lights.panel(x,y,.065,.324,.108,opal)
      continue
    }
    if(!tier){
      bezel(metal,x,y,.035,.396,.201,.04,nickel,.06,d*.035)
      bezel(trim,x,y,.045,.368,.175,.034,piano,.029,d*.035)
    }else trim.panel(x,y,.037,.392,.19,piano)
    for(const k of [-1,1]){
      const p=x+k*.073
      if(tier)lights.panel(p,y,.068,.112,.079,opal)
      else{
        bezel(metal,p,y,.051,.134,.124,.058,0x888e99,.013)
        bezel(lights,p,y,.064,.105,.092,.043,0x98bacd,.014)
        accent(lights,p,y,.066,.086,.027,opal)
        accent(lights,p,y+.018,.066,.055,.007,0xffffff)
      }
    }
    accent(lights,x,y+.065,.061,.323,.017,opal,d*.034)
    accent(lights,x+d*.156,y,.06,.021,.108,0xffa034)
    accent(metal,x,y-.135,.032,.348,.016,nickel,d*.035)
    accent(lights,x,s.bumper+.009,.095,.189,.024,opal)
  }
}

// Fixed appointments sit behind the two working front seats. The glass
// partition has a centre sliding window and an inset walnut serving shelf.
export function lounge(q:Sections,s:Shape){
  const {cabin,trim,metal,lights,glass}=q
  const {H,roof,W,l}=s
  const wood=0x894631,hide=0xe7d0ae,saddle=0x633f34
  const z=l.back+.034,w=W-.166
  cabin.box(0,.638,z,2*w,.709,.093,saddle)
  trim.box(0,1.207,z,2*w-.056,.476,.052,piano)
  glass.box(0,1.224,z,1.151,.344,.059,0x11232f)
  for(const d of [-1,1]){
    cabin.box(.68*d,1.199,z,.161,.465,.079,hide)
    metal.box(.58*d,1.214,z,.012,.357,.068,gold)
    // Rear console, fluted quarter panels and arm pads for the two lounges.
    cabin.frame(d*(w-.065),.793,.796,-d*PI/2)
    cabin.box(0,-.182,0,3.14,.574,.137,saddle)
    bezel(cabin,0,.028,.088,3.065,.174,.035,wood,.027)
    accent(cabin,0,.088,.093,2.984,.009,gold)
    for(const at of [-.894,.885]){
      bezel(cabin,at,-.081,.141,.671,.105,.038,hide,.095)
      accent(cabin,at,-.082,.142,.572,.011,gold)
    }
    cabin.frame()
    // Paired reading lamps recessed into the headlining, with an inner
    // reflector and warm lens visible from the opposite side of the car.
    for(const at of [.117,1.716]){
      const x=d*.493,y=roof.peak-.067
      metal.tube([x,y+.025,at],[x,y-.012,at],.066,nickel,10,.053)
      lights.sphere(x,y-.016,at,.047,.017,.047,0xffdaa4,8)
    }
  }
  // Low inlaid rail and paired cup wells between each pair of armrests.
  for(const d of [-1,1]){
    const x=d*.673
    cabin.loft([[.312,.141,.48,x,.684],[.612,.148,.532,x,.684],[.684,.127,.51,x,.684]],saddle,12,.341)
    cabin.loft([[.683,.141,.51,x,.684],[.701,.145,.522,x,.684],[.716,.14,.51,x,.684]],wood,12,.344)
    lights.box(d*.549,.693,.684,.005,.009,.833,0xbd7b40)
    lights.box(d*.737,.913,.683,.008,.009,2.653,0xe49864)
    for(const at of [.39,.98]){
      metal.tube([x,.715,at],[x,.726,at],.059,gold,12)
      trim.tube([x,.726,at],[x,.728,at],.047,piano,12)
    }
  }
  metal.box(0,1.218,z,.015,.35,.068,nickel)
  cabin.box(0,.924,z+.095,1.45,.054,.207,wood)
  metal.box(0,.921,z+.201,1.447,.018,.012,gold)
  for(const d of [-1,1]){
    // The small forward bench faces the larger back seat.
    for(const b of [cabin,metal,trim])b.frame(0,0,d>0?2.031:-.507,d>0?0:PI)
    cabin.loft([[.296,.705,.243,0,-.121],[.49,.748,.312,0,-.119],[.537,.708,.284,0,-.136]],saddle,16,.21)
    for(const k of [-1,1]){
      const x=k*.373
      cabin.loft([[.495,.324,.268,x,-.122],[.565,.346,.291,x,-.12],[.594,.317,.24,x,-.126]],hide,12,.239)
      const h=d>0?1.138:.887
      cabin.loft([[.521,.342,.1,x,.089],[.725,.368,.125,x,.103],[h-.051,.324,.114,x,.162],[h,.302,.06,x,.149]],saddle,12,.259)
      for(let i=-2;i<=2;i++){
        const a=x+i*.105
        cabin.tube([a,.571,-.016],[a,h-.054,.043],.049,hide,7,.047)
      }
      if(d>0)cabin.loft([[h-.011,.146,.067,x,.159],[h+.045,.162,.092,x,.16],[h+.145,.137,.067,x,.172]],hide,12,.38)
      metal.tube([x-.283,h-.018,.087],[x+.283,h-.018,.087],.007,gold,6)
    }
    for(const b of [cabin,metal,trim])b.frame()
  }
  cabin.box(0,H+.004,(roof.end+2.205)*.5,w*2,.046,roof.end-2.205,piano)
}
