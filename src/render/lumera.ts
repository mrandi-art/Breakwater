import {accent,bezel,optic} from './vehicle-shape'
import type {Sections,Shape} from './vehicle-shape'

type Face=Pick<Sections,'body'|'trim'|'metal'|'lights'|'tail'>
const onyx=0x0f181e,slate=0x354852,alloy=0xacc0c6,ice=0xe9ffff
const teal=0x44d9dd,ruby=0xc5112b,red=0xff3e48

// The lower cooling mouth sits between two full-depth brake ducts.
// Lenses, the tail ribbon and the double chevron survive both traffic cuts.
export function lumera(q:Face,s:Shape,rear:boolean,tier=0){
  const {trim,metal,lights,tail}=q
  const {H,W,bumper}=s
  const y=rear?s.tail+.119:H-.222
  if(rear){
    if(tier!==2)trim.panel(0,y,.024,2*W-.177,.097,onyx)
    accent(tail,0,y,.039,2*W-.32,.031,ruby)
    if(tier!==2)accent(tail,0,y+.011,.041,1.393,.01,red)
    if(tier){
      trim.panel(0,s.tail-.067,.041,.477,.23,onyx)
      metal.panel(0,s.tail-.067,.052,.409,.187,0xffefcf)
    }else{
      bezel(trim,0,s.tail+.052,.039,.336,.029,.01,slate,.053)
      bezel(trim,0,bumper-.106,.096,.972,.117,.052,onyx,.108)
      for(let i=-3;i<=3;i++)trim.box(i*.109,bumper-.114,.099,.018,.092,.051,slate)
    }
  }else{
    if(tier)trim.panel(0,y-.19,.047,.951,.194,onyx)
    else{
      bezel(trim,0,y-.19,.052,1.003,.238,.082,onyx,.112)
      for(let j=-2;j<=2;j++){
        const w=.866-.021*j*j
        accent(metal,0,y-.187+j*.038,.054,w,.011,slate)
        accent(trim,0,y-.195+j*.038,.055,w-.01,.007,0x050b11)
      }
      for(const d of [-1,1])bezel(trim,d*.334,y-.19,.062,.022,.201,.008,0x23313a)
      optic(metal,0,y-.004,.038,.065,alloy,24)
      optic(trim,0,y-.004,.043,.057,onyx,24)
      for(const d of [-1,1])accent(metal,d*.02,y,.046,.037,.016,teal,d*.67)
    }
  }
  for(const d of [-1,1]){
    if(rear){
      const x=d*(W-.236)
      if(!tier)bezel(trim,x,y,.045,.368,.132,.034,0x421826,.126,d*.053)
      accent(tail,x,y,.061,.329,.061,ruby,d*.053)
      if(tier!==2){
        accent(tail,x,y+.022,.064,.321,.014,red,d*.053)
        for(let i=0;i<5;i++)accent(tail,x+d*(.125-i*.037),y-.012,.066,.018,.036,0xff7751,d*1.27)
        accent(lights,x-d*.099,y-.038,.065,.098,.012,ice)
        accent(tail,x,bumper+.026,.107,.128,.022,ruby)
      }
      if(!tier){
        bezel(metal,d*.591,bumper-.072,.104,.225,.099,.038,alloy,.104)
        bezel(trim,d*.591,bumper-.074,.106,.192,.071,.025,onyx)
        accent(metal,d*.591,bumper-.074,.108,.009,.067,slate)
      }
    }else{
      const x=d*(W-.298)
      if(!tier){
        bezel(trim,x,y,.034,.418,.144,.068,onyx,.116,d*.114)
        bezel(metal,x,y,.038,.394,.12,.058,slate,.027,d*.114)
        bezel(trim,x,y-.219,.056,.342,.238,.061,onyx,.119)
        for(let i=-1;i<=1;i++)accent(metal,x,y-.221+i*.052,.059,.271,.019,slate,d*.033)
        accent(lights,x,y-.144,.06,.223,.018,ice,d*.041)
      }else if(tier===1)trim.panel(x,y-.221,.052,.315,.21,onyx)
      accent(lights,x,y,.059,.356,.073,0x82b6d0,d*.114)
      if(tier===2)continue
      accent(lights,x,y+.039,.063,.325,.017,ice,d*.114)
      accent(lights,x+d*.15,y+.022,.064,.038,.014,ice,-d*1.53)
      if(!tier){
        for(const offset of [-.083,.043]){
          const cx=x+d*offset,cy=y+offset*.114
          optic(lights,cx,cy,.065,.041,0x34557a,16)
          optic(lights,cx,cy,.067,.034,ice,16,.023)
          optic(lights,cx,cy,.069,.015,0xb3efff,12)
        }
        accent(lights,x+d*.158,y-.006,.066,.021,.022,0xffae36)
      }
    }
  }
}
