import {clamp,hypot,min} from '../core/math'
import type {Point} from '../core/math'
import type {Game,Waypoint} from '../sim/game'
import {boardKey,boardPoint} from '../sim/surf'
import {airfields} from '../world/airfields'
import {garagePoint} from '../sim/garage'
import {arcadePoint} from '../sim/action/gallery'
import {orlaPoint} from '../world/orla'
import {fruitStand} from '../world/pomelo'
import {wheel} from '../world/pier'
import {foamStarts} from '../world/foam-run'
import {crate} from '../world/fresh-route'
import type {Color} from '../sim/director'
import type {Anchor,ChartCamera,Pin} from './chart-layout'

export const ink:Record<Color,string>={gold:'#ffce72',mint:'#75e5c2',coral:'#ff8778',blue:'#71bfff'}
type Kind='job'|'place'|'stop'|'board'|'pad'
export interface Destination extends Anchor {
  kind:Kind
  label:string
  sign:string
  color:string
  highlight:boolean
  choose:()=>void
}
export type ChartPin=Pin<Destination>

/** Each target carries its own action. Display, hover and tap all use the
 * same list, including when the board and a job share a launch point. */
export function destinations(g:Game,view:ChartCamera){
  const list:Destination[]=[],scale=view.zoom
  const r=clamp(min(view.w,view.h)*.016,10.2,15)
  function add(p:Point,key:string,kind:Kind,label:string,sign:string,color:string,choose:()=>void,dx=0,dy=0){
    const radius=kind==='board'?r*.57+4.6:r+4.5
    const highlight=g.goal?.key===key
    list.push({...view.project(p),key,kind,label,sign,color,radius,highlight,choose,dx,dy})
  }
  function place(p:Waypoint&{key:string},sign:string,color:string,dx=0,dy=0,kind:Kind='place'){
    add(p,p.key,kind,p.name,sign,color,()=>g.jobs.customRoute({...p}),dx,dy)
  }
  if(g.jobs.busy){
    for(const order of g.jobs.fresh.remaining){
      add(order,order.key,'stop',order.label,order.symbol,ink.mint,()=>g.jobs.fresh.select(g,order))
    }
    return list
  }
  place({...wheel.platform,name:'Windward Star',key:'wheel',y:4.21},'✸','#78dfc6')
  place(garagePoint,'M','#92dfe7')
  place(orlaPoint,'O','#71e3d1')
  place(fruitStand,'P','#ffb351')
  for(const job of g.jobs.displayed){
    if(job===g.jobs.foam){
      foamStarts.forEach((at,n)=>add(at,at.key,'job',at.label,at.symbol,ink.mint,()=>g.jobs.foam.track(g,n),-24,0))
      continue
    }
    const p=job.start
    // Keep the market entrance, pier rides and runway readable even
    // at whole-city scale. At street scale let the labels settle back.
    const offset=p===crate&&scale<1.8
    add(p,p.key,'job',job.title,p.symbol,ink[p.color],()=>g.jobs.track(job),offset&&scale<.36?29:0,offset&&scale>=.36?-26:0)
  }
  for(const pad of airfields){
    const shift=pad.number===1
    place({...pad,name:pad.name+' pad'},'H','#ffc474',shift?-23:0,shift?15:0,'pad')
  }
  place(arcadePoint,'★','#ff94b4',0,scale<1?-27:0)
  for(const board of g.surf.boards){
    const home=board.home
    add(home,boardKey(board),'board','Skimmer · '+home.name,'⚑','#6ce4d5',()=>g.jobs.customRoute(boardPoint(board)))
  }
  return list
}

export function paintPins(c:CanvasRenderingContext2D,pins:ChartPin[],hover:ChartPin|null){
  c.save()
  c.lineJoin=c.lineCap='round'
  for(const p of pins){
    const a=p.anchor
    if(hypot(a.x-p.x,a.y-p.y)<5)continue
    c.beginPath()
    c.moveTo(a.x,a.y)
    c.lineTo(p.x,p.y)
    c.strokeStyle='#102631bc';c.lineWidth=3.1;c.stroke()
    c.strokeStyle=a.color;c.lineWidth=1.34;c.stroke()
    c.beginPath();c.arc(a.x,a.y,2.24,0,Math.PI*2);c.fillStyle=a.color;c.fill()
  }
  for(const p of pins){
    const a=p.anchor,r=p.radius-4.5
    const selected=a.highlight||hover===p
    const square=a.kind==='place'||a.kind==='pad'
    const edge=(size:number)=>{
      c.beginPath()
      if(square)c.roundRect(p.x-size,p.y-size,size*2,size*2,size*.4)
      else c.arc(p.x,p.y,size,0,Math.PI*2)
    }
    if(selected){
      edge(r+3.18);c.fillStyle='#131f26dd';c.fill()
      c.strokeStyle='#fffdef';c.lineWidth=1.75;c.stroke()
    }
    edge(r)
    c.fillStyle=hover===p?'#fffde9':a.highlight&&a.kind==='board'?ink.gold:a.color;c.fill()
    c.strokeStyle='#11252f';c.lineWidth=1.9;c.stroke()
    c.fillStyle='#11242c';c.textAlign='center';c.textBaseline='middle'
    if(a.kind==='board'){
      c.beginPath();c.moveTo(p.x-r*.48,p.y+r*.44);c.lineTo(p.x-r*.22,p.y-r*.52)
      c.lineTo(p.x+r*.52,p.y-r*.12);c.lineTo(p.x-r*.33,p.y+r*.08)
      c.lineWidth=1.4;c.fill();c.stroke()
    }else{
      c.font='bold '+Math.round(r*1.24)+'px Arial,sans-serif'
      c.fillText(a.sign,p.x,p.y+.65)
    }
  }
  c.restore()
}
