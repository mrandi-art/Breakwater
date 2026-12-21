import * as T from 'three'
import {angle,bearing,clamp,cos,dist,mod,PI,round,sin,TAU} from '../core/math'
import type {Game} from '../sim/game'
import type {Flight} from '../sim/flight'
import {canvasTexture} from './mesh'

type Screen=CanvasRenderingContext2D
const cream='#fff8db',mint='#58ffe4',amber='#ffb75b',panel='#08151e',dim='#8ca6ab'
const degrees=(v:number)=>String(mod(round(v*180/PI),360)).padStart(3,'0')
function label(c:Screen,text:string,x:number,y:number,size=18,color=cream){
  c.fillStyle=color;c.font='bold '+size+'px monospace';c.fillText(text,x,y)
}
function deck(c:Screen,f:Flight){
  // Both pilots get the same moving horizon, with a fixed centre reference.
  c.save()
  c.beginPath();c.rect(-113,-70,226,137);c.clip()
  c.rotate(f.bank);c.translate(0,f.pitch*165)
  c.fillStyle='#358cbd';c.fillRect(-225,-253,450,253)
  c.fillStyle='#92583a';c.fillRect(-225,0,450,253)
  c.fillStyle=cream;c.fillRect(-216,-2,432,4)
  for(let i=-4;i<=4;i++)if(i){
    const w=i%2?19:37
    c.fillRect(-w,round(i*14.4),w*2,1.8)
    if(i%2===0)label(c,String(-i*5),-56,i*14.4,12)
  }
  c.restore()
  c.fillStyle=amber
  for(const sign of [-1,1]){
    c.fillRect(sign*22,-2,sign*42,5)
    c.fillRect(sign*22,0,sign*5,11)
  }
  c.fillRect(-4,-2,8,5)
  for(const sign of [-1,1]){
    const x=sign*109
    c.fillStyle=panel;c.fillRect(x-36,-36,72,72)
    label(c,sign<0?'MPH':'ALT M',x,-23,15,mint)
    label(c,String(sign<0?f.mph:round(f.y)),x,6,31)
    for(let i=-3;i<=3;i++){
      c.fillStyle=i?'#79a7ab':mint
      c.fillRect(sign*147,i*16,i%2?8:12,2)
    }
  }
  label(c,'HDG',-81,-88,16,dim)
  label(c,degrees(f.h)+'°',0,-88,23,mint)
  label(c,'H4',126,-88,16,amber)
  label(c,'V/S',-118,86,16,dim)
  label(c,(f.vy>0?'+':'')+f.vy.toFixed(1),-54,86,21,mint)
  label(c,'AGL',42,86,16,dim)
  label(c,String(round(f.elevation))+' M',114,86,21)
}

function landing(c:Screen,f:Flight){
  const ready=f.space.clear&&f.speed<2.78
  const tint=ready?mint:amber
  const state=f.landed?'LANDED':f.space.passing?'TRAFFIC':!f.space.clear?'BLOCKED':ready?'CLEAR':'SLOW'
  label(c,'LOCAL LANDING',0,-96,17,tint)
  label(c,state,0,-62,29,tint)
  // Drift relative to the cabin. A centred dot means no lateral or
  // longitudinal movement, even with the ground outside the windscreen.
  const cross=f.vx*cos(f.h)+f.vz*sin(f.h)
  const ahead=f.vx*sin(f.h)-f.vz*cos(f.h)
  c.strokeStyle=dim;c.lineWidth=2;c.beginPath();c.arc(0,0,40,0,TAU);c.stroke()
  c.fillStyle=dim
  c.fillRect(-48,-1,96,2);c.fillRect(-1,-44,2,88)
  for(const side of [-1,1]){
    c.fillStyle=tint;c.fillRect(20*side-2,-24,4,48)
  }
  const scale=36/Math.max(3.6,f.speed)
  c.fillStyle=cream;c.beginPath();c.arc(cross*scale,-ahead*scale,6,0,TAU);c.fill()
  const site=f.space.clear?f.space.surface+' · '+round(f.elevation)+' M':f.space.caution
  label(c,site.toUpperCase(),0,66,20,tint)
}

function compass(c:Screen,g:Game){
  const f=g.flight,race=g.jobs.cloud,pad=f.targetPad(g)
  const target=race.active?race.gate:pad
  const aim=bearing(f,target),d=dist(f,target)
  label(c,race.active?'CLOUDBREAK':f.selectedPad(g)||f.space.pad?'SUNPORT AIR':'NEAREST PAD',0,-96,17,race.active?amber:mint)
  label(c,race.active?'R'+String(race.next+1).padStart(2,'0'):pad.code,-57,-62,31)
  label(c,degrees(aim)+'°',49,-62,19)
  c.save()
  c.translate(0,2)
  c.strokeStyle=dim;c.lineWidth=2;c.beginPath();c.arc(0,0,42,0,TAU);c.stroke()
  c.rotate(angle(aim-f.h))
  c.fillStyle=race.active?amber:mint;c.beginPath()
  for(const [x,y] of [[0,-34],[19,21],[0,11],[-19,21]])c.lineTo(x,y)
  c.closePath();c.fill()
  c.restore()
  label(c,!race.active&&d<6?'ON PAD':round(d)+' M',0,66,21,d<6?mint:cream)
}

function nav(c:Screen,g:Game){
  const f=g.flight,race=g.jobs.cloud
  if(!race.active&&!f.selectedPad(g)&&!f.space.pad&&f.speed<9)landing(c,f)
  else compass(c,g)
  if(race.active){
    const dy=round(race.gate.y-f.y)
    label(c,'ALT '+race.gate.y+' M '+(Math.abs(dy)<=2?'OK':dy>0?'UP':'DN'),0,100,18,Math.abs(dy)<=2?mint:amber)
  }else label(c,'RPM '+round(f.rpm*100)+'%',0,100,17,f.rpm<.79?amber:mint)
  for(let i=0;i<19;i++){
    c.fillStyle=i<19*clamp(f.rpm)?mint:'#27494e'
    c.fillRect(-88+i*9.5,116,7,6)
  }
}
export class Avionics {
  private map=canvasTexture(1024,320,()=>{})
  private ctx=this.map.image.getContext('2d')! as Screen
  private last=-1
  mesh=new T.Mesh(new T.PlaneGeometry(1.216,.38),new T.MeshBasicMaterial({map:this.map,toneMapped:false}))
  constructor(){
    this.mesh.position.set(0,1.148,-1.529)
    this.mesh.name='Flight deck'
    this.map.generateMipmaps=false
    this.map.minFilter=T.LinearFilter
    this.mesh.visible=false
  }
  update(g:Game){
    const c=this.ctx,f=g.flight
    this.mesh.visible=f.rpm>.023
    if(!this.mesh.visible||g.time>this.last&&g.time-this.last<1/24)return
    this.last=g.time
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle='#192730';c.fillRect(0,0,1024,320)
    for(const x of [195,829]){
      c.save();c.translate(x,151)
      c.fillStyle=panel;c.fillRect(-174,-117,348,234)
      deck(c,f)
      for(let i=0;i<7;i++){
        c.fillStyle='#445860';c.fillRect(i*44-146,128,29,18)
        c.fillStyle=i===1?amber:mint;c.fillRect(i*44-140,131,17,3)
      }
      c.restore()
    }
    c.save();c.translate(512,155)
    c.fillStyle=panel;c.fillRect(-112,-124,224,257)
    nav(c,g)
    c.restore()
    this.map.needsUpdate=true
  }
}
