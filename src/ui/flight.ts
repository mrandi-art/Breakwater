import {abs,dist,round} from '../core/math'
import {airfields,airframe} from '../world/airfields'
import type {Game} from '../sim/game'
import {ceiling} from '../sim/airspace'

const el=(id:string)=>document.getElementById(id)!
function put(id:string,text:string){
  const e=el(id)
  if(e.textContent!==text)e.textContent=text
}
export class FlightHUD {
  private readonly card=el('instruments')
  constructor(private g:Game,resume:()=>void){
    el('aircraft').onclick=()=>{
      g.jobs.customRoute(g.flight.waypoint)
      resume()
    }
    for(const pad of airfields){
      const b=document.createElement('button')
      b.id=pad.key
      b.innerHTML='<span>'+pad.code+'</span> '+pad.name
      b.title='Route to '+pad.name+' helipad'
      b.onclick=()=>{
        g.jobs.customRoute({...pad,name:pad.name+' pad'})
        resume()
      }
      el('airfields').append(b)
    }
  }
  menu(){
    const {flight:f,goal,jobs}=this.g
    el('flightRoutes').hidden=jobs.busy
    el('aircraft').hidden=f.active
    el('aircraft').classList.toggle('tracked',goal?.key==='aircraft')
    for(const pad of airfields)el(pad.key).classList.toggle('tracked',goal?.key===pad.key)
  }
  draw(keyboard:boolean,pad:boolean){
    const {flight:f}=this.g
    this.card.hidden=!f.active||!!f.boarding
    el('interface').classList.toggle('flying',f.active)
    if(!f.active)return
    const cloud=this.g.jobs.cloud
    const nav=f.selectedPad(this.g)
    const distance=nav?round(dist(f,nav)):0
    const use=keyboard?'F':pad?'Y':'Land'
    const up=keyboard?'Space':pad?'A':'Up'
    const down=keyboard?'Shift':pad?'X':'Down'
    const map=keyboard?'M':pad?'View':'Map'
    const blocked=(f.elevation<9||f.speed<3&&!nav)&&f.space.caution
    const warning=!f.landed&&!f.auto&&(blocked||f.y>=ceiling-.1||f.space.caution==='City limit')
    const phase=f.landed?f.rpm<.79?'Starting':'Ready':f.mode==='climb'?'Auto climb':
      f.mode==='cruise'?'Cruise':f.mode==='settle'||f.mode==='here'?'Landing':warning?f.y>=ceiling-.1?'Ceiling':f.space.caution:
      f.vy>1?'Climbing':f.vy< -1?'Descent':f.speed<.57?'Hover':'Manual'
    const waiting=f.mode==='here'&&f.space.passing&&f.elevation<2
    put('airPhase',cloud.active&&!warning?'Ring '+(cloud.next+1):waiting?'Traffic below':phase)
    this.card.classList.toggle('warn',!!warning)
    this.card.classList.toggle('assist',f.auto)
    const site=f.space.pad?.code??f.space.surface
    const local=f.landed?site:f.space.clear?site+' · '+round(f.elevation)+' m':f.space.passing?'Passing':'No landing'
    put('airPad',cloud.active?cloud.gate.y+' m target':nav?nav.code+(distance<4?'':' · '+distance+' m'):local)
    put('airAlt',String(round(f.y)))
    put('airClimb',(abs(f.vy)<.5?'':f.vy>0?'↑ ':'↓ ')+round(abs(f.vy))+' m/s')
    const action=keyboard||pad?use+' to land here':'Tap Land here'
    put('airHint',cloud.active?(keyboard?'F':pad?'Y':'Tap Reset')+' to reset  ·  +4 s':
      f.landed?up+' to lift  ·  '+(keyboard||pad?use+' to exit':'Tap Exit'):
      f.auto?(keyboard||pad?use+' to cancel':'Tap Cancel'):
      nav?use+' → '+nav.code+'  ·  '+down+' to descend':
      f.space.clear?action+'  ·  '+map+' for pads':
      'Find a clear spot  ·  '+map+' for pads')
    put('mph',String(f.mph))
    put('gear',f.auto?'A':'H')
    put('carName',airframe.name)
    const gauge=el('revs').firstElementChild as HTMLElement
    gauge.style.transform='scaleX('+f.rpm+')'
  }
}
