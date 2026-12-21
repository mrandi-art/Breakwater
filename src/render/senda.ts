import { accent, bezel, optic } from './vehicle-shape'
import type { XYZ } from './mesh'
import type { Sections, Shape } from './vehicle-shape'

type Face=Pick<Sections,'body'|'trim'|'metal'|'lights'|'tail'>
const black=0x181d25,mesh=0x303844,steel=0x88959f,silver=0xd2d7df
const blue=0x2d69ae,ice=0xccedff,white=0xfffbef,amber=0xff9f24,red=0xe91c39

// Two tapered lamp blades turn upwards at the outer corners. The return
// blade is also the running light on the sides of the front bumper.
export function senda(q:Face,s:Shape,rear:boolean,tier=0){
  const {trim,metal,lights,tail}=q
  const {W,H,bumper}=s
  const y=rear?s.tail+.027:H-.222
  if(rear){
    if(tier)metal.panel(0,s.tail-.067,.052,.409,.187,white)
    else{
      bezel(metal,0,s.tail+.076,.047,.675,.034,.015,silver,.07)
      bezel(trim,0,s.tail+.073,.052,.461,.017,.005,mesh)
      accent(trim,0,bumper-.093,.089,.961,.066,black)
      accent(metal,0,bumper-.087,.091,.841,.01,steel)
    }
  }else{
    if(!tier){
      // The grille opens out towards the kerb. Place each row on the
      // same sloped plane, below the enamel badge and above the splitter.
      bezel(trim,0,y,.034,.913,.115,.053,black,.078)
      const upper=y-.11,lower=y-.366
      trim.quad([-.55,lower,.112],[.55,lower,.112],[.394,upper,.066],[-.394,upper,.066],black)
      for(const d of [-1,1]){
        const a:XYZ=[d*.55,lower,.112],b:XYZ=[d*.394,upper,.066]
        const c:XYZ=[d*.439,upper,-.021],e:XYZ=[d*.579,lower,.023]
        if(d>0)trim.quad(a,e,c,b,mesh)
        else trim.quad(b,c,e,a,mesh)
      }
      for(let j=0;j<8;j++){
        const t=(j+.5)/8
        accent(metal,0,upper-.256*t,.069+.046*t,.732+.314*t,.008,mesh)
      }
      accent(metal,0,lower,.115,1.093,.013,silver)
      optic(metal,0,y,.053,.063,silver,24)
      optic(trim,0,y,.056,.05,blue,20)
      for(const d of [-1,1])accent(metal,d*.014,y+d*.011,.059,.051,.014,white,-.42)
    }else{
      trim.panel(0,y,.034,.853,.08,black)
      trim.panel(0,y-.238,.098,.947,.256,black)
    }
  }
  for(const d of [-1,1]){
    if(rear){
      const x=d*(W-.378)
      if(!tier){
        bezel(trim,x,y,.038,.462,.134,.044,0x461426,.119,d*.13)
        bezel(trim,d*(W-.162),y+.005,.033,.127,.189,.026,0x461426,.122,d*.17)
      }
      accent(tail,x,y,.059,.413,.068,red,d*.13)
      accent(tail,d*(W-.166),y+.007,.061,.08,.141,red,d*.17)
      if(tier!==2){
        accent(tail,x,y+.027,.063,.413,.016,0xff724e,d*.13)
        accent(lights,x+d*.075,y-.033,.064,.194,.023,white,d*.13)
        accent(tail,d*.637,bumper-.054,.096,.126,.032,red,d*.04)
        if(!tier)accent(lights,d*(W-.161),y-.042,.065,.076,.027,amber)
      }
    }else{
      const x=d*(W-.262)
      if(!tier){
        bezel(trim,x-d*.025,y,.038,.465,.132,.044,black,.103,d*.157)
        bezel(metal,x-d*.028,y,.041,.428,.111,.033,steel,.035,d*.157)
        bezel(trim,d*.638,y-.194,.046,.18,.147,.042,mesh,.091,d*.25)
        accent(lights,d*.634,y-.187,.053,.128,.022,white,d*.21)
        accent(lights,d*.696,y-.153,.054,.024,.064,ice,d*.21)
      }
      accent(lights,x-d*.019,y,.058,.386,.066,ice,d*.157)
      if(tier===2)continue
      accent(lights,x-d*.021,y+.031,.061,.39,.016,white,d*.157)
      accent(lights,x+d*.171,y+.041,.064,.021,.052,amber)
      if(!tier){
        optic(lights,x,y,.064,.044,0x3a4a60,16)
        optic(lights,x,y,.066,.036,ice,16)
        optic(lights,x,y,.068,.025,white,14)
        for(let i=0;i<4;i++)accent(lights,x-d*(.079+i*.032),y-.017-i*.005,.065,.017,.041,white,d*.26)
      }
    }
  }
}
