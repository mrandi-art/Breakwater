import * as T from 'three'
import type {Game} from '../sim/game'
import {angle,distSq} from '../core/math'
import type {CarKind} from '../sim/vehicle'
import {panelKind} from './vehicle-shape'

type Pen=CanvasRenderingContext2D
export interface MediaSource {
  map:(c:Pen,w:number,h:number)=>void
  station:()=>string
}

const width=384,height=208
const digits=(n:number)=>String(n).padStart(2,'0')
export function panelTime(clock:number){
  const minutes=Math.floor(clock*60)%1440
  return digits(Math.floor(minutes/60))+':'+digits(minutes%60)
}

function stereo(c:Pen,kind:CarKind,station:string,clock:string){
  const amber=kind==='cabrio'||kind==='muscle'||kind==='hardtop'
  const ink=amber?'#ffd69a':'#94ffeb'
  const base=c.createLinearGradient(0,0,0,120)
  base.addColorStop(0,amber?'#673b21':'#154041')
  base.addColorStop(.57,amber?'#321f18':'#0e2325')
  base.addColorStop(1,'#14171a')
  c.save()
  c.scale(1,height/120)
  c.fillStyle=base
  c.fillRect(0,0,width,120)
  c.fillStyle=ink
  c.font='italic 900 49px "Barlow Condensed",sans-serif'
  c.fillText(station.toUpperCase(),38,55,210)
  c.font='700 40px "Barlow Condensed",sans-serif'
  c.fillText(clock,267,53,105)
  c.fillStyle=amber?'#a4754c':'#448c8a'
  c.fillRect(13,65,358,2)
  c.fillStyle=ink
  for(let i=0;i<=32;i++){
    const h=i%4?10:23
    c.fillRect(14+i*11,105-h,3,h)
  }
  const channel=station.match(/([\d.]+)$/)
  if(channel){
    const x=16+352*(Number(channel[1])-87)/21
    c.fillStyle='#ff5d38'
    c.fillRect(x-4,68,8,44)
  }
  c.restore()
}

// The active car already has an unlit fittings batch. Give the four screen
// vertices a private UV tile and leave the lenses, lamps and buttons alone.
export class DashboardMedia {
  private previous?:T.Material
  private fittings?:T.Mesh
  private texture:T.CanvasTexture
  private ctx:Pen
  private material=new T.MeshBasicMaterial({vertexColors:true})
  private dim={value:1}
  private last=-1
  private key=''
  private pose={x:0,z:0,h:0}
  constructor(){
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    this.ctx=canvas.getContext('2d')!
    this.texture=new T.CanvasTexture(canvas)
    this.texture.name='Cabin navigation and radio'
    this.texture.colorSpace=T.SRGBColorSpace
    this.texture.anisotropy=2
    this.material.customProgramCacheKey=()=> 'live console'
    this.material.onBeforeCompile=s=>{
      s.uniforms.centreDisplay={value:this.texture}
      s.uniforms.displayGain=this.dim
      const varying='varying vec2 vDisplay;\n'
      s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vDisplay=uv;
      `)
      s.fragmentShader=varying+'uniform sampler2D centreDisplay; uniform float displayGain;\n'
        +s.fragmentShader.replace('#include <opaque_fragment>',`
          if(vDisplay.y<-.5){
            vec2 p=vDisplay+vec2(0.,2.);
            vec3 content=texture2D(centreDisplay,p).rgb;
            float glare=smoothstep(.62,1.08,p.y+.18*p.x);
            outgoingLight=(content+vec3(.019,.025,.031)*glare)*displayGain;
          }
          #include <opaque_fragment>
        `)
    }
  }
  enter(g:Game,body:T.Group,feed:MediaSource,night:number){
    const car=g.ride
    if(!car||panelKind(car.kind)==='gauges')return
    const pane=body.getObjectByName('lights')
    if(!(pane instanceof T.Mesh))return
    const map=panelKind(car.kind)==='map'
    const station=feed.station(),clock=panelTime(g.clock)
    const race=g.jobs.race
    const key=map?[car.kind,station,clock,g.goal?.key,g.goal?.x,g.goal?.z,g.street,race.active?race.nextGate:''].join('/')
      :[car.kind,station,clock].join('/')
    const moving=map&&(distSq(car,this.pose)>.25||Math.abs(angle(car.h-this.pose.h))>.012)
    if(key!==this.key||g.time<this.last||moving&&g.time-this.last>=.125){
      const c=this.ctx
      if(map){
        feed.map(c,width,161)
        c.fillStyle='#071b26';c.fillRect(0,161,width,47)
        c.fillStyle='#9affde';c.font='700 33px "Barlow Condensed",sans-serif'
        c.fillText(station.toUpperCase(),30,196,220)
        c.fillStyle='#fff5de';c.fillText(clock,298,196,76)
      }else stereo(c,car.kind,station,clock)
      this.pose.x=car.x;this.pose.z=car.z;this.pose.h=car.h
      this.last=g.time;this.key=key
      this.texture.needsUpdate=true
    }
    this.dim.value=1-.48*night
    this.fittings=pane
    this.previous=pane.material
    pane.material=this.material
  }
  restore(){
    if(this.fittings&&this.previous)this.fittings.material=this.previous
    this.fittings=this.previous=undefined
  }
}
