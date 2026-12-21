import * as T from 'three'
import { floor, PI, Random, sin, cos, TAU } from '../core/math'
import { canvasTexture, Batch } from './mesh'
import type { Tint } from './mesh'
import { aisles, counter, coldCase, desks, hotCase, racks } from '../world/sunstop'

const paper='#fff0cc',ink='#132832',blue='#085d69',green='#12aa88',orange='#fb5b2e',lemon='#ffce58'
const pack=[
  ['ZING!', '#ffae12','#fff5c6'],['BRAVA','#da213a','#ffeb9a'],['LOLA','#f385ae','#fff4e8'],['SALT+','#1c91c4','#ffffff'],
  ['Jetty','#117150','#ffd956'],['Puff','#7a39ab','#eee472'],['HONEY','#f49a2a','#4f2d29'],['OH!','#0eb8ae','#fff0cf'],
  ['SWELL','#2276bf','#b1f6dd'],['Mint','#4c875b','#d6f692'],['SUN','#f25821','#ffd22d'],['COCO','#ece6bd','#307b5d'],
  ['RIFF','#192337','#c4fb38'],['Blast','#d1272b','#fdedc8'],['Tide','#ade7f6','#215384'],['BARE','#fdede3','#cf3045'],
]
const signs=['COLD DRINKS','CHECKOUT','OPEN 24 HRS','COFFEE','STOCKROOM','STAFF ONLY','BACK OFFICE','EXIT','SALE  2 for $3','SNACKS','HOT FOOD','PUSH','FUEL • 24 HRS','ICE','CLOSED','WAVE 87.8']
const size=2048
type Cell=[number,number,number,number]
type Canvas=CanvasRenderingContext2D

function word(c:Canvas,str:string,x:number,y:number,s:number,width:number,color=paper,italic=false) {
  c.fillStyle=color
  c.font=(italic?'italic ':'')+'700 '+s+'px "Barlow Condensed", sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.fillText(str,x,y,width)
}
function rect(c:Canvas,x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function disk(c:Canvas,x:number,y:number,r:number,color:string) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}

function logo(c:Canvas) {
  rect(c,0,0,1024,256,blue)
  c.save()
  c.translate(143,136)
  c.rotate(-.23)
  for(let i=0;i<13;i++) {
    c.rotate(PI/12)
    rect(c,79,-5,37,10,lemon)
  }
  c.restore()
  disk(c,143,128,79,orange)
  for(let j=0;j<5;j++){
    rect(c,43,116+16*j,200,9,blue)
    rect(c,67+j*5,123+16*j,141-j*4,7,lemon)
  }
  word(c,'SUNSTOP',610,132,244,701,ink,true)
  word(c,'SUNSTOP',610,119,244,701,paper,true)
  rect(c,0,235,1024,12,lemon)
  rect(c,0,247,1024,9,orange)
}
function ad(c:Canvas,i:number) {
  const [a,b]=[[orange,'#812437'],[blue,'#112241'],['#63b157','#155846'],['#f68635','#802a1f']][i]
  const grad=c.createLinearGradient(0,0,210,490)
  grad.addColorStop(0,a);grad.addColorStop(1,b)
  c.fillStyle=grad;c.fillRect(0,0,256,512)
  c.save();c.translate(120,295)
  for(let j=0;j<14;j++){
    c.rotate(TAU/14)
    c.fillStyle='#fffdc520'
    c.beginPath();c.moveTo(0,0);c.lineTo(-27,300);c.lineTo(27,300);c.closePath();c.fill()
  }
  c.restore()
  word(c,['AFTER','ICE COLD','Fresh','HOT'][i],128,46,75,214,lemon,true)
  word(c,['HOURS','SWELL','LIME','DOGS'][i],128,121,118,221,paper,true)
  c.save()
  c.translate(129,270);c.rotate(.24)
  if(i===0) {
    rect(c,-102,-68,204,136,ink)
    rect(c,-95,-60,190,95,'#f89e64')
    for(let j=0;j<4;j++)rect(c,-95,6+j*7,190,4,orange)
    rect(c,-71,-36,142,41,ink)
    for(const x of [-43,43]){disk(c,x,-16,18,paper);disk(c,x,-16,10,ink)}
    rect(c,-72,44,144,16,'#425061')
  }else if(i===3){
    c.lineCap='round'
    for(const [offset,width,color] of [[0,99,lemon],[-9,59,'#a52821']] as const){
      c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(-47,34+offset);c.lineTo(47,-32+offset);c.stroke()
    }
    c.beginPath();c.strokeStyle=lemon;c.lineWidth=7
    for(let k=0;k<13;k++)c.lineTo(k*10-60,28-k*5+sin(k*2)*10)
    c.stroke()
  }else{
    rect(c,-47,-95,94,190,i===2?'#19794b':'#33a0cc')
    for(const j of [-1,1])rect(c,-46,j*92-6,92,12,'#dfedf1')
    rect(c,-36,-84,11,159,'#ffffff32')
    word(c,i===2?'Mint':'SWELL',0,-2,52,88,paper,true)
    disk(c,27,63,32,lemon)
    disk(c,28,63,26,i===2?'#8caf2c':'#fff9cf')
  }
  c.restore()
  rect(c,0,393,256,90,b)
  word(c,['SIGNAL FM','2 FOR $3','$1.99','$3.49'][i],128,439,75,234,paper,true)
  word(c,'SUNSTOP  •  SUNPORT',128,495,21,211,lemon)
}

export class MarketArt {
  cells=new Map<string,Cell>()
  texture=canvasTexture(size,size,c=>{
    const cell=(name:string,x:number,y:number,w:number,h:number,draw:()=>void)=>{
      this.cells.set(name,[x,y,w,h])
      c.save();c.translate(x,y)
      c.beginPath();c.rect(0,0,w,h);c.clip()
      draw();c.restore()
    }
    cell('logo',0,0,1024,256,()=>logo(c))
    cell('rates',1024,0,512,256,()=>{
      rect(c,0,0,512,256,ink)
      for(let i=0;i<3;i++){
        const col=[lemon,paper,'#63e4cc'][i]
        word(c,['REGULAR','PLUS','PREMIUM'][i],113,42+85*i,49,201,paper)
        word(c,['3.49⁹','3.78⁹','3.98⁹'][i],373,40+85*i,78,218,col)
        rect(c,0,82+85*i,512,3,'#4f6570')
      }
    })
    cell('display',1536,0,512,256,()=>{
      rect(c,0,0,512,256,'#a1b7aa')
      for(let i=0;i<2;i++){
        word(c,['$','GAL'][i],66,66+i*128,52,92,ink)
        word(c,['48.28','13.835'][i],305,58+i*128,118,378,ink)
      }
    })
    signs.forEach((name,i)=>cell(name,i%4*512,256+floor(i/4)*128,512,128,()=>{
      const background=i===7?'#037356':i===4||i===6||i===5?ink:i===8||i===14?orange:blue
      rect(c,0,0,512,128,background)
      rect(c,0,120,512,8,i===7?green:lemon)
      word(c,name,256,60,90,460,paper,i<4)
    }))
    for(let j=0;j<4;j++)cell('ad'+j,j*256,768,256,512,()=>ad(c,j))
    pack.forEach(([s,b,f],i)=>cell('pack'+i,1024+(i%8)*128,768+floor(i/8)*256,128,256,()=>{
      rect(c,0,0,128,256,b)
      rect(c,6,5,116,3,f);rect(c,6,246,116,3,f)
      word(c,'ORIGINAL',64,31,21,97,f)
      c.translate(64,118);c.rotate(-.16)
      disk(c,0,41,51,'#00000021')
      for(let j=0;j<4;j++)disk(c,22*cos(j*2),43+sin(j*2)*21,17,f)
      word(c,s,1,-23,69,118,'#19163064',true)
      word(c,s,0,-29,69,118,f,true)
      word(c,'SUNPORT',0,106,16,79,f)
    }))
    cell('tape',0,1280,512,256,()=>{
      rect(c,0,0,512,256,'#12141c')
      rect(c,21,21,470,197,'#ecddc9')
      for(let j=0;j<6;j++)rect(c,21,138+j*13,470,13,['#ffcd5d','#ff8040','#d5304a','#bf1935','#593b79','#0e535b'][j])
      word(c,'THE NIGHT SHIFT • MASTER',256,62,53,430,ink,true)
      rect(c,122,111,268,68,ink)
      for(const x of [170,342]){disk(c,x,145,29,paper);disk(c,x,145,17,ink)}
    })
    cell('screen',512,1280,512,256,()=>{
      rect(c,0,0,512,256,'#122733')
      for(let j=0;j<46;j++) {
        const h=17+(1+cos(j*.37)+sin(j*.61)*.31)*48
        rect(c,24+j*10,187-h,6,h,j===21?orange:'#18dbb5')
      }
      word(c,'87.8    SIGNAL   /   TAPE B',261,220,39,437,'#7efbe3')
    })
    const rng=new Random(648)
    cell('board',1024,1280,1024,512,()=>{
      rect(c,0,0,1024,512,'#936f45')
      for(let k=0;k<19;k++){
        c.save();c.translate(rng.int(32,960),rng.int(38,449));c.rotate(rng.range(-.3,.3))
        rect(c,-97,-81,194,162,rng.pick([paper,'#f7de85','#d4eeeb','#efded5']))
        for(let j=0;j<8;j++)rect(c,-76,-53+j*14,rng.int(51,134),4,'#453a3659')
        disk(c,0,-68,7,'#b4422d');c.restore()
      }
    })
    for(let i=0;i<4;i++)cell('price'+i,i*256,1536,256,128,()=>{
      rect(c,0,0,256,128,i%2?paper:lemon)
      word(c,['$1.95','$3.29','2 / $5','$4.15'][i],128,56,91,226,ink)
      rect(c,0,110,256,18,orange)
    })
    cell('receipt',0,1664,512,384,()=>{
      rect(c,0,0,512,384,'#1a2131')
      word(c,'SUNSTOP',256,55,79,431,paper,true)
      for(let i=0;i<5;i++)rect(c,38,117+i*29,rng.int(138,368),10,'#aab5ac')
      rect(c,14,276,484,91,blue)
      word(c,'TOTAL      $7.03',256,323,59,430,lemon)
    })
  })
  material=new T.MeshBasicMaterial({map:this.texture,vertexColors:true,toneMapped:false})
  print(b:Batch,name:string,x:number,y:number,z:number,w:number,h:number,rot=0,color:Tint=0xffffff) {
    const rec=this.cells.get(name)
    if(!rec)throw new Error('Missing market art '+name)
    const [u,v,du,dv]=rec
    b.frame(x,y,z,rot).panel(0,0,0,w,h,color,(u+2)/size,1-(v+dv-2)/size,(u+du-2)/size,1-(v+2)/size)
    b.frame()
  }
}


/** Multiplicative contact shadows, scuffed terrazzo, cool fluorescents. */
export function tileMaterial(){
  const tex=canvasTexture(1024,1280,c=>{
    const rng=new Random(243017)
    c.scale(1024/18,1280/23);c.translate(-24,4.5)
    rect(c,24,-4.5,18,23,'#776d64')
    for(let ix=0;ix<30;ix++)for(let iz=0;iz<39;iz++){
      const x=24+ix*.6,z=-4.5+iz*.6
      const col=ix>=20?rng.pick(['#696661','#79746b','#787470']):rng.pick(['#b7ac94','#beb49d','#b8af98','#bfb7a2'])
      rect(c,x+.01,z+.009,.588,.584,col)
      rect(c,x+.02,z+.015,.562,.011,'#ffffff52')
    }
    for(let i=0;i<17200;i++){
      const x=rng.range(24,42),z=rng.range(-4.5,18.5)
      rect(c,x,z,rng.range(.01,.042),.019,rng.pick(['#362b282a','#fffdf637']))
    }
    c.save()
    c.globalCompositeOperation='screen'
    for(const x of [26.5,30.1,33.6,39])for(const z of [-1.84,2.4,6.5,10.94,15.65]){
      const a=c.createRadialGradient(x,z,0,x,z,3.09)
      a.addColorStop(0,'rgba(220,255,243,.31)')
      a.addColorStop(.6,'rgba(222,251,234,.14)')
      a.addColorStop(1,'rgba(196,245,250,0)')
      c.fillStyle=a;c.fillRect(x-3.11,z-3.11,6.22,6.22)
    }
    c.restore()
    for(const p of [...aisles,...counter,coldCase,hotCase,...desks,...racks]){
      for(let i=0;i<22;i++){
        const d=.98*(((i+1)/22)**2)
        rect(c,p.x-p.w/2-d,p.z-p.d/2-d,p.w+d*2,p.d+d*2,'#19102210')
      }
    }
    for(let i=0;i<21;i++){
      const d=.91*((i+1)/21)**2
      c.strokeStyle='#1b1d2210'
      c.lineWidth=d*2
      c.strokeRect(24,-4.5,12,23)
      c.strokeRect(36,-4.5,6,23)
    }
    rect(c,24,5.5,1.6,3,'#0a252b')
    rect(c,24.06,5.55,1.48,2.9,'#10515d')
    c.save()
    c.translate(24.81,7);c.rotate(PI*.5)
    word(c,'WELCOME',0,0,.63,2.58,'#efe1b7')
    c.restore()
  })
  return new T.MeshBasicMaterial({map:tex,vertexColors:true,toneMapped:false})
}

export function storeLighting(){
  const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 shopPos=(modelMatrix*vec4(position,1.)).xyz;
      float height=shopPos.y;
      vec3 glow=mix(vec3(.79,.726,.68),vec3(1.,1.023,1.01),smoothstep(.11,2.8,height));
      glow*=.83+dot(normal,vec3(-.093,.21,.038));
      float wall=smoothstep(35.9,36.2,shopPos.x);
      glow*=mix(vec3(1.),vec3(.825,.82,.791),wall);
      glow+=vec3(.009,.029,.042)*smoothstep(33.,35.,shopPos.x);
      vColor*=glow;
    `)
  }
  return material
}
