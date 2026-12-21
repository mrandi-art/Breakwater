import * as T from 'three'
import { cos, damp, dist, distSq, floor, mix, PI, Random, sin, smooth, sq } from '../core/math'
import type { Point } from '../core/math'
import type { Game } from '../sim/game'
import { floorPlan, shop, walls, windows, frontPosts, aisles, coldCase, hotCase, counter, racks, desks, pumps, inShop } from '../world/sunstop'
import type { Materials } from './materials'
import type { QualityControl } from './quality'
import { Batch, shade } from './mesh'
import type { XYZ } from './mesh'
import { MarketArt, tileMaterial, storeLighting } from './market-art'

const petrol=0x075664,green=0x129b83,orange=0xe04e26,gold=0xffb846
const sand=0xe3d6b6,cream=0xf6eedf,pewter=0x818989,iron=0x3e4545,jet=0x151a1f
const west=-PI/2,east=PI/2
const both=[-1,1]
const paint=0xf4f2e7
const nightWhite=shade(0xf0fafb,2.1)

export class Market {
  root=new T.Group()
  lot=new T.Group()
  entry=new T.Group()
  shopFloor=new T.Group()
  goods=new T.Group()
  backRoom=new T.Group()
  shutters:T.Group[]=[]
  deliveryDoor=new T.Group()
  private art=new MarketArt()
  private indoor=storeLighting()
  private frontPortal=new T.Box3(new T.Vector3(23.75,.155,-2.81),new T.Vector3(24.2,3.51,16.79))
  private passage=new T.Box3(new T.Vector3(35.85,.155,12.83),new T.Vector3(36.15,2.7,15.15))
  private loadingDock=new T.Box3(new T.Vector3(41.83,.155,12.9),new T.Vector3(42.2,2.7,15.12))
  private door=0
  private rear=0
  private frontGlass:T.Material
  constructor(private m:Materials){
    this.root.name='Sunstop'
    this.root.position.y=.159
    this.root.add(this.lot,this.entry,this.shopFloor,this.goods,this.backRoom)
    this.frontGlass=new T.MeshPhongMaterial({
      color:0xa1dbcf,shininess:123,specular:0x93a9bf,transparent:true,
      opacity:.195,depthWrite:false,side:T.DoubleSide,
    })
    this.envelope()
    this.forecourt()
    this.entrance()
    this.interior()
    this.products()
    this.office()
  }
  private envelope(){
    const b=new Batch(this.m.solid),metal=new Batch(this.m.metal),inside=new Batch(this.indoor)
    const signs=new Batch(this.art.material)
    for(const p of walls){
      const partition=p.x===36||p.z===4
      const group=partition?inside:b
      group.box(p.x,p.height*.5,p.z,p.w,p.height,p.d,partition?0xb6b7a9:0xc4b196,partition?0xdde2ce:0xe6dccc)
      group.box(p.x,.112,p.z,p.w+.036,.224,p.d+.036,iron)
    }
    // Flat roof, parapet, overhang, air handling units, flashing.
    b.box(32.8,4.01,7,18.83,.42,23.4,cream)
    b.box(32.7,4.33,7,18.83,.54,23.4,petrol)
    b.box(32.7,4.61,7,18.9,.062,23.45,orange)
    b.box(32.7,4.7,7,18.93,.114,23.5,gold)
    for(const z of [-.2,11.8]){
      metal.box(37.13,5.26,z,2.51,1.16,3.73,pewter)
      for(const s of both){
        metal.tube([37.13,5.845,z+s*.9],[37.13,5.889,z+s*.9],.74,iron,16)
        for(let i=-3;i<=3;i++)metal.box(37.13+i*.17,5.894,z+s*.9,.045,.033,1.34,pewter)
      }
    }
    b.box(23.9,3.665,7,.64,1.037,23.19,petrol)
    b.box(23.54,3.161,7,.264,.093,23.31,orange)
    b.box(23.54,3.24,7,.266,.073,23.32,gold)
    b.box(23.45,4.01,7,.35,1.62,7.27,jet)
    this.art.print(signs,'logo',23.262,4.01,7,7.17,1.53,west)
    this.art.print(signs,'COLD DRINKS',23.562,3.73,-.359,4.49,.77,west)
    this.art.print(signs,'OPEN 24 HRS',23.562,3.73,14.45,4.21,.75,west)
    this.art.print(signs,'logo',31.81,3.52,18.65,6.8,1.59)
    for(const s of both){
      const z=7+s*11.648
      b.box(32.94,.47,z,18.18,.94,.09,petrol)
      b.box(32.94,1.08,z,18.18,.13,.073,orange)
      b.box(32.94,1.22,z,18.18,.09,.08,gold)
    }
    for(const x of [29.9,40.3]) {
      metal.box(x,1.41,18.81,.43,.61,.192,0xa4aaa7)
      for(const off of [-.132,.113])metal.tube([x+off,0,18.855],[x+off,3.76,18.86],.032,pewter)
    }
    // Rear loading bay and working sliding service door.
    b.box(42.01,3.09,14,.21,1.46,2.09,cream)
    b.box(42.16,1.58,7.48,.196,3.24,5.47,iron)
    for(let k=0;k<22;k++)metal.box(42.28,.194+k*.136,7.48,.093,.127,5.04,0x8d9598)
    this.art.print(signs,'STAFF ONLY',42.34,1.61,7.48,2.45,.47,east)
    this.art.print(signs,'EXIT',41.86,2.697,14,1.21,.32,west)
    const door=new Batch(this.indoor)
    door.box(42,1.18,14,.088,2.36,1.82,green)
    door.box(41.93,1.07,14,.073,.071,1.46,pewter)
    door.box(42.082,1.032,13.36,.083,.34,.07,pewter)
    door.finish(this.deliveryDoor)
    this.entry.add(this.deliveryDoor)
    for(const z of [13.17,14.85])metal.tube([42.87,0,z],[42.87,1.06,z],.105,gold,9)
    b.finish(this.lot)
    metal.finish(this.lot)
    inside.finish(this.shopFloor,{cast:false,receive:false})
    signs.finish(this.lot,{cast:false,receive:false})
  }

  private forecourt(){
    const b=new Batch(this.m.solid),m=new Batch(this.m.detail),hot=new Batch(this.m.matte)
    const ad=new Batch(this.art.material)
    const {x,z}=shop.pump
    b.box(x,4.587,z,8.64,.646,17.76,petrol)
    b.box(x,4.285,z,8.693,.131,17.82,orange)
    b.box(x,4.169,z,8.7,.083,17.84,gold)
    b.box(x,4.107,z,8.68,.069,17.8,cream)
    b.box(x,4.91,z,8.69,.058,17.81,pewter)
    for(const s of both){
      for(let i=-3;i<=3;i++){
        const lz=z+i*2.36
        m.box(x+s*2.48,4.054,lz,.49,.081,.87,iron)
        hot.box(x+s*2.48,4.01,lz,.395,.061,.77,nightWhite)
      }
      this.art.print(ad,'logo',x,4.596,z+s*8.895,3.64,.607,s===1?0:PI)
    }
    this.art.print(ad,'FUEL • 24 HRS',x-4.339,4.624,z,3.62,.51,west)
    for(const p of pumps){
      const u=p.x,v=p.z
      m.box(u,.075,v,1.05,.15,3.06,0xafa185)
      m.box(u,.185,v,1.09,.092,3.12,gold)
      m.box(u,1.06,v-.29,.883,1.79,1.334,petrol)
      m.box(u,1.34,v-.29,.931,.686,1.354,cream)
      m.box(u,1.94,v-.29,.934,.214,1.41,orange)
      m.box(u,2.04,v-.29,.948,.14,1.417,gold)
      m.box(u,2.213,v+.878,.415,4.107,.428,pewter)
      for(const s of both){
        m.tube([u,.203,v+s*1.375],[u,1.026,v+s*1.375],.088,gold,8)
        m.box(u+s*.474,1.397,v-.29,.056,.456,.819,jet)
        const rot=s*east
        this.art.print(ad,'display',u+s*.505,1.395,v-.295,.618,.316,rot)
        this.art.print(ad,'logo',u+s*.451,.62,v-.29,1.21,.316,rot)
        for(let i=-1;i<=1;i++)m.box(u+s*.499,1.033,v-.29+i*.218,.044,.121,.175,[green,orange,gold][i+1])
        let prev:XYZ=[u+s*.36,1.94,v+.357]
        for(let k=1;k<=12;k++){
          const t=PI*k/12
          const pt:XYZ=[u+s*(.361+.09*sin(t)),1.923-1.51*sin(t)-.476*k/12,v+.601-.24*cos(t)]
          m.tube(prev,pt,.026,jet,5)
          prev=pt
        }
        m.tube(prev,[u+s*.373,1.473,v+.52],.042,iron,6)
      }
    }
    const sign=shop.sign
    b.tube([sign.x,0,sign.z],[sign.x,6.49,sign.z],.208,pewter,9)
    b.box(sign.x,5.423,sign.z,3.227,2.68,.37,petrol)
    b.box(sign.x,4.053,sign.z,3.257,.09,.389,gold)
    for(const s of both){
      const rot=s===1?0:PI
      this.art.print(ad,'logo',sign.x,6.25,sign.z+s*.191,3.158,.92,rot)
      this.art.print(ad,'rates',sign.x,4.939,sign.z+s*.191,2.993,1.51,rot)
    }
    for(const lz of [-5.67,-2.88,-.09,14.41,17.19,19.97,22.75])b.plane(20.17,.026,lz,4.88,.098,0xf6ebc4)
    for(const side of [-1,1]){
      b.plane(16.05+side*2.18,.028,19.94,.161,3.44,paint)
      const z=side===1?18.31:21.61
      for(const d of both)b.frame(16.05+side*2.18,0,z).tube([0,.023,0],[d*.54,.023,.69*side],.079,paint,5)
      b.frame()
    }
    b.finish(this.lot)
    m.finish(this.entry)
    ad.finish(this.lot,{cast:false})
    hot.finish(this.lot,{cast:false})
  }
  private entrance(){
    const b=new Batch(this.m.detail),panes=new Batch(this.frontGlass),ad=new Batch(this.art.material)
    for(const pane of windows) {
      b.box(24,.335,pane.z,.219,.67,pane.d,petrol)
      for(const i of [0,1])b.box(24,.482+i*.103,pane.z,.227,.068,pane.d,i?gold:orange)
      panes.frame(24,1.904,pane.z,west).panel(0,0,0,pane.d,2.474,paint).frame()
      for(let j=0;j<=4;j++)b.box(24,1.576,pane.z+(j/4-.5)*pane.d,.21,3.152,.082,pewter)
      b.box(24,2.482,pane.z,.194,.073,pane.d,pewter)
      b.box(24,.667,pane.z,.197,.06,pane.d,pewter)
      b.box(24,1.162,pane.z,.18,.104,pane.d,green)
    }
    for(const [i,z] of [-1.611,2.532,11.503,15.612].entries()){
      this.art.print(ad,'ad'+i,23.889,1.557,z,.788,1.503,west)
      this.art.print(ad,'ad'+(3-i),24.112,1.557,z,.791,1.51,east)
    }
    for(const p of frontPosts){
      b.tube([p.x,0,p.z],[p.x,1.047,p.z],.102,petrol,8)
      b.tube([p.x,.861,p.z],[p.x,.966,p.z],.106,gold,8)
      b.sphere(p.x,1.046,p.z,.101,.071,.101,iron,7)
    }
    b.box(24,2.96,7,.31,.45,2.7,petrol)
    b.box(24,2.64,7,.32,.21,2.7,iron)
    b.box(23.8,2.674,7,.14,.107,.37,jet)
    this.art.print(ad,'OPEN 24 HRS',23.835,2.975,7,2.388,.43,west)
    for(const s of both) {
      const door=new T.Group(),a=new Batch(this.m.detail),g=new Batch(this.frontGlass),sign=new Batch(this.art.material)
      const z=7+s*.654
      for(const d of both)a.box(23.872,1.263,z+d*.628,.082,2.532,.061,pewter)
      for(const y of [.063,1.129,2.47])a.box(23.879,y,z,.076,.126,1.303,pewter)
      a.box(23.829,1.097,z,.019,.162,1.249,petrol)
      g.frame(23.882,1.268,z,west).panel(0,0,0,1.254,2.47,paint)
      this.art.print(sign,'PUSH',23.812,1.11,z,.583,.132,west)
      if(s===1)this.art.print(sign,'ad0',23.819,.558,z,.409,.76,west)
      a.finish(door);g.finish(door,{cast:false,order:4});sign.finish(door,{cast:false})
      this.shutters.push(door)
      this.entry.add(door)
    }
    // Ice freezer, louvres, caster feet and bin.
    b.box(23.378,.692,-3.468,1.028,1.324,2.51,cream)
    b.box(23.37,1.346,-3.468,1.074,.06,2.546,pewter)
    for(let j=0;j<6;j++)b.box(22.857,.173+j*.036,-3.47,.018,.014,1.679,iron)
    this.art.print(ad,'ICE',22.855,.854,-3.463,1.77,.678,west)
    b.tube([23.31,.035,16.281],[23.31,.979,16.281],.26,green,12,.31)
    b.tube([23.31,.937,16.281],[23.31,1.048,16.281],.334,jet,12)
    b.finish(this.entry)
    panes.finish(this.entry,{cast:false,order:4})
    ad.finish(this.entry,{cast:false})
  }
  private interior(){
    const b=new Batch(this.indoor),signs=new Batch(this.art.material),bright=new Batch(this.m.matte)
    const floorTiles=new Batch(tileMaterial())
    floorTiles.plane(33,.01,7,18,23,paint)
    floorTiles.finish(this.shopFloor,{cast:false,receive:false})
    b.box(33,3.65,7,17.98,.129,22.94,0xb2b6a8)
    for(let i=0;i<16;i++)b.box(24+i*1.19,3.569,7,.027,.025,22.95,0x979c92)
    for(let j=0;j<19;j++)b.box(33,3.567,-4.26+j*1.22,17.96,.027,.024,0x8e958a)
    for(const x of [26.34,30.41,33.88,39])for(const z of [-1.47,2.6,6.8,11.23,15.27]){
      b.box(x,3.5,z,2.56,.114,.61,iron)
      bright.box(x,3.441,z,2.48,.047,.526,nightWhite)
      for(let j=-3;j<=3;j++)b.box(x+j*.316,3.412,z,.008,.012,.52,pewter)
    }
    // Wall finishes are independent of outdoor illumination, so the store stays open at night.
    for(const s of both) {
      b.box(33,1.81,7+s*11.334,17.85,3.52,.053,0xd3cdb3)
      b.box(30,3.155,7+s*11.289,12,.5,.036,petrol)
      b.box(30,2.838,7+s*11.281,12,.117,.049,orange)
      b.box(30,2.725,7+s*11.272,12,.084,.057,gold)
    }
    for(const p of walls.filter(p=>p.x===36)){
      b.box(35.876,3.14,p.z,.082,.52,p.d,petrol)
      b.box(35.861,2.831,p.z,.076,.11,p.d,orange)
      b.box(35.856,2.727,p.z,.07,.074,p.d,gold)
    }
    b.box(36,3.057,14,.218,1.209,2.198,0x9d998e)
    for(const z of [12.906,15.042])b.box(36,1.216,z,.264,2.422,.092,iron)
    this.art.print(signs,'STOCKROOM',35.866,2.815,14,2.078,.433,west)
    this.art.print(signs,'EXIT',24.174,2.98,7,1.53,.407,east)
    for(const [i,z] of [-2.441,.21,2.82,5.47,8.17].entries()){
      this.art.print(signs,i%2===0?'COLD DRINKS':'SALE  2 for $3',35.771,3.13,z,2.538,.51,west)
    }
    b.box(28.894,2.65,11.241,.13,.561,2.521,petrol)
    this.art.print(signs,'CHECKOUT',28.82,2.65,11.241,2.41,.53,west)
    for(const z of [10.25,12.232])b.tube([28.883,2.82,z],[28.883,3.572,z],.014,iron,6)
    this.art.print(signs,'COFFEE',32.75,3.164,18.224,2.61,.451,PI)
    this.art.print(signs,'HOT FOOD',28.685,3.164,18.224,2.61,.451,PI)
    this.art.print(signs,'SNACKS',29.42,3.164,-4.214,3.16,.487)
    for(const [i,x] of [26.7,29.7,32.7].entries())this.art.print(signs,'ad'+(i+1),x,1.69,-4.277,.98,1.908)
    for(const a of aisles){
      const {x,z,w,d,height}=a
      b.box(x,.151,z,w,.255,d,0x524c48)
      b.box(x,height*.5,z,w,height,.096,0x60534c)
      for(let j=0;j<=4;j++) {
        const y=mix(.277,height,j/4)
        b.box(x,y,z,w,.053,d,0x837665)
        for(const s of both)b.box(x,y-.026,z+s*(d*.5),w,.071,.032,petrol)
      }
      for(let i=0;i<=4;i++)b.box(x+w*(i/4-.5),height*.5,z,.044,height,d,0xaeaa9b)
    }
    const {x,z,w,d,height}=coldCase
    b.box(x+.24,height*.5,z,.38,height,d,0x272930)
    b.box(x,.18,z,w,.312,d,iron)
    b.box(x,height-.12,z,w,.365,d,jet)
    for(let i=0;i<8;i++) {
      const front=x-w*.5, panelZ=z+d*((i+.5)/8-.5)
      b.box(front+.051,1.322,panelZ-d/16,.21,2.222,.113,jet)
      bright.box(front-.087,1.294,panelZ-d/16+.125,.046,1.866,.059,nightWhite)
      b.tube([front-.095,.93,panelZ+.636],[front-.095,1.569,panelZ+.636],.037,pewter,7)
      this.art.print(signs,i%2?'COLD DRINKS':'SALE  2 for $3',front-.014,height-.116,panelZ,1.532,.296,west)
      for(let k=0;k<5;k++)b.box(front+.318,.351+k*.371,panelZ,.626,.061,d/8,iron)
    }
    const glass=new Batch(this.frontGlass)
    glass.frame(34.964,1.277,z,west).panel(0,0,0,d,1.932,0xe6f4ff)
    glass.finish(this.shopFloor,{cast:false,order:4})
    this.checkout(b,signs,bright)
    b.finish(this.shopFloor,{cast:false,receive:false})
    signs.finish(this.shopFloor,{cast:false,receive:false})
    bright.finish(this.shopFloor,{cast:false,receive:false})
  }
  private checkout(b:Batch,signs:Batch,l:Batch){
    for(let k=0;k<counter.length;k++){
      const {x,z,w,d,height}=counter[k]
      if(k===2){
        b.box(x+.17,height*.5,z,.26,height,d,0x484843)
        for(let j=0;j<7;j++)b.box(x,j*.279+.19,z,w,.046,d,0x686663)
        b.box(x,2.06,z,w,.349,d,jet)
        this.art.print(signs,'WAVE 87.8',x-w*.5-.01,2.063,z,4.334,.324,west)
        continue
      }
      b.box(x,height*.5,z,w-.07,height,d-.081,0x62311f,0xa7734a)
      b.box(x,.081,z,w-.042,.162,d-.024,jet)
      b.box(x,height,z,w+.032,.107,d+.064,0xd4c6ac)
      b.box(x,height-.09,z,w,.084,d+.037,petrol)
    }
    b.box(29.195,1.149,11.532,.574,.151,.67,jet)
    b.box(29.166,1.34,11.511,.113,.263,.127,iron)
    b.box(29.151,1.567,11.51,.109,.461,.652,jet)
    this.art.print(signs,'receipt',29.091,1.561,11.507,.564,.399,west)
    this.art.print(signs,'logo',29.211,1.586,11.51,.576,.155,east)
    b.box(28.88,1.105,11.041,.353,.106,.272,jet)
    b.box(28.877,1.166,11.042,.266,.021,.197,0x4a9084)
    for(let j=0;j<3;j++)b.box(28.939,1.174,11.008+j*.031,.113,.032,.014,pewter)
    for(const z of [10.02,12.94]) {
      b.box(28.831,1.238,z,.28,.331,.821,petrol)
      b.box(28.833,1.088,z,.43,.066,.864,0x57332a)
      for(let j=0;j<6;j++){
        const pj=z+(j-2.5)*.111
        b.box(28.711,1.29,pj,.111,.349,.102,[gold,orange,green][j%3])
        this.art.print(signs,'pack'+(j%4),28.648,1.3,pj,.1,.274,west)
      }
    }
    this.art.print(signs,'logo',28.597,.53,11.36,2.854,.64,west)
    const {x,z,w,d}=hotCase
    b.box(x,.556,z,w,1.112,d,petrol)
    b.box(x,1.127,z,w+.076,.121,d+.041,sand)
    b.box(x-1.517,1.457,z,2.363,.542,.733,iron)
    for(let i=0;i<3;i++)b.box(x-1.514,1.327+i*.124,z-.369,2.265,.096,.044,0xcf7436)
    l.box(x-1.517,1.767,z,2.431,.077,.77,shade(0xff9346,1.73))
    for(let i=0;i<3;i++) {
      const cx=x+1.1+i*.676
      b.box(cx,1.484,z,.55,.687,.625,jet)
      b.tube([cx,1.46,z],[cx,1.981,z],.231,[iron,0x673414,pewter][i],9)
      b.tube([cx,1.79,z],[cx,1.916,z],.237,[orange,gold,green][i],9)
      b.box(cx,1.556,z-.332,.07,.112,.138,pewter)
    }
  }
  private products(){
    const b=new Batch(this.indoor),printed=new Batch(this.art.material)
    const rng=new Random(7682281)
    const palette=[0xffae12,0xda213a,0xf385ae,0x1c91c4,0x117150,0x7a39ab,0xf49a2a,0x0eb8ae,0x2276bf,0x4c875b,0xf25821,0xece6bd,0x192337,0xd1272b,0xade7f6,0xfdede3]
    for(const [i,a] of aisles.entries()){
      for(let k=0;k<4;k++)for(const s of both){
        const n=6+k%2
        for(let j=0;j<4;j++){
          const x0=a.x+(j/4-.5)*a.w, z=a.z+s*.316
          const id=rng.int(0,15),color=palette[id]
          const h=rng.range(.191,i===2?.241:.292)
          const y=mix(.277,a.height,k/4)+.027
          const w=a.w/(4*n)
          b.box(x0+a.w/8,y+h*.39,z-s*.162,a.w/4-.053,h*.78,.243,shade(color,.53))
          for(let u=0;u<n;u++){
            if(rng.chance(.074))continue
            const x=x0+(u+.5)*w
            const pz=z+rng.range(-.037,.037)
            b.box(x,y+h*.5,pz,w*.92,h,.162,shade(color,.52),color)
            this.art.print(printed,'pack'+id,x,y+h*.5,pz+s*.083,w*.92,h,s===1?0:PI,0xe2dbd2)
          }
          this.art.print(printed,'price'+rng.int(0,3),x0+a.w/8,y-.063,a.z+s*.478,.181,.077,s===1?0:PI)
        }
      }
    }
    const colors=[0x3683ba,0x26a261,0xd86627,0xeee6bd,0x151e2d,0xb1272b,0xa5d4d7,0xe8e2d2]
    for(let panel=0;panel<8;panel++)for(let k=0;k<5;k++){
      const x=35.18, z=coldCase.z+coldCase.d*(panel/8-.5)
      const y=.389+k*.371
      const id=8+(panel+k+floor(k/2))%8
      const color=colors[id-8]
      const h=rng.range(.233,.281)
      b.box(x+.291,y+h*.461,z+.891,.368,h*.924,1.546,shade(color,.384))
      for(let i=0;i<9;i++) {
        const zz=z+.213+i*.173
        const t=shade(color,.893)
        b.tube([x,y,zz],[x,y+h*.824,zz],.079,t,6)
        b.tube([x,y+h*.823,zz],[x,y+h,zz],.078,color,6,.033)
        if(k<3)b.tube([x,y+h,zz],[x,y+h+.039,zz],.037,cream,5)
        this.art.print(printed,'pack'+id,x-.08,y+h*.449,zz,.129,h*.55,west,0xdedbd0)
      }
      this.art.print(printed,'price'+(k%4),34.974,y-.037,z+.93,.227,.079,west)
    }
    for(let k=0;k<6;k++)for(let j=0;j<23;j++){
      const z=9.294+j*.193,h=.17+.032*(k%3),id=(k+floor(j/4)*3)%16
      b.box(31.999,k*.279+.216+h*.5,z,.329,h,.177,palette[id])
      this.art.print(printed,'pack'+id,31.831,k*.279+.216+h*.5,z,.176,h,west,0xd9cfbf)
    }
    b.finish(this.goods,{cast:false,receive:false})
    printed.finish(this.goods,{cast:false,receive:false})
  }
  private office(){
    const b=new Batch(this.indoor),ad=new Batch(this.art.material)
    const rng=new Random(193581)
    for(const p of racks){
      const along=p.d>p.w
      for(const i of both)for(const j of both)b.box(p.x+i*(p.w/2-.054),p.height/2,p.z+j*(p.d/2-.054),.092,p.height,.089,0x38566a)
      for(let k=0;k<3;k++){
        const y=.14+k*p.height*.32
        b.box(p.x,y,p.z,p.w,.089,p.d,0xa2a399)
        for(let j=0;j<7;j++){
          if(rng.chance(.206))continue
          const d=along?p.d:p.w
          const offset=d*((j+.5)/7-.5)
          const w=rng.range(.479,.684),h=rng.range(.34,p.height*.273)
          const x=p.x+(along?0:offset),z=p.z+(along?offset:0)
          b.box(x,y+.05+h*.5,z,w,h,w,0x725139,rng.pick([0xc49663,0xc89a6e,0xdcb278]))
          b.box(x,y+.05+h*.5,z,.082,h+.016,w+.016,0xc59c69)
          b.box(x,y+h*.56,z+w*.51,.171,.121,.018,0xe7e3d7)
        }
      }
    }
    // Hand truck and stacked spares.
    for(const s of both){
      const x=37.525+s*.225
      b.tube([x-s*.029,.136,15.89],[x+s*.052,.136,15.89],.136,jet,11)
      b.tube([x,.133,15.89],[x,1.403,15.992],.027,orange,7)
    }
    for(let j=1;j<5;j++)b.box(37.525,j*.337,15.9+j*.021,.471,.043,.039,orange)
    b.box(37.525,.044,15.693,.53,.048,.411,orange)
    b.box(39,3.016,4,2.078,1.175,.235,0xa2a296)
    this.art.print(ad,'BACK OFFICE',39,2.779,4.128,1.807,.37)
    for(const p of desks){
      b.box(p.x,p.height*.5,p.z,p.w,p.height,p.d,0x37372f,0x897765)
      b.box(p.x,p.height,p.z,p.w+.067,.092,p.d+.06,0xb69771)
    }
    b.box(39.01,1.097,-3.646,1.565,.443,.636,jet)
    b.box(39.053,1.343,-3.628,1.543,.038,.601,pewter)
    b.box(39.374,1.638,-3.77,.769,.467,.219,jet)
    this.art.print(ad,'screen',39.374,1.638,-3.651,.708,.373)
    this.art.print(ad,'tape',38.781,1.132,-3.324,.501,.278)
    for(let i=0;i<5;i++)b.tube([39.233+i*.111,1.09,-3.341],[39.233+i*.111,1.09,-3.302],.036,i===4?orange:pewter,9)
    for(const s of both){
      const x=39.02+s*1.19
      b.box(x,1.29,-3.645,.462,.843,.551,0x322820)
      for(const j of [1.129,1.492]){
        b.tube([x,j,-3.383],[x,j,-3.35],.152,jet,16)
        b.tube([x,j,-3.344],[x,j,-3.331],.062,iron,11)
      }
    }
    this.art.print(ad,'board',39.271,2.564,-4.261,3.147,1.152)
    this.art.print(ad,'ad0',41.832,2.402,.184,.878,1.74,west)
    this.art.print(ad,'ad1',36.144,2.079,.184,1.031,2.01,east)
    for(let j=0;j<4;j++)b.box(41.118,.22+j*.374,-.25,.068,.342,3.073,pewter)
    for(let j=0;j<4;j++)b.box(41.073,.296+j*.374,-.25,.069,.046,.482,jet)
    b.finish(this.backRoom,{cast:false,receive:false})
    ad.finish(this.backRoom,{cast:false,receive:false})
  }
  occluded(eye:T.Vector3,q:QualityControl){
    if(!inShop(eye,-.21)||eye.y>3.65)return false
    const front=q.frustum.intersectsBox(this.frontPortal)&&(eye.x<=36.24||q.frustum.intersectsBox(this.passage))
    const rear=this.rear>.0001&&q.frustum.intersectsBox(this.loadingDock)
    return !front&&!rear
  }
  update(g:Game,q:QualityControl,dt:number,instant:boolean){
    const d2=distSq(floorPlan,g.p)
    this.root.visible=d2<sq(q.cheap?142:288)
    if(!this.root.visible)return
    this.entry.visible=d2<sq(q.cheap?59:112)
    this.shopFloor.visible=d2<sq(q.cheap?32:62)
    this.goods.visible=d2<sq(q.cheap?17:27)&&q.visible(floorPlan,1.08,12)
    this.backRoom.visible=d2<sq(19)&&g.p.x>26
    const p=g.p
    const opening=(point:Point)=>smooth(3.81,1.36,dist(point,p))
    const delta=instant?1:dt
    this.door=damp(this.door,opening(shop.door),14,delta)
    this.rear=damp(this.rear,opening(shop.rear),14,delta)
    for(const [i,d] of this.shutters.entries())d.position.z=(i===0?-1:1)*1.312*this.door
    this.deliveryDoor.position.z=1.91*this.rear
  }
}
