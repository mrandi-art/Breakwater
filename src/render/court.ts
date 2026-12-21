import * as T from 'three'
import {PI,Random,round,TAU} from '../core/math'
import {court,hurdles} from '../world/court'
import {CURB} from '../world/city'
import {Batch,canvasTexture} from './mesh'
import type {Materials} from './materials'

// A single skinned rubber surface with worn lane paint, mottling and contact
// shade directly under each support. Coordinates on the canvas are in metres.
export function courtTexture(){
  return canvasTexture(768,2048,c=>{
    const rng=new Random(4128)
    c.fillStyle='#ac6853'
    c.fillRect(0,0,768,2048)
    c.scale(768/court.w,2048/court.d)
    c.translate(court.w/2-court.x,court.d/2-court.z)
    c.fillStyle='#428886'
    c.fillRect(-24.21,103.65,10.56,28.67)
    c.fillStyle='#568f89'
    c.fillRect(-23.95,115.21,10,8.52)
    c.strokeStyle='#ecdcb7';c.lineWidth=.056
    c.strokeRect(-24.21,103.65,10.56,28.67)
    c.strokeRect(-23.85,105.9,9.85,24.84)
    c.beginPath()
    c.arc(-19,119.38,2.89,0,TAU)
    c.stroke()
    c.fillStyle='#e5d5ae'
    for(const z of [115.2,123.65]){
      c.fillRect(-23.85,z,9.85,.051)
      for(let i=0;i<20;i++)c.fillRect(-23.68+i*.482,z+.08,.034,i%5===0?.27:.125)
    }
    for(let i=0;i<2;i++){
      c.save()
      c.translate(-18.96,i?131.49:104.72)
      if(!i)c.rotate(PI)
      c.textAlign='center';c.textBaseline='middle'
      c.font='italic 900 .83px Arial, sans-serif'
      c.fillText('PEARL  BEACH',0,0)
      c.restore()
    }
    for(const o of hurdles){
      c.save()
      c.translate(o.x,o.z)
      if(o.d>o.w)c.rotate(PI/2)
      const span=Math.max(o.w,o.d)
      if(o.style==='wall'){
        c.fillStyle='rgba(18,22,23,.2)'
        c.fillRect(-span*.5-.129,-.27,span+.258,.54)
        c.fillRect(-span*.5-.058,-.22,span+.116,.44)
      }else{
        for(const x of [-span*.5+.09,0,span*.5-.09]){
          const shade=c.createRadialGradient(x,0,.04,x,0,.345)
          shade.addColorStop(0,'rgba(12,17,19,.68)')
          shade.addColorStop(1,'rgba(12,17,19,0)')
          c.fillStyle=shade;c.fillRect(x-.351,-.351,.702,.702)
        }
      }
      c.restore()
    }
    const pixels=c.getImageData(0,0,768,2048),d=pixels.data
    for(let i=0;i<d.length;i+=4){
      const grain=(rng.next()+rng.next()-1)*28+(rng.next()<.017?-34:0)
      for(let k=0;k<3;k++)d[i+k]+=grain
    }
    c.putImageData(pixels,0,0)
  })
}

export function makeCourt(root:T.Group,m:Materials,map:T.Texture|null){
  const lane=new Batch(new T.MeshLambertMaterial({map}))
  lane.plane(court.x,CURB+.001,court.z,court.w,court.d,0xffffff)
  lane.finish(root,{cast:false,name:'Pearl Beach'})
  const b=new Batch(m.solid),far=new Batch(m.solid)
  const teal=0x0c5153,steel=0x526368,orange=0xe59447,cap=0xf1cb87
  b.box(court.x,.138,court.z,court.w,.032,court.d,0xcbb9a6)
  for(const o of hurdles){
    b.frame(o.x,CURB,o.z,o.d>o.w?PI/2:0)
    const length=Math.max(o.w,o.d),w=Math.min(o.w,o.d),h=o.top-CURB
    const end=length*.5
    far.frame(o.x,CURB,o.z,o.d>o.w?PI/2:0)
    if(o.style==='bars'){
      far.box(0,h-.044,0,length,.088,.087,teal)
      for(const x of [-end+.09,0,end-.09]){
        far.box(x,h*.5,0,.088,h,.087,teal)
        far.box(x,h-.04,0,.22,.091,.094,orange)
        b.tube([x,0,0],[x,.038,0],.131,steel,10)
        b.tube([x,.038,0],[x,h-.044,0],.044,teal,9)
        b.tube([x,h-.237,0],[x,h-.136,0],.046,orange,9)
        b.tube([x,.04,0],[x,.101,0],.067,steel,9)
        for(const z of [-.091,.091])b.tube([x,.037,z],[x,.056,z],.019,0xb6b2a3,6)
      }
      b.tube([-end,h-.044,0],[end,h-.044,0],.044,teal,10)
      for(const side of [-1,1]){
        b.tube([side*(end-.338),h-.044,0],[side*end,h-.044,0],.046,orange,10)
        b.tube([side*.46,h-.044,0],[side*(end-.576),h-.044,0],.045,steel,10)
      }
      continue
    }
    far.box(0,h*.5,0,length,h,w,0x9f937e,0xefe3c7)
    far.box(0,h-.134,0,length,.086,w+.011,teal)
    for(const sign of [-1,1])far.box(sign*(end-.727),.456,0,.51,.275,w+.012,orange)
    const n=round(length/1.45)
    b.box(0,h*.5-.025,0,length-.064,h-.05,w-.041,0x9f937e,0xefe3c7)
    b.box(0,.057,0,length,.104,w+.034,0x857d73,0xbaa790)
    b.box(0,h-.134,0,length-.029,.086,w-.023,teal)
    for(let j=0;j<n;j++){
      const x=-end+(j+.5)*length/n
      b.box(x,h-.042,0,length/n-.011,.084,w,0xd5ccba,0xf5e0c1)
      for(const s of [-1,1]){
        for(const dx of [-.39,.39])b.box(x+dx,.211,s*(w/2-.019),.031,.036,.006,0x786d5f)
        b.box(x+length/n*.5-.036,h*.46,s*(w/2-.019),.008,h-.223,.003,0x9e998c)
        if(j===0||j===n-1){
          b.box(x,.456,s*(w/2-.019),.51,.275,.009,orange)
          for(const dx of [-.154,0,.154])
            b.tube([x+dx-.038,.554,s*(w/2-.012)],[x+dx+.038,.351,s*(w/2-.012)],.019,cap,5)
        }
      }
    }
  }
  b.finish(root,{name:'Court detail'})
  far.frame().box(court.x,.138,court.z,court.w,.032,court.d,0xcbb9a6)
  far.finish(root,{name:'Court silhouette'})
}
