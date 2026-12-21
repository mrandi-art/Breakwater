import type {CarKind} from '../sim/vehicle'
import {tallBody} from './vehicle-shape'
import {Batch,canvasTexture} from './mesh'
import * as T from 'three'

// One texture for the fleet. Each near-car pool entry owns only its small UV
// buffer. Reusing a mesh for a different driver never allocates another texture.
const alphabet='0123456789ABCDEFGHJKLMNPRSTUVWXY'
const registrations:Record<CarKind,[string,string,string]>={
  compact:['SENDA','1.8','3SN816'],
  lander:['TORREN','K4','4TK692'],
  hardtop:['BRAVURA','6S','6BV508'],
  crossover:['LUMERA','VX','7LV436'],
  cabrio:['SOLSTICE','S8','4S7L29'],coupe:['VELA','GT','7GT492'],
  sedan:['REGENT','LX','9RL718'],suv:['MESA','TRAIL','8M2T68'],
  truck:['FOREMAN','V8','2V8834'],patrol:['SUNPORT','POLICE','1PC374'],
  limo:['AURELINE','L8','8AL720'],hatch:['MIMO','3','3MM528'],
  muscle:['RIPTIDE','440','4RT440'],trail:['KEYLINE','4×4','6KY404'],
}
const makes=Object.keys(registrations) as CarKind[]
const personal=new Set(makes.map(kind=>registrations[kind][2]))
// Keep the old glyph and plate resolution. Add one badge strip per three makes.
const height=768+128*Math.ceil(makes.length/3)
const vAt=(y:number)=>1-y/height
export function registration(id:number,owner=false,kind:CarKind='cabrio'){
  if(owner)return registrations[kind][2]
  // Odd multiplier permutes the low 30 bits, encoded with 32 glyphs.
  let n=(Math.imul(id,0x22ca0c6d)+0x1a7a45c1)&0x3fffffff
  let plate=''
  for(let i=0;i<6;i++){plate+=alphabet[n&31];n>>>=5}
  return personal.has(plate)?'BW'+plate.slice(2):plate
}

export function plateAtlas(){
  return canvasTexture(1024,height,c=>{
    c.textAlign='center'
    c.textBaseline='middle'
    for(let i=0;i<2;i++){
      c.save()
      c.translate(i*512,0)
      const sky=c.createLinearGradient(0,0,0,256)
      sky.addColorStop(0,i?'#a5bdda':'#79c0c1')
      sky.addColorStop(.36,'#fffae7')
      sky.addColorStop(1,i?'#c6d5e3':'#f6c47e')
      c.fillStyle=sky
      c.fillRect(0,0,512,256)
      c.strokeStyle='#24444b'
      c.lineWidth=5
      c.strokeRect(7,7,498,242)
      c.fillStyle=i?'#5d7e9a':'#ee843e'
      c.beginPath();c.arc(256,128,51,0,Math.PI*2);c.fill()
      c.fillStyle='#135a58'
      c.font='700 45px "Barlow Condensed"'
      c.fillText('S U N P O R T',256,34)
      c.font='700 34px "Barlow Condensed"'
      c.fillText(i?'MUNICIPAL':'THE SUN COAST',256,222)
      for(const x of [59,453])for(const y of [28,225]){
        c.fillStyle='#394547';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill()
        c.fillStyle='#a9b7bc';c.fillRect(x-7,y-1,14,2)
      }
      c.restore()
    }
    for(let i=0;i<alphabet.length;i++){
      const x=i%8*128+64,y=(i>>3)*128+317
      c.font='700 142px "Barlow Condensed"'
      c.fillStyle='#fff8dd'
      c.fillText(alphabet[i],x+3,y+4,112)
      c.fillStyle='#0c2230'
      c.fillText(alphabet[i],x,y,112)
    }
    for(let i=0;i<makes.length;i++){
      const x=i%3*340+170,y=768+128*Math.floor(i/3)
      for(const wide of [true,false]){
        const text=registrations[makes[i]][wide?0:1]
        const at=wide?x-52:x+115
        const limit=wide?223:91
        c.font=wide?'700 49px "Archivo Variable"':'italic 700 65px "Barlow Condensed"'
        const gradient=c.createLinearGradient(0,y+36,0,y+90)
        gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.48,'#efece2')
        gradient.addColorStop(.53,'#858c93');gradient.addColorStop(1,'#f5f2e8')
        c.strokeStyle='#322f33';c.lineWidth=6
        c.strokeText(text,at,y+66,limit)
        c.fillStyle=gradient;c.fillText(text,at,y+63,limit)
      }
    }
  })
}

export function plateGeometry(kind:CarKind,height:number,length:number){
  const b=new Batch()
  const y=height-(kind==='cabrio'?.195:tallBody(kind)?.245:.18)-.067
  const z=length*.5+.052
  const u=kind==='patrol'?.5:0
  b.panel(0,y,z,.412,.199,0xffffff,u+.002,vAt(254),u+.498,vAt(2))
  for(let j=0;j<6;j++){
    b.panel((j-2.5)*.054+(j<3?-.019:.019),y,z+.0025,.079,.101,0xffffff)
  }
  const i=makes.indexOf(kind)
  const left=i%3*340
  const y0=768+128*Math.floor(i/3)
  const big=kind==='truck'||kind==='suv'
  const by=big?y+.156:kind==='coupe'?y-.069:kind==='cabrio'?y-.086:y-.077
  const x=big?.394:kind==='cabrio'?.562:.539
  b.panel(-x,by,z-.039,.271,.105,0xffffff,(left+1)/1024,vAt(y0+126),(left+231)/1024,vAt(y0+2))
  b.panel(x,by,z-.039,.12,.124,0xffffff,(left+232)/1024,vAt(y0+126),(left+335)/1024,vAt(y0+2))
  const g=b.geometry()
  const uv=g.getAttribute('uv') as T.BufferAttribute
  uv.setUsage(T.DynamicDrawUsage)
  return g
}
export function letterPlate(g:T.BufferGeometry,code:string){
  const uv=g.getAttribute('uv')
  for(let j=0;j<6;j++){
    const i=alphabet.indexOf(code[j])
    const x=(i%8)/8,y=256+128*(i>>3),n=4+j*4
    uv.setXY(n,x+.002,vAt(y+126))
    uv.setXY(n+1,x+.123,vAt(y+126))
    uv.setXY(n+2,x+.123,vAt(y+2))
    uv.setXY(n+3,x+.002,vAt(y+2))
  }
  uv.needsUpdate=true
}
