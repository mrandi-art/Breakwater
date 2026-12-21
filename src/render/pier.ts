import * as T from 'three'
import { distSq, floor, max, mix, PI, Random, sin, sq, TAU } from '../core/math'
import type { Game } from '../sim/game'
import {DECK_Y, PIER_Z, deck, gateway, pierLamps, pierY, rails, shops, wheel} from '../world/pier'
import type { Materials } from './materials'
import type { QualityControl } from './quality'
import type { Contacts } from './cars'
import { Batch, canvasTexture, shade } from './mesh'
import {Windward} from './wheel'
import {cabinet} from './action/cabinet'
import {arcade} from '../sim/action/gallery'
import type { XYZ } from './mesh'

const W=0xfff6e4,steel=0x536465,foam=0xddece8,brass=0xb28143,iron=0x323e42
const teal=0x147d80,mint=0x66d2b3,pink=0xf96177,gold=0xf5b846,ruby=0xbd414a
const wood=0x8d6947,brown=0x583f30,navy=0x10394a
const duo=[-1,1]
const east=PI/2
const z0=PIER_Z

function pierArt(){
  const atlas=canvasTexture(2048,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    function write(str:string,x:number,y:number,width:number,size:number,color:string,font='condensed'){
      c.fillStyle=color
      c.font=font==='script'?'400 '+size+'px Yellowtail':(font==='slant'?'italic ':'')+'700 '+size+'px "Barlow Condensed"'
      c.fillText(str,x,y,width)
    }
    c.fillStyle='#123e55'
    c.fillRect(0,0,1536,512)
    for(let i=0;i<4;i++){
      c.fillStyle=['#ef476c','#ff9973','#ffcf76','#43d4bb'][i]
      for(const y of [17+9*i,490-9*i])c.fillRect(44,y,1448,6)
    }
    c.save()
    c.translate(278,255)
    for(let j=0;j<17;j++){
      c.fillStyle='#ffcc79'
      c.rotate(TAU/17)
      c.fillRect(-4,-172,8,34)
    }
    const g=c.createLinearGradient(0,-127,0,106)
    g.addColorStop(0,'#fdcf73');g.addColorStop(1,'#fb4c70')
    c.fillStyle=g;c.beginPath();c.arc(0,0,124,0,TAU);c.fill()
    for(let i=0;i<6;i++){
      c.fillStyle='#123e55';c.fillRect(-144,7+18*i,286,7+i*.77)
    }
    c.restore()
    c.shadowColor='#e2486c';c.shadowBlur=18
    write('Lido',719,232,496,325,'#fc4a76','script')
    write('Lido',711,220,496,325,'#fff2d4','script')
    c.shadowColor='#17bca6'
    write('P I E R',1233,234,381,178,'#77f9da')
    c.shadowBlur=0
    write('S  U  N  P  O  R  T     •     E  S  T     1  9  5  8',1217,375,390,36,'#ffc578')
    c.fillStyle='#0b363b';c.fillRect(1536,0,512,512)
    write('WINDWARD',1790,83,451,97,'#ffc469','slant')
    write('STAR',1792,210,401,181,'#fff1d9','slant')
    write('T I C K E T S',1792,341,334,56,'#86e3c2')
    write('$12',1792,434,286,110,'#ffdc80','slant')
    for(const [i,s] of shops.entries()){
      const x=(i%2)*1024,y=512+floor(i/2)*256
      const col=['#a22542','#164570','#10695d','#b23e2a'][i]
      c.fillStyle=col;c.fillRect(x,y,1024,256)
      c.lineWidth=6;c.strokeStyle='#f9dc8c';c.strokeRect(x+22,y+21,980,211)
      write(s.label,x+510,y+116,881,i%2?183:193,'#fff0d4',i%2?'slant':'script')
    }
  })
  return new T.MeshBasicMaterial({map:atlas,vertexColors:true,toneMapped:false})
}
function bulb(b:Batch,x:number,y:number,z:number,color:number,r=.056){
  b.sphere(x,y,z,r,r,r,shade(color,1.38),5)
}
export class Pier {
  root=new T.Group()
  wheel:Windward
  private gateway=new T.Group()
  private near=new T.Group()
  private far=new T.Group()
  private midway=new T.Group()
  private art=pierArt()
  private lamps=new T.MeshBasicMaterial({vertexColors:true})
  constructor(private m:Materials){
    this.wheel=new Windward(m)
    this.root.name='Lido Pier'
    this.root.add(this.gateway,this.near,this.far,this.midway,this.wheel.root)
    this.boardwalk()
    this.entrance()
    this.promenade()
    this.stalls()
  }
  private boardwalk(){
    const floor=new Batch(this.m.planks),sides=new Batch(this.m.solid),legs=new Batch(this.m.planks)
    const dims=[-101,-69,-32,-13]
    // The top follows the same continuous ramp as pedestrian and vehicle physics.
    for(let j=0;j<3;j++){
      const a=dims[j],b=dims[j+1],ya=pierY(a),yb=pierY(b)
      floor.quad([a,ya,z0+4.22],[b,yb,z0+4.22],[b,yb,z0-4.22],[a,ya,z0-4.22],W,a/3.61,0,b/3.61,2.32)
      for(const s of duo){
        const z=z0+s*4.22
        sides.tube([a,ya-.117,z],[b,yb-.117,z],.127,0x916b51,5)
        sides.tube([a,ya-.293,z],[b,yb-.293,z],.117,0x614435,5)
      }
    }
    floor.plane(deck.x,DECK_Y+.008,deck.z,deck.w,deck.d,W,4.117)
    sides.box(deck.x,DECK_Y-.319,deck.z,deck.w,.633,deck.d,brown,0xac825d)
    for(let x=-47;x>=-99;x-=4.515)for(const d of duo){
      legs.tube([x,-2.1,z0+d*3.95],[x,pierY(x)-.109,z0+d*3.95],.196,0xb89579,7)
      legs.tube([x,-1.39,z0+d*3.95],[x+4.52,pierY(x+4)-.245,z0+d*3.95],.097,0x947158,5)
    }
    for(let x=-159;x<-98;x+=6)for(let z=z0-28;z<z0+30;z+=7){
      legs.tube([x,-2.4,z],[x,1.13,z],.35,0x9d8266,7)
      if(x===-159||x===-99)legs.tube([x,-1.49,z],[x,1.01,z-6.8],.166,wood,6)
    }
    floor.finish(this.far,{cast:false})
    legs.finish(this.far)
    sides.finish(this.far)
    const rail=new Batch(this.m.detail)
    for(const p of rails){
      const w=max(0,p.w-.24),d=max(0,p.d-.24)
      const n=Math.ceil((w+d)/2.86)
      const point=(t:number,y:number):XYZ=>{
        const x=p.x+w*(t-.5)
        return [x,pierY(x)+y,p.z+d*(t-.5)]
      }
      for(let j=0;j<=n;j++){
        rail.tube(point(j/n,0),point(j/n,1.143),.078,teal,6)
        rail.tube(point(j/n,1.049),point(j/n,1.179),.091,brass,6)
      }
      for(const y of [.24,.677,1.121]){
        for(let j=0;j<n;j++)
          rail.tube(point(j/n,y),point((j+1)/n,y),y>1?.063:.032,y>1?foam:steel,6)
      }
    }
    rail.finish(this.near)
  }
  private entrance(){
    const b=new Batch(this.m.detail),light=new Batch(this.lamps),ad=new Batch(this.art)
    const x=gateway.x
    for(const s of duo){
      const z=z0+s*4.12
      b.box(x,.627,z,1.35,1.18,1.45,navy)
      b.box(x,2.74,z,.782,4.74,1.033,teal,0x36a19c)
      b.box(x,1.19,z,1.191,.149,1.391,gold)
      b.box(x,1.36,z,1.015,.076,1.228,mint)
      b.box(x,4.041,z,1.052,.176,1.252,pink)
      b.box(x,4.164,z,1.073,.092,1.299,gold)
      b.tube([x,5.96,z],[x,7.32,z],.103,brass,9,.059)
      b.sphere(x,7.321,z,.139,.139,.139,brass,7)
      for(const d of duo){
        light.box(x+d*.397,2.7,z+s*.31,.016,2.383,.058,0x88ffea)
        light.box(x+d*.401,2.7,z-s*.31,.016,2.383,.058,0x88ffea)
        for(let i=0;i<9;i++)bulb(light,x+d*.451,1.63+.256*i,z,0xffe899,.091)
      }
      light.sphere(x,6.61,z,.227,.252,.227,0xffe3b6,9)
    }
    b.box(x,5.289,z0,.769,2.361,9.76,navy)
    b.box(x,4.107,z0,.849,.077,9.83,pink)
    b.box(x,6.477,z0,.882,.091,9.856,gold)
    for(const s of duo) {
      ad.frame(x+s*.392,5.294,z0,s*east).panel(0,0,0,9.39,2.269,W,0,.501,.749,.999)
      for(let j=0;j<41;j++)for(const y of [4.153,6.433])bulb(light,x+s*.435,y,z0+(j-20)*.228,0xffce78,.047)
      for(let k=0;k<5;k++)b.box(x,4.399+k*.38,z0+s*(4.975+.09*k),.36,.19,1.8-.105*k,k%2===0?teal:mint)
    }
    b.finish(this.gateway)
    light.finish(this.gateway,{cast:false})
    ad.finish(this.gateway,{cast:false})
  }
  private promenade(){
    const b=new Batch(this.m.detail),light=new Batch(this.lamps)
    const ink=[0xff9986,0xffe0a6,0x84ffd6,0xfaf1db,0xffc84d]
    for(const p of pierLamps){
      const x=p.x,z=p.z,y=pierY(x)
      b.tube([x,y,z],[x,y+.29,z],.18,navy,8,.126)
      b.tube([x,y+.23,z],[x,y+4.34,z],.081,navy,7,.052)
      b.tube([x,y+3.81,z],[x,y+4.138,z],.094,brass,8)
      b.tube([x,y+4.177,z],[x,y+4.388,z],.081,teal,8,.181)
      light.sphere(x,y+4.527,z,.244,.265,.244,0xffdfad,8)
      b.tube([x,y+4.732,z],[x,y+4.842,z],.227,navy,9,.037)
    }
    const wire=(x:number,z:number,u:number,v:number,count:number,sag:number,offset=4.056)=>{
      let prev:XYZ=[x,pierY(x)+offset,z]
      for(let j=1;j<=count;j++){
        const t=j/count,a=mix(x,u,t)
        const q:XYZ=[a,pierY(a)+offset-sin(t*PI)*sag,mix(z,v,t)]
        b.tube(prev,q,.023,iron,4)
        if(j<count){
          b.tube(q,[q[0],q[1]-.077,q[2]],.034,navy,5)
          bulb(light,q[0],q[1]-.103,q[2],ink[j%5],.079)
        }
        prev=q
      }
    }
    for(const s of duo){
      const z=z0+s*3.86
      for(let j=0;j<5;j++){
        const x=-38-11.33*j
        wire(x,z,x-11.33,z,9,.68)
      }
      for(let j=0;j<4;j++){
        const x=-103.53-j*13.27
        wire(x,z0+s*27.97,x-13.27,z0+s*27.97,11,1.03)
      }
    }
    for(const j of [0,2,4]){
      const x=-38-11.33*j
      wire(x,z0-3.86,x,z0+3.86,9,.59)
    }
    const tickets=new Batch(this.art)
    const x=-133.02,y=DECK_Y,z=-185.5
    b.box(x,y+.595,z,2.96,1.19,3.23,teal)
    b.box(x,y+1.208,z,3.11,.111,3.33,W)
    for(const s of duo)for(const d of duo)b.tube([x+s*1.377,y+1.23,z+d*1.49],[x+s*1.377,y+2.91,z+d*1.49],.065,gold,6)
    b.box(x,y+2.951,z,3.58,.38,3.92,ruby)
    b.box(x,y+3.17,z,3.67,.09,4.011,0xffcc72)
    b.box(x+.237,y+2.065,z-.394,.107,3.706,2.561,navy)
    tickets.frame(x+.301,y+2.485,z-.394,east).panel(0,0,0,2.476,2.61,W,.751,.501,.999,.999)
    tickets.finish(this.midway,{cast:false})
    for(const s of duo){
      b.box(-136.87,y+.44,z0+s*2.46,3.352,.886,.21,teal)
      b.tube([-135.21,y+.913,z0+s*2.46],[-138.6,y+.913,z0+s*2.46],.065,brass,7)
    }
    for(let k=0;k<8;k++){
      b.box(-136.123-k*.28,y+.038+k*.039,z0,.283,.079+k*.078,4.79,k%2===0?foam:mint)
    }
    b.finish(this.near)
    light.finish(this.near,{cast:false})
  }
  private stalls(){
    const b=new Batch(this.m.detail),a=new Batch(this.art),glow=new Batch(this.lamps)
    const rng=new Random(22468)
    for(const [i,p] of shops.entries()){
      const front=p.z+p.front*p.d/2
      const yaw=p.front===1?0:PI
      const w=p.w*.5
      for(const batch of [b,a,glow])batch.frame(p.x,DECK_Y,front,yaw)
      b.box(0,1.95,-p.d+.09,p.w,3.91,.213,p.shade)
      for(const s of duo)b.box(s*(w-.13),1.98,-p.d/2,.248,3.96,p.d,p.shade,foam)
      b.box(0,.568,-.37,p.w,1.138,1.07,p.shade)
      b.box(0,1.138,-.358,p.w+.29,.113,1.14,W)
      b.box(0,3.792,-p.d/2,p.w+.4,.327,p.d+.38,p.shade)
      b.box(0,3.998,-p.d/2,p.w+.49,.107,p.d+.38,W)
      const count=15
      for(let j=0;j<count;j++){
        const x=((j+.5)/count-.5)*p.w
        const color=j%2===0?p.shade:foam
        b.box(x,3.198,.487,p.w/count,.407,1.483,color)
        b.sphere(x,3.018,1.162,p.w/count*.49,.143,.083,color,7)
        bulb(glow,x,2.91,1.251,0xffebbf,.066)
      }
      for(const x of [-w+.23,0,w-.23]){
        b.box(x,2.059,.01,.154,1.899,.171,W)
      }
      b.box(0,2.124,-3.899,p.w-.463,2.84,.23,navy)
      for(const y of [1.377,1.988,2.598]){
        b.box(0,y,-3.339,p.w-.456,.083,1.104,iron)
        for(let j=0;j<17;j++){
          const x=(j/17-.47)*p.w,h=rng.range(.233,.483),tone=rng.pick([ruby,pink,teal,W,mint,gold])
          if(i%2===0)b.tube([x,y+.04,-2.92],[x,y+h,-2.92],.108,tone,6,.13)
          else b.sphere(x,y+.209,-2.93,.181,.174,.182,tone,7)
        }
      }
      for(const s of duo){
        glow.box(w*s*.479,2.934,-1.451,w*.81,.107,.23,0xffe8bf)
        if(p!==arcade||s<0)b.box(w*s*.483,1.319,-.542,.538,.332,.484,iron)
      }
      if(p===arcade)cabinet(this.midway,b,glow)
      b.box(0,4.021,.821,6.46,1.386,.284,navy)
      const u=(i%2)*.5,v=floor(i/2)*.25
      a.panel(0,4.019,.967,6.36,1.311,W,u+.001,.251-v,u+.499,.499-v)
      for(let k=0;k<3;k++)b.box(0,.27+k*.21,.188,p.w,.072,.038,W)
    }
    b.finish(this.midway)
    a.finish(this.midway,{cast:false})
    glow.finish(this.midway,{cast:false})
  }
  update(g:Game,q:QualityControl,night:number,contacts:Contacts) {
    this.root.visible=distSq(g.p,deck)<sq(q.cheap?312:590)
    if(!this.root.visible)return
    this.wheel.update(g,q,night)
    this.gateway.visible=distSq(g.p,gateway)<sq(q.cheap?125:269)&&q.visible(gateway,4,7,16)
    this.near.visible=distSq(g.p,deck)<sq(q.cheap?113:226)&&q.visible({x:-99,z:z0},3.8,74,41)
    this.far.visible=q.visible({x:-89,z:z0},1,87,27)
    this.midway.visible=distSq(g.p,deck)<sq(q.cheap?91:201)&&q.visible({x:-119,z:z0},4,37,39)
    this.lamps.color.setScalar(.85+night*2.95)
    if(this.midway.visible){
      for(const p of shops)contacts.add(p.x,DECK_Y+.028,p.z,0,p.w*1.62,p.d*1.69)
      contacts.add(wheel.x,DECK_Y+.028,wheel.z,0,13,26)
    }
  }
}
