import {surface} from './surface-grid'
import type {Sample} from './surface-grid'
import {abs,cos,max,min,mix,PI,Random,sin,smooth,sq,TAU} from '../core/math'
import {Batch,shade} from './mesh'
import type {Materials} from './materials'
import {bell,features,skull} from './portrait-profile'

export type PlayerPaint=Pick<Materials,'solid'|'detail'>&Partial<Pick<Materials,'shades'|'portrait'|'wardrobe'>>
const skin=0xa66a47,white=0xffffff,black=0x12171a,gold=0xd49f59
// All sculpted surfaces use millimetres and top-left pixel coordinates in
// portrait.webp. The small white patch holds solid colours in the same draw.
function solid(b:Batch,from:number){
  for(let i=from;i<b.count;i++){
    b.uv[i*2]=.024;b.uv[i*2+1]=.021
  }
}

function face(b:Batch,cheap:boolean){
  const cols=cheap?36:92
  const rows=cheap?[0,2,4,6,8,10,12,14,16,18,19,21,23,25,27,29,31,33,35].map(i=>skull[i]):skull
  const angle=(i:number)=>{
    const t=i*2/cols-1
    // Closely spaced nose loops, wider sweeps around the back of the skull.
    return t*(.712+sq(t)*(PI-.712))
  }
  surface(b,cols,rows.length-1,(i,j)=>{
    const p=rows[j],a=angle(i)
    const [x,y,z]=features(a,p)
    return [x,y,z,1024*(.5+a/TAU),min(487,max(5,8+(82-p[0])*2.24))]
  },true,true)
  const last=(cols+1)*(rows.length-1)
  for(let i=1;i<cols-1;i++){
    b.idx.push(0,i,i+1,last,last+i+1,last+i)
  }
  // Mould the outer ear around a recessed concha with a rounded lower lobe.
  for(const d of [-1,1]){
    const ridges=[
      [1,82,0x874931],[.95,92,skin],[.82,97,0xbe805a],[.68,94,0x79402d],
      [.52,96,0xa46042],[.33,93,0x81412e],[.14,90,0x633322]
    ]
    const sides=cheap?8:18
    surface(b,sides,ridges.length-1,(i,j)=>{
      const a=i*TAU/sides,c=cos(a),s=sin(a)
      const [r,x,col]=ridges[j]
      return [d*(x+c*r*6.4+s*r*3.2),-26+r*(c*30+4*s),-5+r*(s*(16+3*c)+c*4),24,1002,col]
    },d<0,true)
    const start=b.count
    b.sphere(.086*d,-.028,-.006,.008,.024,.013,0x834633,cheap?6:9)
    if(!cheap)b.sphere(.092*d,-.033,-.015,.005,.008,.006,skin,7)
    b.sphere(.089*d,-.048,-.01,.0047,.0056,.0056,gold,8)
    if(!cheap)b.sphere(.092*d,-.047,-.011,.002,.003,.003,0xffda93,6)
    solid(b,start)
  }
}

function hat(b:Batch,cheap:boolean){
  const rings=[
    [19,98,114,10,.65],[21,99.5,116,10,1],[24,99,115,10,.81],
    [31,98,114,10,1],[42,98,113,10,1],[55,97,111,11,1.05],
    [69,96,108,12,1],[83,94,105,13,1],[95,90,99,14,1],
    [107,83,91,14,1],[117,74,80,15,1],[127,62,66,16,1],
    [135,47,51,16,1],[140,32,35,16,1],[143,17,19,16,1],[144,4,5,16,1]
  ]
  const profile=cheap?[0,1,4,7,9,11,13,15].map(i=>rings[i]):rings
  const n=cheap?36:72
  surface(b,n,profile.length-1,(i,j)=>{
    const a=TAU*(i/n-.5),s=sin(a),c=cos(a)
    const [level,rx,rz,offset,tone]=profile[j]
    const seam=abs(cos(3*a))
    const dent=1-.012*bell(seam,.115)+.005*sin(a*11+level*.018)
    const notch=c<0?35*Math.sqrt(smooth(.43,.27,abs(s)))*smooth(90,19,level):0
    const y=level+notch-4*c*smooth(109,21,level)
    const temple=1+(.057+.3*s*s)*smooth(.03,-.91,c)*smooth(140,89,level)
    return [s*rx*dent,y,offset+c*rz*dent*temple,1024*i/n,774-(level-19)*2.1,shade(white,tone)]
  },false,true)
  // Curved, double-sided peak. Stitching tracks the outer edge.
  const peak=(u:number,v:number,layer:number):Sample=>{
    const z0=122-53*u*u
    const z1=208-19*u*u-35*Math.pow(abs(u),8)
    const widen=1+.057*sin(PI*v)-.079*v*v
    const y=18-20*u*u-7*v-5*v*v+layer
    return [89*u*widen,y,mix(z0,z1,v),224+u*206,789+v*170,shade(white,layer?.4:.97)]
  }
  const across=cheap?12:24,along=cheap?2:5
  surface(b,across,along,(i,j)=>peak(2*i/across-1,j/along,0),true)
  surface(b,across,along,(i,j)=>peak(2*i/across-1,j/along,-5))
  surface(b,across,1,(i,j)=>peak(2*i/across-1,1,-5*j),true)
  for(const s of [-1,1])surface(b,along,1,(i,j)=>peak(s,i/along,-5*j),s<0)
  // Cloth strap, brass adjuster and button at the top.
  const strap=(x:number)=>-107+11.5*sq(x/57)
  surface(b,20,3,(i,j)=>{
    const x=(i-10)*5.5
    return [x,22+[0,2,13,15][j],strap(x)+(j===0||j===3?1:0),24,1002,
      j===0?0x11161c:j===3?0x434c51:0x293339]
  },true)
  const first=b.count
  for(const x of [16,30])b.tube([x*.001,.021,(strap(x)-1.3)*.001],[x*.001,.039,(strap(x)-1.3)*.001],.00166,gold,6)
  for(const y of [.021,.039])b.tube([.016,y,(strap(16)-1.3)*.001],[.03,y,(strap(30)-1.3)*.001],.00166,gold,6)
  b.sphere(0,.144,.016,.009,.0057,.009,0x263439,10)
  solid(b,first)
}

function shades(b:Batch,lens:Batch){
  const shape=[
    [10,5],[17,8.8],[33,10.1],[53,10.9],[67,10.1],[76,7.5],[78.5,3.5],[77,-6],
    [74,-18],[71,-25],[65,-30],[57,-33],[41,-34.2],[29,-33.4],[21,-30.3],
    [16,-26.6],[12.5,-20],[9,-9],[7,-1.5],[7.3,2]
  ]
  const frame=[
    [.944,4.1,0x241c1a],[1,3.6,0x16181b],[1.012,-.12,0x181719],[.982,-1.45,0x52493d],
    [.953,-1.58,0x27282a],[.895,-1.14,0x151b1d],[.866,-.41,0x654e31],[.86,.85,0x151719]
  ]
  const tiers=[[.889,0,0x30465b],[.61,-1.3,0x21303f],[.331,-2.32,0x141d28],[.035,-2.66,0x182431]]
  for(const d of [-1,1]){
    const rim=(i:number,r:number,sag:number,col:number):Sample=>{
      const [u,v]=shape[i%shape.length]
      const x=mix(42,u,r),y=mix(-11,v,r)
      return [d*x,y,-122.5+29*sq(x/78)+.087*y+sag,24,1002,col]
    }
    surface(b,shape.length,frame.length-1,(i,j)=>rim(i,frame[j][0],frame[j][1],frame[j][2]),d<0,true)
    const base=lens.count
    surface(lens,shape.length,tiers.length-1,(i,j)=>rim(i,tiers[j][0],tiers[j][1],tiers[j][2]),d<0,true)
    const last=base+(shape.length+1)*(tiers.length-1)
    for(let i=1;i<shape.length-1;i++)
      if(d>0)lens.idx.push(last,last+i,last+i+1)
      else lens.idx.push(last,last+i+1,last+i)
    const start=b.count
    b.tube([.076*d,.002,-.096],[.089*d,.002,-.063],.0045,black,7,.0038)
    b.tube([.089*d,.002,-.064],[.09*d,.001,.003],.0039,black,7,.003)
    b.tube([.09*d,.001,.002],[.087*d,-.018,.028],.0032,black,6)
    b.tube([.079*d,.002,-.094],[.083*d,.002,-.086],.005,gold,6,.0043)
    b.tube([.082*d,.002,-.079],[.086*d,.002,-.071],.0041,0x62452f,6)
    for(const x of [70,73])b.sphere(x*d*.001,.0045,(-124.3+29*sq(x/78))*.001,.0011,.0011,.0015,0xe6c584,6)
    b.tube([.007*d,.001,-.1215],[.011*d,-.011,-.117],.002,0x524232,6)
    solid(b,start)
  }
  const first=b.count
  b.tube([-.015,.005,-.122],[.015,.005,-.122],.00225,black,8)
  b.tube([-.009,-.001,-.121],[.009,-.001,-.121],.00143,gold,7)
  solid(b,first)
}

function curls(b:Batch,cheap:boolean){
  const rng=new Random(32065)
  // A dark, continuous hairline behind overlapping tapered waves.
  const cols=cheap?14:32,depth=cheap?5:8
  surface(b,cols,depth,(i,j)=>{
    const u=i/cols,t=j/depth,a=1.51*(u*2-1)
    const end=124-61*sq(abs(a)*.666)+3*cos(8*a)
    const y=28-t*end*.88
    const bulge=sin(t*PI)*4-31*t**6
    return [sin(a)*(87+bulge),y,9+cos(a)*(104+bulge),
      462+542*u,796+214*t,shade(white,.76-.31*t)]
  },true)
  for(let row=0;row<2;row++)for(let k=0;k<16;k++){
    const angle=(k-7.5+row*.3)*.181+rng.range(-.052,.052)
    const side=smooth(.71,1.5,abs(angle))
    const u=rng.range(494,956),wave=rng.range(.2,TAU)
    const top=row===0?-24+side*24:24
    const drop=row===0?rng.range(48,71)-side*19:rng.range(61,89)-side*20
    const width=rng.range(11,16)
    const hue=rng.range(.79,1.22)
    if(cheap&&row===1)continue
    const sides=cheap?4:7,rings=cheap?3:6
    surface(b,sides,rings,(i,index)=>{
      const j=index*6/rings,t=j/6,a=angle+.064*sin(t*6+wave)+.098*t*t
      const theta=TAU*i/sides
      const r=width*[.45,.94,1.06,1.08,.97,.767,.4][j]
      const spread=(row===0?-4+sin(t*PI)*8:8*sin(t*PI)-8*smooth(.3,.02,t))-16*t**5
      const out=spread+cos(theta)*r,across=sin(theta)*r
      const x=(87+out)*sin(a)+across*cos(a)
      const z=9+(101+out)*cos(a)-across*sin(a)
      return [x,top-t*drop,z,u+40*sin(theta),791+208*t,shade(white,hue*(.64+.44*sin(t*PI)))]
    },true,true)
  }
}

export function playerHead(m:PlayerPaint,cheap=false){
  const head=new Batch(m.portrait??m.solid)
  const lens=new Batch(m.shades??m.detail)
  face(head,cheap)
  curls(head,cheap)
  hat(head,cheap)
  shades(head,lens)
  return {head,lens}
}
