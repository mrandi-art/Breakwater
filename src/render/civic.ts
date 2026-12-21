import {cos,PI,sin,TAU} from '../core/math'
import type {Batch,XYZ} from './mesh'

type StreetProp='bench'|'bin'|'meter'|'hydrant'|'box'
const iron=0x344548,deep=0x16272d,brass=0xb9945b,steel=0xa5afa9,ivory=0xefe6c6
const enamel=0x22605b,white=0xffffff
function atlas(x:number,y:number,w:number,h:number):[number,number,number,number]{
  return [x/512,1-(y+h)/512,(x+w)/512,1-y/512]
}
// Finish the untextured hardware first. Map each vertex to the same white
// sample. Textured faces appended below can share its instanced draw.
function hardware(b:Batch){
  for(let i=0;i<b.uv.length;i+=2){
    b.uv[i]=.95
    b.uv[i+1]=.054
  }
}

function bench(b:Batch){
  for(const x of [-.712,.712]){
    b.box(x,.037,0,.113,.074,.54,deep,iron)
    b.box(x,.088,0,.084,.057,.343,iron)
    b.box(x,.423,-.016,.076,.06,.502,iron)
    b.tube([x,.406,.207],[x,.98,.372],.029,iron,7)
    b.tube([x,.68,.282],[x,.68,-.218],.026,iron,7)
    b.tube([x,.68,-.218],[x,.412,-.229],.025,iron,7)
    b.box(x,.705,-.036,.071,.024,.344,0x97582f,0xd49e65)
    for(const s of [-1,1]){
      b.tube([x,.094,s*.137],[x,.435,s*.198],.042,iron,6,.032,false)
      b.tube([x,.074,s*.23],[x,.088,s*.23],.019,steel,6)
    }
    b.tube([x,.418,.1],[x,.418,-.098],.039,deep,6)
  }
  b.tube([-.716,.384,.109],[.716,.384,.109],.029,iron,6)
  hardware(b)

  // A tilted, chamfered board has real end grain and a slim sunlit bevel.
  // Its exposed side runs along local X. Rotate only in the YZ plane.
  function board(j:number,back:boolean){
    const s=back?.278:-1,c=back?Math.sqrt(1-s*s):0
    const y=back?.589+j*.121:.474,z=back?.203+j*.035:-.213+j*.128
    const point=(u:number,v:number,w:number):XYZ=>[u,y+c*v-s*w,z+s*v+c*w]
    const half=back?.055:.057,t=.024,a=half-.006,d=t-.006
    const profile=[[-a,t],[a,t],[half,d],[half,-d],[a,-t],[-a,-t],[-half,-d],[-half,d]]
    const at=(end:number,k:number)=>point(end*.968,profile[k][0],profile[k][1])
    const uv=atlas(2,(back?j:3-j)*36+2,508,32)
    for(let k=0;k<8;k++){
      const n=(k+1)%8
      const tint=k===0||k===4?white:k===1||k===3?0xffecd6:0xc89c72
      b.quad(at(-1,k),at(1,k),at(1,n),at(-1,n),tint,...uv)
    }
    for(const end of [-1,1]){
      const ix=b.count
      for(let k=0;k<8;k++){
        const [v,w]=profile[k]
        b.vertex(...at(end,k),end,0,0,0xc49775,.35+w,uv[1]+(v/half+1)*.03)
      }
      for(let k=1;k<7;k++)b.idx.push(ix,ix+(end>0?k+1:k),ix+(end>0?k:k+1))
    }
    if(back&&j===2)b.quad(point(-.201,-.043,.026),point(.201,-.043,.026),
      point(.201,.043,.026),point(-.201,.043,.026),white,...atlas(185,332,325,69))
  }
  for(let i=0;i<4;i++){board(i,false);board(i,true)}
}

function bin(b:Batch){
  b.tube([0,0,0],[0,.092,0],.283,deep,16,.296)
  b.tube([0,.087,0],[0,.858,0],.268,0x11272d,16,.311,false)
  b.tube([0,.082,0],[0,.118,0],.298,0x4a7668,16,.299,false)
  for(let j=0;j<20;j++){
    const a=TAU*j/20
    b.frame(0,0,0,a)
    b.quad([-.037,.115,.284],[.037,.115,.284],[.043,.84,.328],[-.043,.84,.328],0x174841,0,0,1,1,enamel)
    b.quad([.037,.115,.284],[.043,.115,.27],[.05,.84,.309],[.043,.84,.328],0x183c38)
  }
  b.frame()
  b.tube([0,.81,0],[0,.87,0],.342,enamel,20,.344,false)
  b.tube([0,.859,0],[0,.877,0],.346,brass,20,.346,false)
  b.tube([0,.877,0],[0,.923,0],.344,iron,20,.329)
  b.tube([0,.921,0],[0,.929,0],.282,0x0b1317,20)
  for(const x of [-.281,.281]){
    b.box(x,1.022,0,.043,.209,.226,enamel)
    b.tube([x,1.046,-.122],[x,1.046,.122],.019,brass,6)
  }
  b.tube([0,1.115,0],[0,1.138,0],.349,deep,20)
  b.loft([[1.138,.348,.348],[1.162,.329,.329],[1.194,.213,.213],[1.199,.12,.12]],enamel,20)
  for(const s of [-1,1])b.box(0,.521,s*.302,.238,.269,.064,0x183d40)
  hardware(b)
  for(const s of [0,PI])b.frame(0,0,0,s).panel(0,.521,.335,.23,.23,white,...atlas(3,151,170,170))
  b.frame()
}

function meter(b:Batch){
  b.tube([0,0,0],[0,.086,0],.097,iron,10,.069)
  b.tube([0,.058,0],[0,1.18,0],.037,steel,10)
  b.tube([0,.096,0],[0,.117,0],.047,deep,10)
  b.tube([0,1.071,0],[0,1.149,0],.048,iron,10,.067)
  b.box(0,1.262,0,.203,.273,.151,iron)
  b.tube([0,1.438,-.093],[0,1.438,.093],.158,0x697776,20)
  b.tube([0,1.438,-.106],[0,1.438,.106],.143,steel,20)
  b.tube([0,1.438,-.108],[0,1.438,.108],.134,deep,20)
  b.box(.032,1.222,-.081,.105,.071,.025,deep)
  b.box(.032,1.216,-.099,.074,.029,.024,steel)
  b.box(0,1.284,-.084,.079,.013,.018,deep)
  b.box(0,1.221,.078,.155,.137,.017,deep)
  hardware(b)
  b.panel(0,1.438,.109,.178,.177,white,...atlas(355,152,153,166))
  b.frame(0,0,0,PI)
  b.panel(0,1.438,.109,.191,.19,white,...atlas(183,154,162,162))
  b.panel(.064,1.223,.079,.057,.063,white,...atlas(342,412,100,90))
  b.frame()
}

function hydrant(b:Batch){
  const red=0xd33c21,darkRed=0x8b2015
  b.tube([0,0,0],[0,.074,0],.163,iron,12,.148)
  b.tube([0,.067,0],[0,.582,0],.125,red,14,.119,false)
  b.tube([0,.09,0],[0,.119,0],.139,darkRed,14)
  b.tube([0,.145,0],[0,.19,0],.128,ivory,14)
  b.tube([0,.534,0],[0,.595,0],.152,darkRed,14)
  b.tube([0,.565,0],[0,.6,0],.154,red,14)
  b.loft([[.596,.135,.135],[.637,.125,.125],[.68,.089,.089],[.703,.051,.051]],red,14)
  b.tube([0,.682,0],[0,.746,0],.046,brass,6)
  for(let i=0;i<6;i++){
    const a=TAU*i/6,x=.138*cos(a),z=.138*sin(a)
    b.tube([x,.599,z],[x,.617,z],.012,steel,6)
  }
  // Forked side outlets, service cap, and the two short retaining tethers.
  for(const s of [-1,1]){
    b.tube([s*.098,.426,0],[s*.176,.426,0],.079,red,10,.074,false)
    b.tube([s*.172,.426,0],[s*.204,.426,0],.079,iron,10,.069)
    b.tube([s*.204,.426,0],[s*.227,.426,0],.028,brass,6)
    let prev:XYZ=[s*.198,.389,-.041]
    for(let j=1;j<=7;j++){
      const u=j/7
      const pt:XYZ=[s*(.198-.128*u),.389-.183*sin(u*PI)-u*.065,-.041-u*.128]
      b.tube(prev,pt,.0065,j%2?brass:iron,4,.0065,false)
      prev=pt
    }
  }
  b.tube([0,.354,-.162],[0,.354,.133],.094,red,12)
  b.tube([0,.354,-.196],[0,.354,-.155],.094,iron,12)
  b.tube([0,.354,-.215],[0,.354,-.195],.037,brass,6)
  for(const s of [-1,1])b.box(0,.489,s*.121,.108,.057,.016,darkRed)
  hardware(b)
  for(const a of [0,PI])b.frame(0,0,0,a).panel(0,.489,.13,.098,.056,white,...atlas(186,412,146,90))
  b.frame()
}

function newsBox(b:Batch){
  const blue=0x225678
  b.box(0,.084,0,.685,.168,.476,deep)
  b.box(0,.62,0,.659,1.116,.457,blue,0x3e6d88)
  b.box(0,1.173,0,.693,.097,.488,0x174361,0x548098)
  b.box(0,1.223,0,.694,.023,.494,steel)
  b.box(0,.795,-.232,.566,.579,.051,deep)
  b.box(0,.786,-.248,.52,.529,.03,steel)
  b.box(0,.341,-.232,.52,.229,.048,iron)
  b.box(.111,.36,-.267,.089,.131,.036,steel)
  b.box(.111,.379,-.287,.048,.012,.008,deep)
  for(const x of [-.173,.173])b.box(x,1.061,-.284,.033,.035,.072,iron)
  b.tube([-.192,1.061,-.321],[.192,1.061,-.321],.021,steel,8)
  for(const x of [-.192,.192])b.tube([x-.057,.512,-.264],[x+.057,.512,-.264],.018,steel,8)
  hardware(b)
  b.frame(0,0,0,PI)
  b.panel(0,.789,.265,.48,.487,white,...atlas(2,332,172,178))
  b.panel(.092,.348,.259,.127,.119,white,...atlas(342,412,100,58))
  b.frame()
}

// These share the original anchor, collision proxies and topple transforms.
export function civicProp(b:Batch,kind:StreetProp){
  switch(kind){
    case 'bench':return bench(b)
    case 'meter':return meter(b)
    case 'bin':return bin(b)
    case 'hydrant':return hydrant(b)
    case 'box':return newsBox(b)
  }
}
