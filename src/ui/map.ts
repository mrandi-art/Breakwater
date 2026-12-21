import { clamp, cos, dist, hypot, max, min, PI, round, sin, TAU } from '../core/math'
import type { Point } from '../core/math'
import { CHANNEL_W, CHANNEL_E, EAST_SHORE, NORTH_SHORE, SOUTH_SHORE, WEST_SHORE } from '../world/roads'
import { aisles, coldCase, counter, desks, floorPlan, hotCase, pumps, racks, walls, windows, shop } from '../world/sunstop'
import {cloudGates,cloudGrid} from '../world/cloudbreak'
import {tideGates,tidePath} from '../world/high-tide'
import {court,hurdles} from '../world/court'
import {boardKey} from '../sim/surf'
import {airfields,helipad} from '../world/airfields'
import {crate} from '../world/fresh-route'
import {foamRoute} from '../world/foam-run'
import {cutGates,cutJumps,detour,dividers,easyLine,fastLine} from '../world/cut-through'
import {bed,desk,door,lift,listening,lobby,lobbyClock,lobbyProps,orlaPoint,portals,roof,roofProps,stage,suite,suiteProps} from '../world/orla'
import {fruitStand,stalls,yard} from '../world/pomelo'
import {garagePoint} from '../sim/garage'
import {arcadePoint} from '../sim/action/gallery'
import {serviceRooms} from '../world/marlin'
import {deck,walk,wheel,shops} from '../world/pier'
import {CityChart} from './chart'
import {ink} from './chart-pins'
import type { Game } from '../sim/game'

const width=1392
const height=1370
const ox=-212
const oz=-652
export function fit(canvas:HTMLCanvasElement){
  const rect=canvas.getBoundingClientRect(),ratio=min(2,window.devicePixelRatio||1)
  const w=max(1,round(rect.width*ratio)),h=max(1,round(rect.height*ratio))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d')!
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,rect.width,rect.height)
  return {ctx,w:rect.width,h:rect.height,ratio}
}
function path(ctx:CanvasRenderingContext2D,points:Point[]) {
  ctx.beginPath()
  for(const p of points) ctx.lineTo(p.x,p.z)
}
function dot(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,line:string,w=2){
  ctx.fillStyle=fill
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
  if(w){ctx.lineWidth=w;ctx.strokeStyle=line;ctx.stroke()}
}
function arrow(ctx:CanvasRenderingContext2D,x:number,y:number,h:number,size:number){
  ctx.save()
  ctx.translate(x,y);ctx.rotate(h)
  ctx.beginPath()
  ctx.moveTo(0,-size)
  ctx.lineTo(size*.73,size*.82)
  ctx.lineTo(0,size*.49)
  ctx.lineTo(-size*.73,size*.82)
  ctx.closePath()
  ctx.lineJoin='round'
  ctx.strokeStyle='#10212b';ctx.lineWidth=3.7;ctx.stroke()
  ctx.fillStyle='#fffdf3';ctx.fill()
  ctx.restore()
}
// Run once. Light water near the shoreline and a thin seawall give the
// bridges a legible edge at whole-city scale without another live canvas.
function drawShallows(c:CanvasRenderingContext2D){
  for(const [outset,water] of [[44,'#255c6c'],[28,'#2b6472'],[15,'#346e79'],[6,'#417f86']] as const){
    c.fillStyle=water
    for(const [left,right] of [[WEST_SHORE,CHANNEL_W],[CHANNEL_E,EAST_SHORE]]){
      c.beginPath()
      c.roundRect(left-outset,NORTH_SHORE-outset,right-left+2*outset,SOUTH_SHORE-NORTH_SHORE+2*outset,outset+3)
      c.fill()
    }
  }
}
function staticMap(game:Game) {
  const map=document.createElement('canvas')
  map.width=width*2;map.height=height*2
  const c=map.getContext('2d')!
  c.scale(2,2);c.translate(-ox,-oz)
  c.fillStyle='#225468';c.fillRect(ox,oz,width,height)
  drawShallows(c)
  const size=SOUTH_SHORE-NORTH_SHORE
  c.fillStyle='#303d41';c.fillRect(WEST_SHORE,NORTH_SHORE,CHANNEL_W-WEST_SHORE,size)
  c.fillRect(CHANNEL_E,NORTH_SHORE,EAST_SHORE-CHANNEL_E,size)
  c.fillStyle='#978f71';c.fillRect(WEST_SHORE,NORTH_SHORE,-35-WEST_SHORE,size)
  c.fillStyle='#3c6058';c.fillRect(-35,NORTH_SHORE,25,size)
  for(const b of game.city.blocks){
    c.fillStyle=b.park?'#466658':'#4a5457'
    c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)
  }
  c.fillStyle='#303a3f'
  for(const b of game.city.buildings)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)
  for(const b of [floorPlan,...pumps])c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)
  c.lineCap='round'
  for(const options of [[18,'#192b33'],[14,'#a8b6b8']] as const){
    c.lineWidth=options[0];c.strokeStyle=options[1];c.beginPath()
    for(const r of game.city.roads.roads) {c.moveTo(r.a.x,r.a.z);c.lineTo(r.b.x,r.b.z)}
    c.stroke()
  }
  c.strokeStyle='#6d9182';c.lineWidth=3.2;c.beginPath();c.moveTo(-27,NORTH_SHORE);c.lineTo(-27,SOUTH_SHORE);c.stroke()
  c.fillStyle='#639490'
  c.fillRect(court.x-court.w*.5,court.z-court.d*.5,court.w,court.d)
  c.fillRect(yard.x-yard.w*.5,yard.z-yard.d*.5,yard.w,yard.d)
  for(const p of stalls){
    c.fillStyle='#'+p.colour.toString(16).padStart(6,'0')
    c.fillRect(p.x-2,p.z-3.2,4,6.4)
  }
  c.fillStyle='#c9bc93'
  for(const o of hurdles)c.fillRect(o.x-o.w*.5,o.z-o.d*.5,max(o.w,.84),max(o.d,.84))
  for(const p of [deck,walk]){
    c.fillStyle='#c7b9a0'
    c.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
    c.fillStyle='#9c8f78'
    c.fillRect(p.x-p.w/2+1,p.z-p.d/2+1,p.w-2,p.d-2)
  }
  c.fillStyle='#454c4c'
  for(const p of shops)c.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
  c.fillRect(wheel.x-4,wheel.z-11,8,22)
  for(const r of serviceRooms)c.fillRect(r.x-r.w/2,r.z-r.d/2,r.w,r.d)
  return map
}

export class MapUI {
  base:HTMLCanvasElement
  readonly cityChart:CityChart
  get zoom(){return this.cityChart.camera.zoom}
  get center(){return this.cityChart.camera.center}
  constructor(readonly game:Game,readonly mini:HTMLCanvasElement,readonly chart:HTMLCanvasElement) {
    this.base=staticMap(game)
    this.cityChart=new CityChart(game,chart,()=>this.draw(0,true))
  }
  pick(x:number,y:number){return this.cityChart.pick(x,y)}
  // The cabin display follows the vehicle heading. A glance at a passenger
  // rotates the HUD radar but must not rotate the map fitted to the dash.
  dashboard(c:CanvasRenderingContext2D,w:number,h:number){
    const g=this.game,p=g.p,scale=w/(210+min(140,g.mph*1.3))
    c.save()
    c.beginPath();c.rect(0,0,w,h);c.clip()
    c.fillStyle='#143849';c.fillRect(0,0,w,h)
    c.translate(w*.5,h*.69)
    c.save()
    c.rotate(-p.h);c.scale(scale,scale);c.translate(-p.x,-p.z)
    c.drawImage(this.base,ox,oz,width,height)
    c.fillStyle='#07142080';c.fillRect(ox,oz,width,height)
    const race=g.jobs.race
    if(race.active||g.route.length){
      path(c,race.active?[p,...race.course.gates.slice(race.nextGate)]:g.route)
      c.lineJoin='round';c.lineCap='round'
      c.strokeStyle='#071820';c.lineWidth=13/scale;c.stroke()
      c.strokeStyle='#63ffe6';c.lineWidth=8/scale;c.stroke()
    }
    c.restore()
    c.beginPath();c.moveTo(0,-22);c.lineTo(16,13);c.lineTo(0,8);c.lineTo(-16,13);c.closePath()
    c.lineWidth=6;c.strokeStyle='#16232e';c.stroke()
    c.fillStyle='#fff4d2';c.fill()
    c.restore()
    c.save()
    c.fillStyle='#071b26e0';c.fillRect(0,0,w,34)
    c.font='700 29px "Barlow Condensed",sans-serif'
    c.fillStyle='#ffda85';c.fillText(g.street.toUpperCase(),11,27,w-20)
    c.restore()
  }
  draw(yaw:number,full=false) {
    const g=this.game
    const canvas=full?this.chart:this.mini
    const {ctx:c,w,h}=fit(canvas)
    if(full)this.cityChart.layout(w,h)
    const cut=g.jobs.cut
    const center=full?cut.active?{x:142,z:427}:this.center:g.p
    if(full) yaw=0
    const cx=w*.5,cy=h*(full?.5:.659)
    const hotel=!full&&!!g.hotel.getName(g)
    const terrace=hotel&&g.hotel.terrace(g)
    const upper=hotel&&g.hotel.upstairs(g)
    const indoor=!!g.room&&!full
    const scale=cut.active?(full?min(w/89,h/98):w/76):
      terrace?w/69:hotel?w/40:indoor?w/32:full?this.zoom:w/(g.flight.active?254+g.flight.y*2.35:g.driving?202+min(144,g.mph*1.29):127)
    const proj=(p:Point)=>{
      const dx=(p.x-center.x)*scale,dz=(p.z-center.z)*scale
      return {x:cx+dx*cos(yaw)+dz*sin(yaw),y:cy+dz*cos(yaw)-dx*sin(yaw)}
    }
    c.save()
    c.fillStyle='#225468';c.fillRect(0,0,w,h)
    c.translate(cx,cy);c.rotate(-yaw);c.scale(scale,scale);c.translate(-center.x,-center.z)
    c.drawImage(this.base,ox,oz,width,height)
    if(hotel){
      const floor=terrace?roof:upper?suite:lobby
      c.fillStyle='#204047';c.fillRect(floor.x-floor.w/2,floor.z-floor.d/2,floor.w,floor.d)
      c.strokeStyle='#ebcc93';c.lineWidth=.176;c.strokeRect(floor.x-floor.w/2,floor.z-floor.d/2,floor.w,floor.d)
      for(const p of terrace?roofProps:upper?suiteProps:[...lobbyProps,...portals]){
        c.fillStyle='#112d32';c.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
      }
      if(!upper){c.fillStyle='#80ffe1';c.fillRect(door.x-.21,door.z-1.8,.42,3.6)}
    }else if(indoor){
      c.fillStyle='#323c40'
      c.fillRect(24,-4.5,18,23)
      c.fillStyle='#464b52';c.fillRect(36,-4.5,6,23)
      for(const p of [...aisles,...counter,hotCase,coldCase,...desks,...pumps,...racks]){
        c.fillStyle='#18272b';c.fillRect(p.x-p.w*.5,p.z-p.d*.5,p.w,p.d)
      }
      for(const p of [...walls,...windows]){
        c.fillStyle='#9ba9ad';c.fillRect(p.x-p.w*.5-.097,p.z-p.d*.5-.097,p.w+.194,p.d+.194)
      }
      for(const p of [shop.door,shop.rear]){
        c.fillStyle='#7af7cb';c.fillRect(p.x-.23,p.z-.79,.46,1.58)
      }
    }
    if(cut.active){
      c.lineCap='round';c.lineJoin='round'
      const line=(points:Point[],colour:string)=>{
        path(c,points)
        c.strokeStyle='#162d2e';c.lineWidth=6/scale;c.stroke()
        c.strokeStyle=colour;c.lineWidth=3.7/scale;c.stroke()
      }
      line(fastLine,'#ffbc51')
      line(easyLine,ink.mint)
      c.fillStyle='#16232c'
      for(const p of dividers)c.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
      c.fillStyle='#fff4d0'
      for(const p of cutJumps)c.fillRect(p.x-max(.74,p.w)/2,p.z-max(.74,p.d)/2,max(.74,p.w),max(.74,p.d))
    }
    const r=g.jobs.race
    if(r.active){
      c.lineCap='round';c.lineJoin='round'
      path(c,r.course.trace)
      c.strokeStyle='#0b3c42';c.lineWidth=6/scale;c.stroke()
      const rest=[g.p,...r.course.gates.slice(r.nextGate)]
      path(c,rest)
      c.strokeStyle='#83ffd5';c.lineWidth=(full?3.4:4.27)/scale;c.stroke()
    }
    const tide=g.jobs.tide
    if(tide.active){
      c.lineCap='round';c.lineJoin='round'
      path(c,tidePath)
      c.strokeStyle='#58372f';c.lineWidth=5.81/scale;c.stroke()
      path(c,[g.hero,...tideGates.slice(tide.next)])
      c.strokeStyle='#ff9f76';c.lineWidth=(full?3.3:4.2)/scale;c.stroke()
    }
    const foam=g.jobs.foam
    if(foam.active){
      c.lineCap='round';c.lineJoin='round'
      path(c,foam.course.points)
      c.strokeStyle='#122937';c.lineWidth=6/scale;c.stroke()
      path(c,[g.p,...foam.course.gates.slice(foam.next)])
      c.strokeStyle='#65f3d5';c.lineWidth=(full?3.5:4.4)/scale;c.stroke()
    }
    const air=g.jobs.cloud
    if(air.active){
      c.lineCap='round';c.lineJoin='round'
      path(c,[cloudGrid,...cloudGates])
      c.strokeStyle='#463520';c.lineWidth=6.3/scale;c.stroke()
      path(c,[g.p,...cloudGates.slice(air.next)])
      c.strokeStyle='#ffd476';c.lineWidth=(full?3.2:4.1)/scale;c.stroke()
    }
    if(g.goal && g.route.length && !g.jobs.racing&&!upper) {
      c.lineCap='round';c.lineJoin='round'
      path(c,g.route)
      const blue=g.goal.job&&g.jobs.marker?.color==='blue'
      c.strokeStyle=blue?'#153759':'#645127';c.lineWidth=(full?5.8:6.2)/scale;c.stroke()
      c.strokeStyle=blue?ink.blue:'#ffcf6b';c.lineWidth=(full?3.6:4.35)/scale;c.stroke()
    }
    c.restore()
    if(!full) {
      if(g.heat&&!g.law.searching) {
        c.fillStyle=sin(g.time*6)>0?'#c9254947':'#297df152';c.fillRect(0,0,w,h)
      }
      const fade=c.createLinearGradient(0,0,0,h*.34)
      fade.addColorStop(0,'rgba(8,19,25,.27)');fade.addColorStop(1,'rgba(8,19,25,0)')
      c.fillStyle=fade;c.fillRect(0,0,w,h)
      const r=min(9,h*.072)
      const nx=cx-sin(yaw)*(cx-r-5),ny=h*.5-cos(yaw)*(h*.5-r-4)
      dot(c,nx,ny,r,'#0a161bdd','#fff8ed88',.85)
      c.fillStyle='#fff';c.font='bold '+round(r*1.24)+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('N',nx,ny+.6)
    } else if(!cut.active&&scale>=.85){
      this.cityChart.streets(c)
    } else if(!cut.active){
      c.textAlign='center';c.textBaseline='middle'
      c.font='700 '+clamp(scale*25,10,17)+'px "Barlow Condensed",sans-serif'
      c.fillStyle='#fffaecb7'
      c.lineWidth=3;c.strokeStyle='#11222da8'
      for(const [x,z,label] of [[158,-470,'NORTH POINT'],[99,102,'PLAYA SOL'],[198,452,'MARINER’S END'],[735,91,'DOWNTOWN'],[809,422,'PORT FLORES'],[803,-358,'HIGHLAND']] as const){
        const p=proj({x,z}),half=c.measureText(label).width*.5+2
        for(const dy of [0,-14,14,-27,27]){
          if(!this.cityChart.labelFits({x:p.x,y:p.y+dy},half,7))continue
          c.strokeText(label,p.x,p.y+dy);c.fillText(label,p.x,p.y+dy)
          break
        }
      }
    }
    if(cut.active)for(const gate of [detour,...cutGates]){
      const p=proj(gate),active=gate.number===cut.next+1,past=gate.number<=cut.next
      const colour=gate===detour?ink.mint:'#ffbc51'
      if(!full&&past)continue
      dot(c,p.x,p.y,full?8.5:active?5.5:2.46,past?'#6a7778':active?'#ffffff':colour,'#1c2b2e',1.6)
      if(full){
        c.fillStyle='#132022';c.font='bold 12px Arial';c.textAlign='center';c.textBaseline='middle'
        c.fillText(String(gate.number),p.x,p.y+.46)
      }
    }
    if(air.active)for(const gate of cloudGates){
      const p=proj(gate),current=gate.index===air.next
      if(!full&&gate.index<air.next)continue
      dot(c,p.x,p.y,current?6.4:3.3,gate.index<air.next?'#766044':current?'#fff2d1':'#88eaff','#483122',1.85)
    }
    if(r.active) {
      for(const [i,v] of r.rivals.entries()){
        if(v.finished)continue
        const p=proj(v.car)
        dot(c,p.x,p.y,full?5.2:4.13,['#ffbf37','#3cb7b7','#a3aaff'][i],'#111d2b',1.4)
      }
      if(full)for(const gate of r.course.gates){
        const p=proj(gate)
        dot(c,p.x,p.y,gate.turn?3:2.15,gate.index<r.nextGate?'#58737c':'#dcfff7','#0b3c42',1)
      }
    }
    if(foam.active)for(const gate of foam.course.gates){
      if(gate.index<foam.next)continue
      const p=proj(gate),current=gate.index===foam.next
      dot(c,p.x,p.y,current?6:3.3,gate.air?'#ff935f':current?'#ffe166':'#fff4df','#182932',1.55)
      if(current)dot(c,p.x,p.y,2.1,'#1c3041','',0)
    }
    if(tide.active){
      for(const gate of tideGates){
        const p=proj(gate)
        if(gate.index<tide.next)continue
        const current=gate.index===tide.next
        dot(c,p.x,p.y,current?5.4:3.11,current?'#ffecae':'#fff2df','#452931',1.5)
      }
      if(tide.rival){
        const p=proj(tide.rival.hero)
        dot(c,p.x,p.y,4.82,'#fa562e','#281b2d',1.51)
      }
    }
    for(const u of g.law.units){
      const unit=u.officer??u.car,a=proj(unit)
      const player=proj(g.p)
      const spacing=hypot(a.x-player.x,a.y-player.y)
      const size=full?16:clamp(w*.048,7.4,12.6)+5
      const offset=spacing<size?size/max(.001,spacing):1
      const x=clamp(player.x+(a.x-player.x)*offset,6,w-6)
      const y=clamp(player.y+(a.y-player.y)*offset,6,h-6)
      const seen=u.seen&&!g.law.searching
      const ink=seen?sin(g.time*6)>.1?'#ff4a57':'#477bff':'#9daace'
      const head=unit.h-yaw-PI*.5
      if(seen&&!full){
        c.beginPath();c.moveTo(x,y)
        c.arc(x,y,u.officer?14:24,head-.62,head+.62)
        c.fillStyle=ink+'5a';c.fill()
      }
      if(u.car.service){
        const tank=u.car.service==='tank'
        dot(c,x,y,tank?7.2:6.6,ink,'#f4efff',1.4)
        c.save()
        c.translate(x,y)
        c.fillStyle='#fff'
        if(tank){
          c.rotate(head)
          c.fillRect(-3.6,-3.6,6.7,1.45)
          c.fillRect(-3.6,2.15,6.7,1.45)
          c.fillRect(-2.7,-1.35,4.5,2.7)
          c.fillRect(1,-.7,4.3,1.4)
        }else{
          c.font='bold 7px Arial'
          c.textAlign='center';c.textBaseline='middle'
          c.fillText('MP',0,.5)
        }
        c.restore()
      }else dot(c,x,y,u.officer?3.5:4.7,ink,'#f4efff',1.4)
    }
    const pursuit=g.law.helicopter
    if(pursuit){
      const p=proj(pursuit)
      c.save()
      c.translate(p.x,p.y)
      dot(c,0,0,8.6,'#1a273f',g.law.searching?'#aeb7cb':'#ffcd72',1.6)
      c.fillStyle='#fff4db'
      c.beginPath();c.ellipse(1,1,4.6,2.54,0,0,Math.PI*2);c.fill()
      c.fillRect(-6.1,-.8,5,1.3);c.fillRect(-6.1,-2.9,1.5,2.4)
      c.fillRect(.4,-3.5,1.3,2.9);c.fillRect(-4,-4.4,10,1.4)
      c.fillRect(-2.6,4.1,7.4,1.12)
      c.restore()
    }
    if(!full&&!indoor&&!g.jobs.busy){
      for(const b of g.surf.boards){
        if(foamRoute(g.goal?.key)&&g.goal?.z===b.home.z)continue
        const goal=g.goal?.key===boardKey(b)
        if(!goal&&dist(g.p,b.home)>88)continue
        const a=proj(b.home)
        if(a.x<-8||a.x>w+8||a.y<-8||a.y>h+8)continue
        c.save();c.translate(a.x,a.y)
        const r=5.6
        dot(c,0,0,r,goal?'#ffce72':'#6ce4d5','#122d38',1.5)
        c.strokeStyle='#15353b';c.lineWidth=1.4;c.lineCap='round'
        c.beginPath();c.moveTo(-r*.53,r*.27);c.lineTo(-r*.18,-r*.58)
        c.lineTo(r*.52,-r*.18);c.lineTo(-r*.34,-r*.1);c.stroke()
        c.restore()
      }
    }
    if(!full&&!indoor&&!g.jobs.busy){
      for(const b of g.bikes.all){
        if(b===g.bikes.active||dist(g.p,b)<2.2)continue
        const a=proj(b),color=b.kind==='sport'?'#86bbff':'#ff947c'
        if(a.x<-6||a.x>w+6||a.y<-6||a.y>h+6)continue
        c.save()
        c.translate(a.x,a.y)
        c.rotate(b.h-yaw)
        c.lineCap='round'
        c.beginPath();c.moveTo(0,-2.5);c.lineTo(0,2.5)
        c.strokeStyle='#152832';c.lineWidth=5.6;c.stroke()
        c.strokeStyle=color;c.lineWidth=2.75;c.stroke()
        c.restore()
      }
    }
    if(!g.driving){
      const a=proj(g.lastRide)
      dot(c,a.x,a.y,5.2,'#82eccd','#123638',2)
    }
    const badge=(at:Point,color:string,symbol:string,focus=false)=>{
      const a=proj(at)
      const r=full?10.1:7
      if(a.x<-r||a.y<-r||a.x>w+r||a.y>h+r)return
      if(focus)dot(c,a.x,a.y,r+3.5,'#131f26cc','#fffaec',1.6)
      dot(c,a.x,a.y,r,color,'#142730',1.95)
      c.fillStyle='#10212b'
      c.textAlign='center';c.textBaseline='middle'
      c.font='bold '+(full?13:10)+'px Arial,sans-serif'
      c.fillText(symbol,a.x,a.y+.65)
    }
    if(hotel){
      if(!terrace)badge(upper?bed:desk,'#f4cd87',upper?'Z':'R',false)
      badge(lift,'#f0e0c9','↕',false)
      badge(terrace?stage:upper?listening:lobbyClock,'#f4cd87',upper?'♫':'☼',false)
    }
    if(full)this.cityChart.paint(c)
    else if(!indoor){
      for(const order of g.jobs.fresh.remaining)badge(order,ink.mint,order.symbol,g.goal?.key===order.key)
      if(!g.jobs.busy){
        badge(orlaPoint,'#71e3d1','O',g.goal?.key===orlaPoint.key)
        for(const a of g.jobs.displayed){
          if(a===foam){
            if(g.jobs.tracked===foam.id)badge(foam.start,ink.mint,foam.start.symbol,true)
            continue
          }
          if(a===air&&g.jobs.tracked!==air.id)continue
          if(g.jobs.tracked===a.id&&g.goal?.key!==a.start.key)continue
          if(a.start!==crate||g.goal?.key!==fruitStand.key)badge(a.start,ink[a.start.color],a.start.symbol,g.jobs.tracked===a.id)
        }
        if(g.goal?.key!==crate.key)badge(fruitStand,'#ffb351','P',g.goal?.key===fruitStand.key)
        badge(garagePoint,'#92dfe7','M',g.goal?.key===garagePoint.key)
        badge(arcadePoint,'#ff94b4','★',g.goal?.key===arcadePoint.key)
        for(const pad of airfields){
          if(pad===airfields[0]&&g.jobs.tracked===air.id)continue
          badge(pad,'#ffc474','H',g.goal?.key===pad.key)
        }
      }
      if(!g.wheel.active)badge(wheel.platform,'#78dfc6','✸',g.goal?.key==='wheel')
    }
    if(g.goal&&!g.goal.key?.startsWith('skimmer-')&&!g.jobs.fresh.remaining.some(order=>order.key===g.goal?.key)&&!helipad(g.goal.key)&&g.goal.key!=='wheel'&&g.goal.key!==orlaPoint.key&&g.goal.key!==fruitStand.key&&g.goal.key!==garagePoint.key&&g.goal.key!==arcadePoint.key&&(!g.jobs.tracked||!g.jobs.displayed.some(a=>a.start.key===g.goal?.key))){
      if(g.jobs.marker?.color==='blue'&&g.goal.key===g.jobs.marker.key)badge(g.goal,ink.blue,'S',true)
      else{
        const p=proj(g.goal)
        dot(c,p.x,p.y,full?7.5:5.6,'#ffd06c','#3c3428',2.1)
        dot(c,p.x,p.y,2.2,'#463626','',0)
      }
    }
    const p=proj(g.p)
    arrow(c,p.x,p.y,g.p.h-yaw,full?10.9:clamp(w*.048,7.4,12.6))
  }
}
