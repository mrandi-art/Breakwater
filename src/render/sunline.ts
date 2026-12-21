import * as T from 'three'
import {PI,distSq,sq} from '../core/math'
import type {Point} from '../core/math'
import {CURB} from '../world/city'
import {stops} from '../world/sunline'
import {Batch,canvasTexture} from './mesh'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import type {Contacts} from './cars'

/** Reuse an enamel sign and a single stop-name atlas for the entire circuit. */
export class SunlineSigns {
  private posts:T.Group[]=[]
  constructor(root:T.Object3D,m:Materials){
    const atlas=canvasTexture(1024,1024,ctx=>{
      ctx.fillStyle='#0e314f'
      ctx.fillRect(0,0,1024,1024)
      stops.forEach((stop,i)=>{
        ctx.save()
        ctx.translate(i%4*256,Math.floor(i/4)*340)
        ctx.fillStyle='#f4f9ee'
        ctx.beginPath();ctx.roundRect(5,5,246,330,15);ctx.fill()
        ctx.fillStyle='#136ba5'
        ctx.beginPath();ctx.roundRect(12,12,232,231,10);ctx.fill()
        ctx.fillStyle='#97d6ff'
        for(let j=0;j<3;j++)ctx.fillRect(38,117+j*16,62-j*10,7)
        ctx.fillStyle='#ffc14a'
        ctx.beginPath();ctx.arc(166,77,36,0,2*PI);ctx.fill()
        ctx.fillStyle='#fff'
        ctx.textAlign='center'
        ctx.font='italic 900 193px "Barlow Condensed"'
        ctx.fillText('S',128,170)
        ctx.font='italic 900 58px "Barlow Condensed"'
        ctx.fillText('SUNLINE',128,226,199)
        ctx.fillStyle='#103153'
        ctx.font='700 34px "Barlow Condensed"'
        ctx.fillText(stop.place.toUpperCase(),128,284,216)
        ctx.font='700 25px "Barlow Condensed"'
        ctx.fillText('PICKUP  /  '+String(i+1).padStart(2,'0'),128,318,196)
        ctx.restore()
      })
    })
    const enamel=new T.MeshLambertMaterial({map:atlas,emissiveMap:atlas,emissive:0x8da9bb,emissiveIntensity:.3})
    const frame=new Batch(m.solid)
    frame.tube([0,0,0],[0,.13,0],.124,0x313e4a,8,.111)
    frame.tube([0,.12,0],[0,2.58,0],.049,0x869eab,8,.043)
    frame.tube([0,.17,0],[0,.38,0],.057,0x36485e,8,.054)
    for(const y of [.63,1.54,1.72])frame.tube([0,y,0],[0,y+.087,0],.051,0x2471a8,8,.052)
    frame.box(0,2.38,0,.703,.931,.082,0x1f4358)
    const geometry=frame.geometry()
    for(const [i,stop] of stops.entries()){
      const group=new T.Group()
      group.name='Sunline · '+stop.place
      group.position.set(stop.post.x,CURB,stop.post.z)
      group.rotation.y=-stop.h-.49
      const post=new T.Mesh(geometry,m.solid)
      post.castShadow=post.receiveShadow=true
      group.add(post)
      const u=i%4*.25,v=1-Math.floor(i/4)*340/1024
      const face=new Batch(enamel)
      for(const side of [0,PI])face.frame(0,0,0,side).panel(0,2.38,.043,.692,.921,0xffffff,u,v-340/1024,u+.25,v)
      face.finish(group,{cast:false,receive:true})
      root.add(group)
      this.posts.push(group)
    }
  }
  update(p:Point,q:QualityControl,contacts:Contacts){
    for(const sign of this.posts){
      const at=sign.position
      const d=distSq(at,p)
      sign.visible=d<sq(q.cheap?52:111)&&q.visible(at,1.61,1.62,4)
      if(sign.visible&&d<sq(34))contacts.add(at.x,CURB+.006,at.z,0,.58,.58)
    }
  }
}
