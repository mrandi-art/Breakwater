import * as T from 'three'
import {cos,distSq,mix,PI,sin,sq,TAU} from '../core/math'
import {barriers,beachLevel,canopy,canopyY,deckLevel,hut,pearlPosts,platform,stairEnd,stairway,steps,tread,treadX,treadY} from '../world/pearl'
import type {Post} from '../world/pearl'
import type {Game} from '../sim/game'
import type {Contacts} from './cars'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import {Loungers} from './beach-gear'
import {Batch,canvasTexture,shade} from './mesh'
import type {XYZ} from './mesh'

const white=0xf9f0dc,ivory=0xfff5de,steel=0x99a3a1,ink=0x183543,timber=0xb1875b,coral=0xf6522f
const hw=platform.w/2,hd=platform.d/2,y=deckLevel
function nameplates(){
  return canvasTexture(2048,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    for(const post of pearlPosts){
      const id=post.number-1
      c.save()
      c.translate((id%2)*1024,Math.floor(id/2)*256)
      c.fillStyle='#f7f1d9';c.fillRect(0,0,1024,256)
      c.fillStyle='#16384a';c.fillRect(11,11,1002,234)
      c.fillStyle='#fbf1d7'
      c.font='700 124px "Barlow Condensed"'
      c.fillText('LIFEGUARD',383,96,668)
      c.font='700 51px "Archivo Variable"'
      c.fillText(post.name.toUpperCase(),383,198,656)
      c.fillStyle='#ee674d';c.fillRect(764,26,229,204)
      c.fillStyle='#fff5d8';c.font='700 201px "Barlow Condensed"'
      c.fillText(String(post.number).padStart(2,'0'),878,116,210)
      c.restore()
    }
  })
}

function rails(b:Batch,p:Post,near:boolean){
  for(const edge of barriers(p)){
    if(edge.type!=='rail'||edge.w===tread)continue
    const x=edge.x-p.x,z=edge.z-p.z
    const horizontal=edge.w>edge.d
    const width=horizontal?edge.w:edge.d
    b.frame(x,y,z,horizontal?0:PI/2)
    b.box(0,.987,0,width+.024,.094,.138,p.trim)
    if(near){
      b.box(0,1.038,0,width+.036,.022,.147,white)
      b.box(0,.196,0,width,.077,.082,ivory)
      b.box(0,.568,0,width,.047,.055,white)
    }
    const count=Math.ceil(width/(near?1.476:3.4))
    for(let j=0;j<=count;j++){
      const px=(width-.113)*(j/count-.5)
      b.box(px,.475,0,.102,.979,.102,white)
      if(near)b.box(px,.056,0,.129,.126,.129,p.trim)
    }
  }
  b.frame()
}

function stepsAndDeck(b:Batch,p:Post,near:boolean){
  const fascia=shade(p.trim,.76)
  b.box(0,(y-.48)*.5,0,platform.w-.239,y+.142,platform.d-.246,fascia,p.trim)
  b.box(0,y-.173,0,platform.w+.06,.225,platform.d+.067,white)
  if(near){
    const boards=27
    b.box(0,y-.032,0,platform.w,.055,platform.d,0x563e2d)
    for(let j=0;j<boards;j++){
      const pitch=platform.d/boards
      b.box(0,y-.03,-hd+pitch*(j+.5),platform.w,.06,pitch-.006,shade(timber,.91+.076*cos(j*46)))
    }
    // Boarded-up lower storage, end battens and corner pilings.
    for(let j=0;j<4;j++){
      const yaw=j*PI*.5,w=j%2?platform.d:platform.w,r=(j%2?hw:hd)-.11
      b.frame(sin(yaw)*r,0,cos(yaw)*r,yaw)
      for(let i=0;i<9;i++)b.box(0,.196+i*.163,0,w-.34,.151,.032,shade(p.trim,.89+.054*sin(i*33)))
      for(const d of [-1,1])for(const px of [1.46,w*.5-.2]){
        b.box(d*px,.76,0,.166,2,.124,shade(p.trim,.54),p.trim)
        b.box(d*px,1.589,.014,.172,.11,.153,white)
      }
      b.box(0,.871,.016,2.54,1.239,.094,shade(p.trim,.56))
      for(const d of [-1,1]){
        b.box(.614*d,.871,.064,1.211,1.13,.048,shade(p.trim,1.17))
        b.box(.12*d,.926,.111,.126,.054,.051,steel)
        for(let n=0;n<4;n++)b.box(.614*d,1.095+n*.062,.093,.861,.021,.048,ink)
      }
    }
    b.frame()
  }else b.box(0,y-.03,0,platform.w,.06,platform.d,timber)

  const mid=stairway.z
  // Inclusive slab heights match the queried treads to the millimetre.
  if(near){
    for(let j=0;j<steps;j++){
      const x=treadX(j),top=treadY(j)
      b.box(x,(top-.072)*.5,mid,tread+.002,top-.072,stairway.d,shade(p.trim,.74),p.trim)
      b.box(x,top-.039,mid,tread+.03,.078,stairway.d+.05,timber)
      b.box(x+tread*.5-.029,top-.012,mid,.048,.025,stairway.d+.064,0xf5d077)
    }
  }else{
    const x=stairEnd
    b.quad([hw,y,mid+1.05],[x,beachLevel,mid+1.05],[x,beachLevel,mid-1.05],[hw,y,mid-1.05],timber)
  }
  for(const d of [-1,1]){
    const z=mid+d*stairway.d*.5
    for(const lift of near?[.13,.508,.985]:[.985]){
      b.tube([hw,y+lift,z],[stairEnd,beachLevel+lift,z],lift>.94?.062:.039,lift>.94?p.trim:white,near?8:4)
    }
    const posts=near?4:2
    for(let j=0;j<=posts;j++){
      const t=j/posts
      b.box(mix(hw,stairEnd,t),mix(y,beachLevel,t)+.497,z,.113,1.08,.113,white)
    }
    if(near){
      b.tube([stairEnd+.128,.102,mid+d*.777],[stairEnd+.128,1.09,mid+d*.777],.089,p.trim,9,.083)
      b.tube([stairEnd+.128,.935,mid+d*.777],[stairEnd+.128,1.02,mid+d*.777],.091,0xffcb42,9)
    }
  }
  rails(b,p,near)
}

function roof(b:Batch,p:Post,near:boolean){
  // The broad roof climbs toward the water, shading the west-facing windows.
  const {left,right,reach}=canopy
  const elevation=canopyY
  const roof=(x:number,d:number,offset=0):XYZ=>[x,elevation(x)+offset,hut.z+d*reach]
  b.quad(roof(left,1),roof(right,1),roof(right,-1),roof(left,-1),p.roof)
  b.quad(roof(left,-1,-.19),roof(right,-1,-.19),roof(right,1,-.19),roof(left,1,-.19),shade(timber,.76))
  for(const d of [-1,1]){
    const x=d===1?right:left
    b.box(x,elevation(x)-.089,hut.z,.171,.235,2*reach+.076,p.roof)
    if(near){
      b.box(x+d*.035,elevation(x)-.158,hut.z,.16,.054,2*reach+.082,ivory)
      b.box(x+d*.045,elevation(x)-.012,hut.z,.172,.027,2*reach+.086,shade(p.roof,1.31))
    }
    const start=d===1?left:right,end=d===1?right:left
    b.quad(roof(start,d,-.19),roof(end,d,-.19),roof(end,d),roof(start,d),p.roof)
    if(near){
      b.quad(roof(start,d*1.001,-.169),roof(end,d*1.001,-.169),roof(end,d*1.001,-.118),roof(start,d*1.001,-.118),ivory)
      {
        const z=hut.z+d*1.688
        b.tube([-.996,y+1.771,z],[-2.429,elevation(-2.429)-.18,z],.083,p.trim,4)
        b.tube([-.996,y+1.901,z],[-2.354,elevation(-2.354)-.19,z],.044,ivory,5)
      }
    }
  }
  if(!near)return
  for(let i=-7;i<=7;i++){
    const z=hut.z+i*.288
    b.tube([left,elevation(left)+.004,z],[right,elevation(right)+.004,z],.021,shade(p.roof,.8),4)
  }
  for(let i=0;i<10;i++){
    const x=mix(left+.182,right-.182,i/9)
    b.box(x,elevation(x)-.226,hut.z,.084,.084,2*reach,p.trim)
  }
  for(const d of [-1,1])b.box(-2.81,y+1.641,hut.z+d*1.97,.126,3.28,.126,ivory)
}

function cabin(b:Batch,p:Post,near:boolean,glass?:Batch,signs?:Batch,lights?:Batch){
  // Storage below and the enclosed watch room use the same dimensions as
  // the gameplay solids. A clear open path runs around the ocean side.
  b.box(hut.x,y+1.21,hut.z,hut.w,2.42,hut.d,shade(p.colour,.71),p.colour)
  for(let side=0;side<4;side++){
    const yaw=side*PI*.5
    const width=side%2?hut.d:hut.w,r=(side%2?hut.w:hut.d)*.5
    const x=hut.x+sin(yaw)*r,z=hut.z+cos(yaw)*r
    for(const part of [b,glass,signs,lights])part?.frame(x,y,z,yaw)
    const slope=(left:number)=>canopyY(x+cos(yaw)*left)-y-.167
    const w=width/2
    b.quad([-w,2.4,0],[w,2.4,0],[w,slope(w),0],[-w,slope(-w),0],p.colour)
    const door=side===0
    const start=door?-w+1.138:-w+.149,end=w-.149
    const ww=end-start,c=(start+end)/2
    b.box(0,.149,.028,width+.052,.178,.086,p.trim)
    b.box(0,.249,.029,width+.06,.065,.092,ivory)
    b.box(c,1.7,.03,ww+.109,1.319,.12,p.trim)
    const panes=glass??b
    panes.panel(c,1.706,.093,ww,1.182,0x193942,0,0,1,1,near?0x65828b:0x30525e)
    b.box(c,1.049,.112,ww+.264,.087,.231,ivory)
    b.box(0,2.357,.056,width+.137,.126,.155,white)
    for(const d of [-1,1])b.box(d*(w-.046),1.223,.025,.107,2.4,.154,ivory)
    if(!near)continue
    for(let i=0;i<5;i++)b.box(c,.361+i*.145,.003,ww+.116,.139,.036,shade(p.colour,.882+i*.026))
    const count=side%2===0?4:3
    for(let j=0;j<=count;j++){
      const xpos=mix(start,end,j/count)
      b.box(xpos,1.705,.108,.061,1.229,.055,p.trim)
      b.box(xpos,1.705,.138,.022,1.213,.016,0x49656b)
    }
    b.box(c,2.062,.105,ww,.054,.04,p.trim)
    for(let j=0;j<3;j++)b.box(c,2.181+j*.06,.11,ww,.019,.024,shade(p.trim,1.23))
    if(door){
      const px=-w+.606
      b.box(px,1.191,.027,1.022,2.336,.115,ivory)
      b.box(px,1.183,.079,.89,2.243,.065,p.trim)
      panes.panel(px,1.72,.123,.667,.849,0x48666e)
      b.box(px-.319,1.055,.151,.191,.036,.076,steel)
      for(let k=0;k<6;k++)b.box(px,.32+k*.088,.115,.681,.033,.037,shade(p.trim,.58))
    }
    b.box(c,2.494,.12,1.404,.101,.177,ink)
    lights!.box(c,2.483,.213,1.283,.055,.029,0xffe7aa)
  }
  // Present the station number outside the guardrails from both approaches.
  for(const d of [-1,1]){
    const z=d===1?-1.442:0
    b.frame(d*hw,y,z,d*PI*.5)
    if(near){
      const u=(p.number-1)%2*.5,v=1-Math.floor((p.number-1)/2)*.25
      signs!.frame(d*hw,y,z,d*PI*.5)
      b.box(0,.559,.05,2.866,.788,.083,ivory)
      signs!.panel(0,.559,.094,2.802,.748,white,u+.002,v-.248,u+.498,v-.002)
      for(const x of [-1.381,1.381])for(const dy of [.217,.901])
        b.box(x,dy,.097,.026,.026,.012,steel)
    }else{
      b.box(0,.559,.052,2.852,.788,.086,white)
      b.panel(-.338,.559,.098,2.05,.681,ink)
      b.panel(1.042,.559,.098,.609,.681,coral)
    }
  }
  b.frame();glass?.frame();signs?.frame();lights?.frame()
  roof(b,p,near)
}

const mast={x:-1.914,z:hut.z+1.373,top:y+5.717}
function gear(b:Batch,p:Post,near:boolean){
  b.tube([mast.x,y+3.212,mast.z],[mast.x,mast.top,mast.z],.044,white,near?9:5)
  if(!near){
    b.frame(mast.x,mast.top,mast.z,-.55)
    b.box(.648,-.317,0,1.288,.363,.041,0xff392b)
    b.box(.648,-.683,0,1.288,.369,.041,0xffce33)
    b.frame()
    return
  }
  b.tube([mast.x,y+3.196,mast.z],[mast.x,y+3.658,mast.z],.107,steel,9)
  b.sphere(mast.x,mast.top,mast.z,.073,.073,.073,0xf2bb51,9)
  for(const d of [-1,1]){
    const z=hut.z+d*.476
    b.tube([1.811,y+2.87,z],[1.811,y+4.933,z],.031,steel,6,.014)
    for(let j=0;j<4;j++)b.tube([1.481,y+4.352+j*.134,z],[2.141,y+4.352+j*.134,z],.016,ivory,6)
  }
  // Painted rescue boards secured to the shuttered side of the station.
  b.frame(-1.069,.84,hd-.018)
  for(let k=0;k<2;k++){
    const dy=k*.56-.218
    const col=k===0?0xf6b62f:0xffeac1
    const board=(z:number,t:number)=>[1.448*cos(t)-.408,dy+.225*sin(t),z] as XYZ
    for(let i=0;i<24;i++){
      const a=TAU*i/24,f=TAU*(i+1)/24
      b.quad(board(.11,a),board(.11,f),board(.123,f),board(.123,a),shade(col,.76))
      const n=b.count
      for(const point of [[-.408,dy,.123] as XYZ,board(.123,a),board(.123,f)])b.vertex(...point,0,0,1,col)
      b.idx.push(n,n+1,n+2)
    }
    b.panel(-.408,dy,.13,2.693,.036,k?coral:p.trim)
    for(const x of [-1.27,.425])b.box(x,dy,.134,.082,.428,.04,p.trim)
    b.box(.22,dy,.145,.081,.414,.028,coral)
  }
  // Floats face both the stair landing and the sea. Raised contrasting
  // bands stay visible from the ground.
  for(const d of [-1,1]){
    b.frame(d*(hw+.091),y+.61,d===1?.48:2.285,d*PI*.5)
    b.ring(0,0,0,.354,.074,coral,[0,0,0],32)
    b.ring(0,0,-.012,.467,.011,white,[0,0,0],32)
    for(let i=0;i<4;i++){
      const a=PI*(.25+i*.5)
      b.tube([.352*cos(a-.171),.352*sin(a-.171),0],[.352*cos(a+.171),.352*sin(a+.171),0],.082,white,9)
    }
  }
  b.frame()
}

function station(p:Post,m:Materials,near:boolean,sign?:T.Material,lamp?:T.Material,windows=m.glass){
  const root=new T.Group()
  root.name=p.name+(near?' · deck':' · silhouette')
  root.position.set(p.x,0,p.z)
  const b=new Batch(m.solid)
  const glass=near?new Batch(windows):undefined,signs=near?new Batch(sign):undefined,lights=near?new Batch(lamp):undefined
  stepsAndDeck(b,p,near)
  cabin(b,p,near,glass,signs,lights)
  gear(b,p,near)
  b.finish(root,{name:'Lifeguard station'})
  glass?.finish(root,{cast:false,name:'Station windows'})
  signs?.finish(root,{cast:false,name:'Station number'})
  lights?.finish(root,{cast:false,name:'Station light'})
  return root
}

export function stationBody(p:Post,m:Materials){
  return station(p,m,true,m.solid,m.solid)
}

/** A pinned hoist, a loose trailing edge and two different wave speeds.
 * Vertices are shared so the cloth shades smoothly across the wind crests. */
function pennant(material:T.Material){
  const geo=new T.PlaneGeometry(1,1,14,7)
  const pos=geo.attributes.position as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  const uv=geo.attributes.uv,colour=new T.BufferAttribute(new Float32Array(3*pos.count),3)
  geo.setAttribute('color',colour)
  const red=new T.Color(0xff392b),gold=new T.Color(0xffce33)
  for(let i=0;i<pos.count;i++){
    const c=uv.getY(i)>.5?red:gold
    colour.setXYZ(i,c.r,c.g,c.b)
  }
  geo.boundingSphere=new T.Sphere(new T.Vector3(.56,-.48,.35),1.34)
  const cloth=new T.Mesh(geo,material)
  cloth.name='Surf flag'
  cloth.position.set(mast.x,mast.top-.115,mast.z)
  cloth.castShadow=true
  function wave(t:number,storm:number){
    const phase=t*6.9+storm*1.96
    for(let i=0;i<pos.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      const roll=sin(9.175*u-phase+.85*v),fold=sin(16*u-1.56*phase-1.41*v)
      const flutter=u*(.121*roll+.073*fold+.138*sin(phase*.416))*(1+.35*storm)
      pos.setXYZ(i,.031+1.13*u-.533*flutter,-.764*(1-v)-(.253-storm*.179)*u*u+.086*roll*u,.694*u+.846*flutter)
    }
    pos.needsUpdate=true
    geo.computeVertexNormals()
  }
  return {cloth,wave}
}

function cabinWindows(m:Materials){
  const panes=m.glass.clone()
  panes.customProgramCacheKey=m.glass.customProgramCacheKey
  panes.onBeforeCompile=m.glass.onBeforeCompile
  panes.emissive.set(0xffdcaa)
  panes.emissiveMap=canvasTexture(512,256,c=>{
    const glow=c.createRadialGradient(216,28,12,242,39,255)
    glow.addColorStop(0,'#fff2d7');glow.addColorStop(.6,'#f0bf8d');glow.addColorStop(1,'#ac6c47')
    c.fillStyle=glow;c.fillRect(0,0,512,256)
    c.fillStyle='#fff8e1';c.fillRect(162,53,205,12)
    c.fillStyle='#976744';c.fillRect(162,49,205,5)
    c.fillStyle='#66443a';c.fillRect(0,149,101,8)
    for(let j=0;j<7;j++)c.fillRect(5+j*12,97+2*(j%3),10,52)
    c.fillStyle='#372527';c.fillRect(0,218,512,38)
    c.fillRect(332,139,115,71);c.fillRect(381,209,16,9)
    for(const x of [60,86,121]){
      c.fillRect(x,175,17,43);c.fillRect(x+5,167,7,10)
    }
  })
  return panes
}

export class PearlBeach {
  root=new T.Group()
  private seats:Loungers
  private stations
  private windows:T.MeshPhongMaterial
  private lamp=new T.MeshBasicMaterial({vertexColors:true})
  constructor(m:Materials){
    this.root.name='Pearl Beach patrol'
    this.seats=new Loungers(m)
    this.root.add(this.seats.root)
    const sign=new T.MeshLambertMaterial({map:nameplates(),vertexColors:true})
    const windows=this.windows=cabinWindows(m)
    const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    this.stations=pearlPosts.map(p=>{
      const near=station(p,m,true,sign,this.lamp,windows),far=station(p,m,false)
      const flag=pennant(cloth)
      near.add(flag.cloth)
      this.root.add(near,far)
      return {p,near,far,flag}
    })
  }
  update(g:Game,q:QualityControl,night:number,contacts:Contacts){
    const range=q.cheap?165:360
    this.root.visible=g.p.x<=pearlPosts[0].x+range
    if(!this.root.visible)return
    this.seats.update(g.p,q)
    this.windows.emissiveIntensity=.02+night*.72
    this.lamp.color.setScalar(.298+1.648*night)
    for(const {p,near,far,flag} of this.stations){
      const d2=distSq(g.p,p)
      const visible=d2<sq(range)&&q.visible(p,3.61,10.26,21)
      near.visible=visible&&d2<sq(q.cheap?45:90)
      far.visible=visible&&!near.visible
      if(!near.visible)continue
      flag.wave(g.time+p.number*3.31,g.rain)
      contacts.add(p.x+hut.x,y,p.z+hut.z,0,7.28,6.41)
    }
  }
}
