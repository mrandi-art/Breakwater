import {orlaId} from '../world/orla'
import {faceBasis,family,masses} from '../world/districts'
import {envelope,flute,roof} from './building-profile'
import * as T from 'three'
import { abs, distSq, floor, min, Random, sq } from '../core/math'
import type { Point } from '../core/math'
import { STORE_NAMES } from '../world/city'
import type { City, Block } from '../world/city'
import { Batch, shade, tint, disposeGeometry } from './mesh'
import type { QualityControl } from './quality'
import type { Materials } from './materials'
import { bayX, facadePlan, porch, storeyY, windowPane } from './facades'
import { brickwork, gallery, house, rooftopDetail, serviceDoors, streetIdentity, warehouse } from './building-detail'
import { ShopWindows } from './shop-windows'
import { signLetters, storefront } from './storefronts'

const trimDark=0x343538, ivory=0xfff4de
const panes = [0x1c3842,0x223641,0x344853,0x44515a,0x394952,0x2f414d,0x173141]
const neon = [0xff6f49,0x45ded3,0xe5739d,0xedd18c,0xff9065,0x67d4de]
const signWidth=(sign:number,span:number)=>min(span*.49,STORE_NAMES[sign].length*.88+1.8)

function baseBuildings(block:Block,m:Materials) {
  const group=new T.Group()
  const wall=new Batch(block.style==='brick'?m.brick:m.wall)
  const solid=new Batch(m.solid)
  const glass=new Batch(m.buildingGlass)
  const distant:number[]=[]
  wall.uvScale=block.style==='brick'?6.8:5.6
  for(const b of block.buildings) {
    if(b.id===orlaId)continue
    const r=new Random(b.seed),design=family(b),levels=masses(b)
    const tower=b.style==='tower',resort=b.style==='resort',villa=b.style==='villa',dock=b.style==='dock'
    const glassColor=design==='needle'?0x245570:design==='exchange'?0x2e5254:r.pick(panes)
    for(const level of levels){
      const {first,end,bottom,top}=level
      solid.panelBoxes=false
      envelope(wall,solid,glass,b,level,design,glassColor)
      for(let k=0;k<4;k++){
        const f=faceBasis(b,k,level)
        const side=k===1||k===3
        // Rounded corner rooms continue down the alley. The other party
        // walls receive windows only where there is an exposed return.
        const hidden=side&&abs(f.z-block.z)<block.d*.5-10
        if(hidden&&!tower&&!resort&&!level.radius)continue
        for(const q of [solid,glass])q.frame(f.x,0,f.z,f.yaw)
        const span=f.w
        const layout=facadePlan(b,span)
        const {bays,width,height,pitch,run,ribbon}=layout
        solid.panelBoxes=true
        if(tower||resort){
          const low=first?bottom:4.12
          const slim=design==='needle',scallop=design==='flutes'
          solid.box(0,top-.45,.06,span,.33,.25,b.trim)
          for(let i=0;i<=bays;i+=slim?1:2){
            const x=i*pitch-run/2
            if(scallop&&k===0&&!first){
              flute(solid,x,top,abs(i/bays-.5)*2,b.trim)
              continue
            }
            const color=slim?0xb6ced5:scallop?ivory:b.wall
            solid.box(x,(top+low)/2,.16,slim?.14:.36,top-low,.42,shade(color,.68),color)
          }
        }
        if(dock){
          windowPane(glass,b,layout,k,1,0,0x31454e)
          for(let i=0;i<=bays;i++)solid.box(i*pitch-run/2,top*.5,.044,.235,top,.16,0x535853)
          solid.panel(0,6.82,.13,span-.16,.48,design==='port-office'?0xe27c38:0x39555a)
          continue
        }
        for(let j=villa?0:Math.max(1,first);j<end;j++){
          const y=storeyY(j)
          if(ribbon){
            windowPane(glass,b,layout,k,j,0,glassColor)
            const plate=design==='veranda'
            solid.box(0,y-height/2-.09,plate?.54:.12,span-.72,plate?.26:.18,plate?1.19:.26,resort?ivory:b.trim)
          }else{
            for(let i=0;i<bays;i++){
              if(porch(layout,k,j,i))continue
              const x=bayX(layout,i)
              const col=r.chance(.2)?tint(glassColor,0xbaa591,r.range(.13,.27)):glassColor
              windowPane(glass,b,layout,k,j,i,col)
              if(k===0||j<=3)solid.box(x,y-height/2-.065,.095,width+.19,.12,.22,b.style==='brick'?0x9d8e7c:ivory)
            }
          }
        }
        if(!first&&!villa){
          if(k===0||side){
            solid.box(0,4.37,.12,span+.09,.29,.34,ivory)
            solid.box(0,4.14,.105,span+.06,.14,.21,b.trim)
            // Keep fallback glass last. Only street faces are replaced by
            // the detailed displays when the block streams in.
            glass.panel(0,1.83,.026,span-1.03,3.4,0x172128,0,0,1,1,0x374348)
            if(k===0||!hidden)distant.push(...glass.idx.splice(-6))
          }
          solid.box(0,.28,.035,span,.5,.031,shade(b.trim,.59))
        }
      }
      glass.frame();solid.frame()
    }
    solid.panelBoxes=false
    const upper=levels[levels.length-1]
    roof(solid,b,upper,design)
    if(resort||b.style==='deco'){
      // Preserve the silhouette when lettering streams out at driving distance.
      const f=faceBasis(b,0,upper),width=signWidth(b.sign,f.w)
      solid.frame(f.x,0,f.z,f.yaw)
      solid.box(0,b.h+.88,.43,width+1.47,2.27,.34,shade(b.trim,.49))
      solid.panel(0,b.h+.94,.651,width+1.28,2.04,0x243c42)
      solid.frame()
    }
  }
  wall.finish(group,{name:'Stucco'})
  solid.finish(group,{name:'Architectural trim'})
  const permanent=glass.idx.length
  glass.idx.push(...distant)
  const bands=glass.finish(group,{cast:false,name:'Window bands'})
  return {base:group,bands:bands?.geometry,permanent}
}
function closeBuildings(block:Block,m:Materials,compact=false) {
  const group = new T.Group()
  const body=new Batch(m.solid)
  const trim=new Batch(m.detail)
  const glass=new ShopWindows(m.shopGlass)
  const signs=new Batch(m.signs)
  const fabric=new Batch(m.fabric)
  const front={body,trim,glass,signs,fabric}
  const blades=new Batch(m.blades)
  const wood=new Batch(m.planks)
  wood.uvScale=2.8
  trim.panelBoxes=compact
  body.panelBoxes=compact
  for(const b of block.buildings){
    if(b.id===orlaId)continue
    const {style,h}=b
    const r=new Random(b.seed+593)
    const brick=style==='brick',villa=style==='villa',hotel=style==='deco'||style==='resort',tower=style==='tower',dock=style==='dock'
    const design=family(b),levels=masses(b)
    rooftopDetail(body,trim,b,levels[levels.length-1],design)
    const balcony=design==='veranda'||design==='ocean-liner'&&r.chance(.65)
    const blade=hotel&&(b.sign===23||b.sign===0||b.sign===2||r.chance(.42))
    const casing=brick?0x544944:tower?0x90979d:ivory
    const bar=compact?.104:.059
    for(let k=0;k<4;k++) {
      const main=k===0,side=k===1||k===3
      const street=faceBasis(b,k,levels[0])
      if(k===2){
        if(!dock&&!villa)serviceDoors(body.frame(street.x,0,street.z,street.yaw),b,street.w)
        if(compact)continue
      }
      if(side&&abs(street.z-block.z)<block.d*.5-10)continue
      const batches=[body,trim,glass,signs,wood,blades,fabric]
      for(const q of batches)q.frame(street.x,0,street.z,street.yaw)
      if(dock){
        if(main||k===2)warehouse(body,trim,b,r)
        if(main)streetIdentity(body,trim,b,design)
        continue
      }
      if(main)streetIdentity(body,trim,b,design)
      if(!villa&&(main||side))storefront(front,b,street.w,main)
      for(const level of levels){
        const f=faceBasis(b,k,level),w=f.w
        for(const q of batches)q.frame(f.x,0,f.z,f.yaw)
        const layout=facadePlan(b,w)
        const {bays,height,width,ribbon}=layout
        const cap=min(level.end,side?5:main?10:3)
        for(let j=villa?0:Math.max(level.first,1);j<cap;j++){
          const y=storeyY(j)
          if(main||j<3){
            if(ribbon){
              body.panel(0,y+height*.29,.095,layout.run,bar,casing)
              for(let i=0;i<=bays;i++)body.panel(i*width-layout.run/2,y,.142,.098,height,casing)
              if(!compact)for(let i=0;i<bays;i++)body.panel(bayX(layout,i),y,.127,.038,height,casing)
            }else for(let i=0;i<bays;i++){
              if(porch(layout,k,j,i))continue
              const x=bayX(layout,i)
              body.panel(x,y,.101,bar+.009,height,casing)
              body.panel(x,y+height*.29,.096,width,bar,casing)
              for(const dir of [-1,1])body.box(x+dir*width*.5,y,.086,bar+.029,height+.05,.13,casing)
              body.box(x,y+height*.5,.063,width+.18,.127,.181,b.trim)
            }
          }
          if(balcony&&main)gallery(body,trim,b,layout,j,w)
        }
        if(main&&villa)house(body,wood,trim,b,layout)
        if(main&&brick)brickwork(body,trim,b,layout)
        if(hotel){
          for(const dir of [-1,1]){
            const y=(level.top+level.bottom)/2,height=level.top-level.bottom
            body.box(dir*(w*.5-.46),y,.135,.69,height+.06,.27,b.trim)
            body.box(dir*(w*.5-.47),y,.273,.21,height+.19,.085,ivory)
          }
          body.box(0,level.top-.32,.14,w+.04,.17,.39,b.trim)
        }
      }
      if(main&&hotel) {
        const last=faceBasis(b,k,levels[levels.length-1]),w=last.w
        for(const q of batches)q.frame(last.x,0,last.z,last.yaw)
        const tw=signWidth(b.sign,w)
        signLetters(signs,b.sign,0,h+.9,.665,tw,1.94,r.pick(neon))
        for(const dir of [-1,1])body.box(0,h+.94+dir*1.04,.65,tw+1.31,.05,.07,b.trim)
        if(blade){
          for(const q of batches)q.frame(street.x,0,street.z,street.yaw)
          const x=w*.5-.98
          const z=balcony?2.28:1.42
          const height=min(8.7,h-3.63)
          body.panelBoxes=false
          for(const dy of [1.03,height-.79]){
            const reach=z+Math.max(0,(b.w-levels[levels.length-1].w)*.5)
            body.box(x,h+.49-dy,z-reach*.5,.193,.149,reach,trimDark)
          }
          body.box(x,h-height*.5+.49,z,.67,height,1.64,0x273b40)
          body.box(x,h-height*.5+.49,z+.84,.59,height-.28,.09,b.trim)
          for(const dir of [-1,1]){
            body.box(x+dir*.355,h-height*.5+.49,z,.053,height-.18,1.48,b.awning)
            const u=b.sign%12*170/2048,v=1-floor(b.sign/12)*.5
            const px=x+dir*.386,lo=h-height+.61,hi=h+.3
            const l=z+dir*.67,r=z-dir*.67
            blades.quad([px,lo,l],[px,lo,r],[px,hi,r],[px,hi,l],0xfff4cc,u,v-.5,u+170/2048,v)
            body.box(x,h-height*.5+.49+dir*(height/2-.17),z,.82,.18,1.84,ivory)
          }
          body.panelBoxes=compact
        }
      }
    }
  }
  body.finish(group,{name:'Balconies and shopfronts'})
  wood.finish(group)
  signs.finish(group,{cast:false,name:'Shop names'})
  blades.finish(group,{cast:false,name:'Hotel signs'})
  glass.finish(group,{cast:false,receive:false,name:'Shop windows'})
  fabric.finish(group,{name:'Canvas awnings'})
  trim.finish(group,{name:'Railings and frames',cast:false})
  return group
}

type Entry=ReturnType<typeof baseBuildings>&{block:Block;close?:T.Group}

function detailVisibility(e:Entry,visible:boolean){
  if(e.close)e.close.visible=visible
  e.bands?.setDrawRange(0,visible?e.permanent:Infinity)
}
export class Architecture {
  root=new T.Group()
  entries:Entry[]=[]
  constructor(city:City,readonly m:Materials) {
    for(const block of city.blocks) {
      if(!block.buildings.length)continue
      const entry=baseBuildings(block,m)
      this.root.add(entry.base)
      this.entries.push({block,...entry})
    }
  }
  reset(){
    for(const e of this.entries)if(e.close){
      detailVisibility(e,false)
      disposeGeometry(e.close)
      e.close=undefined
    }
  }
  update(p:Point,quality:QualityControl,budget=1,altitude=0) {
    const skyline=quality.settings.skyline+min(1,altitude/85)*228
    const wanted:Entry[]=[]
    for(const e of this.entries){
      const d2=distSq(e.block,p)
      const distance=Math.max(altitude*.82,0,Math.abs(p.x-e.block.x)-e.block.w/2,Math.abs(p.z-e.block.z)-e.block.d/2)
      e.base.visible=d2<sq(skyline)
      if(e.close){
        detailVisibility(e,distance<quality.settings.detailRadius)
        if(d2>sq(290)){disposeGeometry(e.close);e.close=undefined}
      }else if(distance<quality.settings.detailRadius)wanted.push(e)
    }
    wanted.sort((a,b)=>distSq(a.block,p)-distSq(b.block,p))
    for(let i=0;i<min(wanted.length,budget);i++){
      const e=wanted[i]
      e.close=closeBuildings(e.block,this.m,quality.cheap)
      detailVisibility(e,true)
      this.root.add(e.close)
    }
  }
}
