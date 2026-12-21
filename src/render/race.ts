import * as T from 'three'
import {abs,cos,distSq,PI,sign,sin,smooth,sq} from '../core/math'
import type {Game} from '../sim/game'
import {twinBridges} from '../world/course'
import type {Materials} from './materials'
import {Batch,canvasTexture} from './mesh'
import type {XYZ} from './mesh'

const ink=0x132b37,white=0xfffbdf,mint=0x78fed4,yellow=0xffbb45,rack=0x343b45
const emissive=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide})
const decal=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,depthWrite:true})
function raceAtlas(){
  const tex=canvasTexture(2048,512,c=>{
    const navy='#10232f',sea='#133748',green='#8bffce',paper='#fff7da'
    c.fillStyle=navy;c.fillRect(0,0,2048,512)
    c.textAlign='center';c.textBaseline='middle'
    function checks(x:number,y:number,w:number,h:number,dim:number){
      for(let j=0;j<h;j++)for(let k=0;k<w;k++){
        c.fillStyle=(j+k)%2?paper:navy
        c.fillRect(x+k*dim,y+j*dim,dim,dim)
      }
    }
    c.fillStyle=sea;c.fillRect(0,0,2048,228)
    checks(0,0,5,4,57);checks(2048-5*57,0,5,4,57)
    c.save();c.transform(1,0,-.31,1,33,0)
    for(const x of [310,347,1665,1702]){
      c.fillStyle=green;c.fillRect(x,0,20,228)
    }
    c.restore()
    c.font='italic 900 198px "Barlow Condensed"'
    c.fillStyle=paper;c.fillText('TWIN',718,106,482)
    c.fillStyle=green;c.fillText('BRIDGES',1264,106,664)
    c.fillStyle=green;c.fillRect(0,245,1264,267)
    checks(0,245,3,4,67)
    c.font='italic 900 184px "Barlow Condensed"'
    c.fillStyle=navy;c.fillText('SUNPORT',676,366,795)
    c.save();c.transform(1,0,-.29,1,141,0)
    c.fillRect(1073,245,32,267);c.fillRect(1122,245,14,267)
    c.restore()
    c.fillStyle=paper;c.fillRect(1280,246,768,266)
    c.fillStyle=navy;c.font='italic 900 164px "Barlow Condensed"'
    c.fillText('FINISH',1664,375,697)
  })
  return new T.MeshBasicMaterial({map:tex,toneMapped:false})
}

function startLine(m:Materials,art:T.Material){
  const root=new T.Group(),truss=new Batch(m.detail),lights=new Batch(emissive)
  const banners=new Batch(art),floor=new Batch(decal)
  // The timing bridge sits above the roadway. It has no posts in a driving lane.
  for(const side of [-1,1]){
    const x=side*7.92
    truss.box(x,.28,0,.85,.52,1.24,ink)
    truss.box(x,.56,0,.73,.084,1.14,yellow)
    for(const z of [-.34,.34]){
      for(const dx of [-.2,.2])truss.tube([x+dx,.52,z],[x+dx,6.24,z],.046,rack,6)
      for(let i=0;i<9;i++){
        const side=i%2===0?.2:-.2
        truss.tube([x-side,.56+i*.626,z],[x+side,1.186+i*.626,z],.033,0xaab4bb,5)
      }
    }
    truss.box(x,2.65,.37,.64,4.19,.13,ink)
    lights.box(x-side*.268,2.61,.452,.07,4.04,.028,mint)
    for(let j=0;j<7;j++)lights.box(x+.043*side,.86+.19*j,.442,.313,.082,.035,white)
    for(const z of [-.29,.29]){
      for(const y of [4.95,6.14])truss.tube([-8.12,y,z],[8.12,y,z],.047,rack,6)
    }
  }
  for(let j=0;j<28;j++){
    const x=-8.12+j*.58
    truss.tube([x,6.14,-.25],[x+.58,4.97,-.25],.035,rack,6)
  }
  truss.box(0,5.56,0,16.41,1.31,.42,ink)
  lights.box(0,4.884,0,16.25,.061,.666,mint)
  lights.box(0,6.268,0,16.25,.058,.666,yellow)
  for(const side of [-1,1]){
    banners.frame(0,0,0,side===1?0:PI)
    banners.panel(0,5.565,.365,16.17,1.33,white,0,284/512,1,1)
  }
  for(let z=-1;z<=1;z++)for(let j=-20;j<20;j++){
    floor.plane((j+.5)*.38,.024,z*.38,.381,.381,(j+z)%2?0xfff4d5:0x1b2026)
  }
  for(const x of [-1.94,1.94]){
    for(const z of [4,12])for(const s of [-1,1]){
      floor.plane(x+.92*s,.021,z,.77,.084,white)
      floor.plane(x+1.26*s,.021,z-.335,.074,.74,white)
    }
  }
  truss.finish(root);lights.finish(root,{cast:false})
  banners.finish(root,{cast:false});floor.finish(root,{cast:false,receive:false,order:1})
  return root
}

function featherFlags(m:Materials,art:T.Material){
  const root=new T.Group()
  const supports=new Batch(m.detail),cloth=new Batch(art)
  for(const side of [-1,1])for(const z of [-5,5]){
    const x=8.56*side
    supports.box(x,.198,z,.52,.19,.52,ink)
    supports.tube([x,.249,z],[x,4.23,z],.028,ink,7)
    const pos=(y:number,edge:number):XYZ=>[
      x+side*(edge*(.725-.26*smooth(3.85,4.34,y))+.034*sin(y*3.4)),
      y+.126*edge*smooth(3,4.3,y),z+sin(y*4.7+.4)*edge*.078+edge*.202]
    for(let j=0;j<12;j++){
      const bottom=.639+j*.3,top=bottom+.3
      const u=j/12*1263/2048,v=(j+1)/12*1263/2048
      cloth.quad(pos(bottom,0),pos(top,0),pos(top,1),pos(bottom,1),white,u,0,v,.519)
      cloth.quad(pos(bottom,1),pos(top,1),pos(top,0),pos(bottom,0),white,u,0,v,.519)
    }
  }
  supports.finish(root);cloth.finish(root)
  return root
}

function beacon(m:Materials,turn:number){
  const root=new T.Group()
  const b=new Batch(m.detail)
  const lamp=new Batch(emissive),floor=new Batch(decal)
  const tone=turn?yellow:mint
  const shift=turn?11:0
  for(const side of [-1,1]){
    const x=side*7.55
    b.box(x,.18,shift,.58,.36,.815,ink)
    b.box(x,1.886,shift,.32,3.333,.312,ink)
    lamp.box(x-.142*side,1.934,shift,.112,3.36,.28,tone)
    lamp.box(x,3.599,shift,.386,.159,.344,white)
    for(const y of [.47,.67,.87,1.07])lamp.box(x,y,shift+.164,.29,.079,.044,tone)
    if(turn){
      const sx=side*9.66
      for(const xx of [-.52,.52])b.tube([sx+xx,0,-9.4],[sx+xx,2.94,-9.4],.061,rack,6)
      b.box(sx,2.177,-9.43,2.64,1.43,.13,ink)
      lamp.panel(sx,2.177,-9.353,2.52,1.301,tone)
      lamp.panel(sx,2.177,-9.337,2.394,1.172,ink)
      for(const i of [-.73,0,.73]){
        const h=sx+i
        for(const k of [-1,1]){
          const y=2.175
          lamp.quad([h+.039*turn,y,-9.311],[h+.383*turn,y,-9.311],
            [h-.112*turn,y+k*.493,-9.311],[h-.456*turn,y+k*.493,-9.311],tone)
        }
      }
    }
  }
  if(turn){
    for(let j=0;j<10;j++){
      const t=j/9
      const ang=t*PI*.5*turn
      const x=turn*12*(1-cos(ang))
      const z=12*(1-abs(sin(ang)))
      for(const k of [-1,1]){
        floor.frame(x,.033,z,-ang)
        const mid:XYZ=[0,0,-.694],end:XYZ=[k*.942,0,.006]
        if(k===1)floor.quad(mid,end,[.942,0,.48],[0,0,-.204],tone)
        else floor.quad(end,mid,[0,0,-.204],[-.942,0,.48],tone)
      }
    }
  }else {
    for(const z of [-.068,.068])floor.plane(0,.025,z,15.32,.063,tone)
    for(let j=0;j<24;j++)floor.plane((j-11.5)*.61,.026,.381,.337,.33,white)
  }
  b.finish(root);lamp.finish(root,{cast:false,receive:false})
  floor.finish(root,{cast:false,receive:false,order:1})
  return root
}

export class RaceSigns {
  root=new T.Group()
  grid:T.Group
  flags:T.Group
  posts:T.Group[]=[]
  constructor(m:Materials){
    const art=raceAtlas()
    this.grid=startLine(m,art)
    this.flags=featherFlags(m,art)
    const p=twinBridges.bends[0]
    for(const item of [this.grid,this.flags]){
      this.root.add(item)
      item.position.set(p.x,0,p.z)
      item.rotation.y=-p.h
    }
    const prototypes=[beacon(m,-1),beacon(m,0),beacon(m,1)]
    for(const gate of twinBridges.gates){
      const item=prototypes[sign(gate.turn)+1].clone()
      item.rotation.y=-gate.h
      item.position.set(gate.x,0,gate.z)
      this.root.add(item)
      this.posts.push(item)
    }
  }
  update(g:Game,outdoors:boolean){
    const race=g.jobs.race
    const d2=distSq(g.p,twinBridges.bends[0])
    this.root.visible=outdoors&&(race.active||d2<sq(145))
    if(!this.root.visible)return
    this.grid.visible=(race.active||g.time<race.finishUntil)&&d2<sq(237)
    this.flags.visible=d2<sq(145)
    for(let i=0;i<this.posts.length;i++){
      const gate=race.course.gates[i]
      this.posts[i].visible=race.active&&!gate.finish&&i>=race.nextGate-1&&i<=race.nextGate+1&&distSq(g.p,gate)<sq(207)
    }
  }
}
