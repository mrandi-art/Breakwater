import * as T from 'three'
import {distSq,PI,Random,sq,TAU} from '../core/math'
import {gates,stalls,yard} from '../world/pomelo'
import type {Game} from '../sim/game'
import {Batch,canvasTexture} from './mesh'
import type {QualityControl} from './quality'
import type {Contacts} from './cars'

const cream=0xffefc9,amber=0xffbd45,cedar=0x955032,honey=0xc88148,dark=0x382f2a,green=0x133e36,iron=0x344338
const tile=yard.tile,white=0xffffff
const both=[-1,1]
type Stand=typeof stalls[number]

// One canvas for the gateway, four hand-painted headers and the crate labels.
function menu(){
  return canvasTexture(1024,1024,c=>{
    c.textAlign='center'
    c.textBaseline='middle'
    function write(t:string,x:number,y:number,w:number,size:number,col:string,script=false){
      c.font=script?'400 '+size+'px Yellowtail':'700 '+size+'px "Barlow Condensed"'
      c.fillStyle=col
      c.fillText(t,x,y,w)
    }
    c.fillStyle='#133f35';c.fillRect(0,0,1024,1024)
    c.strokeStyle='#ffc551';c.lineWidth=5;c.strokeRect(10,10,1004,237)
    write('Pomelo',437,119,489,205,'#fff4ce',true)
    write('YARD',817,135,288,119,'#faca57')
    for(const i of both){
      c.fillStyle='#fef2c6';c.fillRect(812-47,137+i*64,182,4)
    }
    c.save();c.translate(115,133)
    for(const [r,col] of [[81,'#f8ac35'],[70,'#ffefc1'],[62,'#ef7143']] as const){
      c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,TAU);c.fill()
    }
    for(let j=0;j<8;j++){
      c.rotate(PI/4);c.fillStyle='#ffefc1';c.fillRect(-2,0,4,64)
    }
    c.fillStyle='#86c372';c.beginPath();c.ellipse(26,-79,38,13,-.48,0,TAU);c.fill()
    c.restore()
    for(const [i,p] of stalls.entries()){
      const y=256+i*128
      c.fillStyle=['#ac3622','#125c4d','#1b666c','#ac530b'][i]
      c.fillRect(0,y,1024,128)
      c.strokeStyle='#f9d699';c.lineWidth=3;c.strokeRect(8,y+7,1008,114)
      write(p.name,512,y+66,925,97,'#ffefc9')
      write('✦',55,y+65,61,56,'#ffd879');write('✦',970,y+65,61,56,'#ffd879')
    }
    for(const [i,t] of ['Mango  $6','Hot corn','Limes','Melons'].entries()){
      const x=256*i
      c.fillStyle='#2d3933';c.fillRect(x,768,256,256)
      write(t,x+128,892,231,110,'#fff3c4',true)
    }
  })
}
function gate(frame:Batch,sign:Batch,lights:Batch,z:number){
  const h=z<yard.z?PI:0
  frame.frame(yard.x,tile,z,h);lights.frame(yard.x,tile,z,h)
  for(const s of both){
    const x=s*3.64
    frame.box(x,.42,0,.6,.84,.6,green).box(x,2.58,0,.25,4.54,.25,green)
    frame.box(x,4.88,0,.38,.095,.38,amber)
    frame.box(x,.84,0,.62,.055,.62,honey)
    frame.tube([x,2.7,0],[x-s*1.24,3.98,0],.061,honey)
  }
  frame.box(0,4.29,0,7.96,.27,.31,green)
  frame.box(0,4.39,0,5.85,1.55,.35,honey).box(0,5.21,0,6.04,.12,.54,green)
  for(const a of [0,PI]){
    sign.frame(yard.x,tile,z,h+a).panel(0,4.39,.183,5.7,1.42,white,0,.75,1,1)
  }
  for(let i=-12;i<=12;i++){
    lights.sphere(i*.235,3.58,.19,.047,.047,.047,cream,5)
  }
}
function canopy(b:Batch,p:Stand,index:number){
  b.frame(p.x,tile,p.z,p.yaw)
  const canopy=p.colour
  const peak=index===1?3.82:index===2?3.31:3.51
  for(const a of both)for(const s of both){
    const x=2.99*s,z=1.66*a
    b.box(x,1.39,z,.105,2.78,.105,green).box(x,.35,z,.165,.7,.165,honey)
    b.tube([x,2.05,z],[x-.61*s,2.64,z],.044,honey)
  }
  b.box(0,2.69,0,6.38,.18,3.92,cream)
  for(let i=0;i<15;i++){
    const x=-3.27+.436*i,x1=x+.437
    const col=i%2===0?canopy:cream
    b.quad([x,2.77,2.12],[x1,2.77,2.12],[x1,peak,0],[x,peak,0],col)
    b.quad([x,peak,0],[x1,peak,0],[x1,2.77,-2.12],[x,2.77,-2.12],col)
    for(const s of both){
      b.box(x+.218,2.69,2.1*s,.437,.21,.04,col)
      b.tube([x+.218,2.59,2.07*s],[x+.218,2.59,2.134*s],.218,col,10)
    }
  }
  for(const s of both){
    const x=3.27*s
    b.quad([x,2.69,2.12*s],[x,2.69,-2.12*s],[x,peak,0],[x,peak,0],canopy)
  }
  b.box(0,peak,0,6.58,.077,.094,canopy)
}
function crate(b:Batch,x:number,z:number,y:number,w:number,d:number){
  b.box(x,y+.084,z,w,.17,d,cedar)
  for(const s of both){
    b.box(x,y+.164,z+s*(d*.5-.021),w,.083,.043,honey)
    b.box(x+s*(w/2-.028),y+.21,z,.056,.095,d,honey)
  }
}
function counter(b:Batch,fine:Batch,sign:Batch,light:Batch,index:number){
  const p=stalls[index],rng=new Random(1751+index)
  for(const group of [b,fine,sign,light])group.frame(p.x,tile,p.z,p.yaw)
  const paint=p.colour
  b.box(0,.43,1.16,5.94,.86,1.06,paint)
  b.box(0,.878,1.17,6.09,.081,1.19,honey)
  b.box(0,.084,1.69,5.94,.116,.078,green)
  b.box(0,.54,-1.27,5.85,1.08,.72,cedar)
  b.box(0,1.32,-1.59,5.83,1.06,.086,green)
  for(let i=-10;i<=10;i++){
    b.box(i*.277,.45,1.694,.024,.67,.028,honey)
  }
  for(const s of both){
    b.box(s*2.7,.51,0,.5,1.02,2.86,honey)
    b.box(s*1.87,2.39,1.81,.058,.57,.053,iron)
    b.box(s*2.04,2.08,1.84,.054,.73,.045,iron)
    light.sphere(s*2.04,1.916,1.84,.098,.123,.098,cream,7)
    b.tube([s*2.04,1.96,1.84],[s*2.04,2.101,1.84],.224,green,12,.053)
    crate(b,s*1.85,-1.21,1.08,1.6,.58)
    for(let j=0;j<6;j++){
      const x=s*1.85+(j-2.5)*.237
      fine.tube([x,1.25,-1.18],[x,1.53,-1.18],.087,j%2?amber:paint,6,.061)
      fine.tube([x,1.53,-1.18],[x,1.601,-1.18],.041,cream,6)
    }
  }
  b.box(0,2.47,2.19,3.83,.55,.055,green)
  sign.panel(0,2.47,2.222,3.72,.47,white,0,1-(3+index)*.125,1,1-(2+index)*.125)
  const palette=[[0xf88723,0xffc530,0xd65729],[0xe7ad43,0xb25e37,0xfbe988],
    [0x74af38,0x2c883f,0xfad153],[0x99be41,0xd45137,0x498347]][index]
  for(let j=-2;j<=2;j++){
    const x=j*1.174
    if(index===1&&j===0){
      b.box(0,1.04,1.2,1.12,.239,.944,dark)
      for(let k=-5;k<6;k++)fine.tube([k*.095,1.16,.74],[k*.095,1.16,1.67],.016,iron,5)
      for(let k=-2;k<=2;k++)fine.tube([-.417,1.238,1.21+k*.166],[.415,1.238,1.21+k*.166],.076,k%2?honey:amber,8)
      continue
    }
    if(!index&&j===0){
      for(const s of both)for(let i=0;i<3;i++){
        const z=1.18+s*.189,x=(i-1)*.239
        fine.tube([x,.92,z],[x,1.17,z],.066,cream,8,.091)
        fine.sphere(x,1.172,z,.092,.032,.092,amber,7)
        fine.tube([x,1.17,z],[x+.036,1.29,z],.009,paint,5)
      }
      continue
    }
    crate(b,x,1.21,.921,1.114,.887)
    const big=index===3
    const n=big?3:5,r=big?.156:.099
    for(let row=0;row<3;row++)for(let k=0;k<n;k++){
      const u=x+(k-n*.5+.5)*r*2.04,v=1.2+(row-1)*r*2.08
      const y=1.082+r+rng.range(-.023,.029)
      fine.sphere(u,y,v,r,r*rng.range(.86,1.16),r,palette[(j+3+(k===2?1:0))%3],big?7:5)
      if((row+k)%4===1)fine.sphere(u+.025,y+r,v,.072,.016,.036,0x497332,5,[.21,0,.45])
    }
  }
  b.box(0,.573,1.756,1.42,.55,.072,cream)
  sign.panel(0,.573,1.798,1.34,.49,white,index*.25,0,(index+1)*.25,.25)
}

function paving(b:Batch){
  b.frame(yard.x,tile,yard.z)
  b.plane(0,0,0,yard.w,yard.d,0xd8b28e)
  for(let j=-13;j<=13;j++)b.plane(0,.002,j,yard.w,.019,0xb49176)
  for(let i=-9;i<=9;i++)b.plane(i,.003,0,.021,yard.d,0xb49176)
  for(const s of both){
    b.plane(2.68*s,.006,0,.28,26.6,green)
    b.plane(2.35*s,.006,0,.126,26.6,cream)
    for(let i=-12;i<=12;i++)b.plane(2.68*s,.008,i,.155,.155,amber)
    b.plane(0,.008,s*13.34,18.47,.25,green)
  }
  b.tube([0,.005,0],[0,.01,0],1.98,green,36)
  b.tube([0,.011,0],[0,.016,0],1.77,cream,36)
  b.tube([0,.017,0],[0,.022,0],1.53,0xe87c3f,36)
  for(let i=0;i<8;i++){
    b.frame(yard.x,tile+.024,yard.z,i*PI/4)
    b.plane(0,0,.762,.072,1.55,cream)
  }
}

export class PomeloView {
  readonly root=new T.Group()
  private detail=new T.Group()
  private glow=new T.MeshBasicMaterial({vertexColors:true})
  private pools=new T.MeshBasicMaterial({color:0xffbe6b,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  private finish=new T.MeshLambertMaterial({vertexColors:true})
  private build(){
    // The strings of lamps illuminate the coloured cloth and fruit locally.
    // Modulate the bounced light by the paint instead of adding a flat tint.
    this.finish.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        'totalEmissiveRadiance *= diffuseColor.rgb * (0.78 + 0.22 * inverseTransformDirection(normal,viewMatrix).y);')
    }
    const map=menu()
    const signs=new Batch(new T.MeshBasicMaterial({map}))
    const body=new Batch(this.finish),fine=new Batch(this.finish),lights=new Batch(this.glow)
    paving(body)
    for(const z of gates)gate(body,signs,lights,z)
    for(const [i,p] of stalls.entries()){
      canopy(body,p,i)
      counter(body,fine,signs,lights,i)
    }
    for(const z of [235.96,242,246,252.04]){
      body.frame(yard.x,tile,z);lights.frame(yard.x,tile,z)
      for(let j=-9;j<10;j++){
        const y=3.056+j*j*.008
        const x=j*.36
        body.tube([x,y,0],[x+.36,3.056+(j+1)**2*.008,0],.017,iron,4)
        body.tube([x,y,0],[x,y-.105,0],.021,iron,4)
        lights.sphere(x,y-.14,0,.072,.086,.072,j%3?cream:amber,5)
      }
    }
    this.pools.map=canvasTexture(128,128,c=>{
      const grad=c.createRadialGradient(64,64,0,64,64,64)
      grad.addColorStop(0,'white');grad.addColorStop(1,'transparent')
      c.fillStyle=grad;c.fillRect(0,0,128,128)
    })
    const pools=new Batch(this.pools)
    for(const p of stalls)pools.plane(p.x+p.side*2.2,tile+.034,p.z,6,9,white)
    pools.plane(yard.x,tile+.035,yard.z,9,22,white)
    const flat={receive:false,cast:false}
    body.finish(this.root,{name:'Pomelo Yard'})
    fine.finish(this.detail,{name:'Market produce',cast:false})
    signs.finish(this.root,{...flat,name:'Hand-painted signs'})
    lights.finish(this.root,{...flat,name:'Festoon lamps'})
    pools.finish(this.root,{...flat,name:'Warm paving light'})
    this.root.add(this.detail)
  }
  update(g:Game,q:QualityControl,night:number,contacts:Contacts,outdoors:boolean){
    const d=distSq(g.p,yard)
    this.root.visible=outdoors&&d<sq(q.cheap?141:234)&&q.visible(yard,2.1,18,16)
    if(!this.root.visible)return
    if(!this.root.children.length)this.build()
    this.detail.visible=d<sq(q.cheap?36:61)
    this.glow.color.setScalar(.86+2.3*night)
    this.pools.opacity=night*.33
    this.finish.emissive.setRGB(.46*night,.339*night,.214*night)
    if(d<sq(38))for(const p of stalls)contacts.add(p.x,tile+.028,p.z,0,5.41,8.2)
  }
}
