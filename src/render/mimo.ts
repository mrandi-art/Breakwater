import {cos,PI,sin,TAU} from '../core/math'
import type {Batch,XYZ} from './mesh'
import {accent,bezel,optic} from './vehicle-shape'
import type {Sections,Shape} from './vehicle-shape'

type Face=Pick<Sections,'body'|'trim'|'metal'|'lights'|'tail'>
const black=0x131d25,slate=0x3b4851,cream=0xfff2ce,mint=0x60edcd
const glass=0xb4dcec,frost=0xf5fffa,red=0xe22032,apricot=0xffae42

// The vertical lamp shares its curved outline with the dark seal.
function capsule(b:Batch,x:number,y:number,z:number,r:number,tint:number,depth:number){
  const first=b.vertex(x,y,z,0,0,1,tint)
  const rim:XYZ[]=[]
  for(const side of [1,-1])for(let i=0;i<=10;i++){
    const angle=PI*i/10
    rim.push([x+side*cos(angle)*r,y+side*(.058+sin(angle)*r),z])
  }
  for(const p of rim)b.vertex(...p,0,0,1,tint)
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length
    b.idx.push(first,first+1+i,first+1+j)
    const a=rim[i],c=rim[j]
    b.quad([a[0],a[1],z-depth],[c[0],c[1],z-depth],c,a,tint)
  }
}

// Local positive Z points outward on both the bonnet and liftgate.
export function mimo(q:Face,s:Shape,rear:boolean,tier=0){
  const {trim,metal,lights,tail}=q
  const {W,H}=s
  if(rear){
    const y=s.tail+.066
    if(!tier){
      bezel(trim,0,H-.05,.039,.323,.058,.027,black,.058)
      accent(metal,0,H-.043,.043,.265,.023,cream)
      // Thin seams down to the bumper, on either side of the lift handle.
      const bottom=H-.427
      accent(trim,0,bottom,.007,.632,.008,slate)
      for(const d of [-1,1]){
        const radius=.072
        accent(trim,d*.388,H-.19,.007,.008,.331,slate)
        for(let i=0;i<6;i++){
          const curve=(a:number):XYZ=>[d*(.316+sin(a)*radius),bottom+radius*(1-cos(a)),.003]
          trim.tube(curve(i*PI/12),curve((i+1)*PI/12),.005,slate,5,.005,false)
        }
      }
    }else{
      trim.panel(0,H-.054,.034,.31,.052,black)
      trim.panel(0,s.tail-.067,.048,.476,.228,black)
      metal.panel(0,s.tail-.067,.053,.412,.186,cream)
    }
    for(const d of [-1,1]){
      const x=d*(W-.201)
      if(tier===2){
        tail.panel(x,y,.058,.139,.26,red)
        continue
      }
      if(tier){
        trim.panel(x,y,.029,.183,.292,black)
        tail.panel(x,y,.061,.151,.246,red)
      }else{
        capsule(trim,x,y,.028,.094,black,.056)
        capsule(tail,x,y,.058,.077,0xb41632,.031)
        for(const p of [y-.026,y+.062]){
          optic(tail,x,p,.061,.046,red,20)
          optic(tail,x,p,.066,.038,0xff5840,20,.028)
          optic(tail,x,p,.069,.022,0xff8d6e,16)
        }
      }
      accent(metal,x,y-.091,.07,.087,.027,frost)
      accent(tail,x,s.bumper+.012,.085,.127,.029,red)
    }
    return
  }
  const y=H-.222
  // The upper intake has a pair of inset slots and a split enamel button.
  if(!tier){
    bezel(trim,0,y-.089,.055,.714,.119,.055,black,.065)
    for(const d of [-1,1]){
      for(const dy of [-.017,.017])accent(metal,d*.198,y-.089+dy,.059,.224,.009,slate)
      bezel(trim,d*.576,s.bumper,.086,.15,.073,.031,black,.043)
      accent(lights,d*.576,s.bumper+.003,.092,.093,.03,apricot)
    }
    optic(metal,0,y-.089,.077,.07,cream,20)
    optic(trim,0,y-.089,.079,.056,slate,20)
    for(const d of [-1,1])accent(metal,d*.019,y-.089,.083,.014,.061,mint,-d*.28)
  }else{
    trim.panel(0,y-.089,.054,.705,.112,black)
    metal.panel(0,y-.089,.077,.106,.106,cream)
  }
  for(const d of [-1,1]){
    const x=d*(W-.256)
    if(tier===2){
      optic(lights,x,y,.061,.115,glass,8)
      continue
    }
    const n=tier?12:32
    if(!tier){
      // Roll the bodywork over the back of the lamp. The driver sees
      // painted eyebrows above the bonnet rather than an exposed socket.
      const edge=(angle:number,r:number,z:number):XYZ=>[x+cos(angle)*r,y+sin(angle)*r,z]
      for(let i=0;i<n;i++){
        const a=TAU*i/n,b=TAU*(i+1)/n
        q.body.quad(edge(a,.128,-.156),edge(b,.128,-.156),edge(b,.162,-.044),edge(a,.162,-.044),0xffffff)
        q.body.quad(edge(a,.162,-.044),edge(b,.162,-.044),edge(b,.156,.033),edge(a,.156,.033),0xffffff)
      }
    }
    optic(trim,x,y,.034,.155,black,n)
    optic(metal,x,y,.049,.139,cream,n,tier?0:.113,.012)
    optic(lights,x,y,.059,.112,glass,n)
    if(tier)continue
    optic(lights,x,y,.074,.104,frost,24,.086,.013)
    optic(lights,x,y,.071,.062,0x8cbbcd,20)
    optic(lights,x,y,.075,.042,frost,20)
    accent(lights,x,y+.018,.078,.115,.01,frost)
    accent(lights,x+d*.086,y-.05,.077,.042,.023,apricot,d*1.07)
  }
}
