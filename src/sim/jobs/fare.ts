import {abs,clamp,max,min,round} from '../../core/math'
import type {Preference} from '../../world/sunline'
import type {Vehicle} from '../vehicle'

const preferences={
  city:{pace:11.1,weight:1,grace:18,label:'City ride'},
  comfort:{pace:8.8,weight:1.52,grace:23,label:'Smooth ride'},
  express:{pace:14.2,weight:.82,grace:12,label:'Express'}
}

/** Quote once from road distance. A detour or a player-set GPS pin never
 * increases the fare. The clock starts only after the passenger is seated. */
export class Fare {
  static readonly minimum=120
  readonly target:number
  readonly limit:number
  readonly base:number
  readonly maxTip:number
  readonly request:typeof preferences[Preference]
  elapsed=0
  comfort=100
  private lastSpeed=0
  private strike=0
  private previousRating=5
  complaint=''
  constructor(preference:Preference,distance:number,readonly streak:number,readonly circuit:boolean){
    this.request=preferences[preference]
    this.target=Math.ceil(this.request.grace+distance/this.request.pace)
    this.limit=this.target+round(55+distance*.063)
    this.base=Fare.minimum+round(distance/20)*5
    this.maxTip=round(this.base*.105)*5
  }
  get connection(){return 25*min(4,this.streak)}
  get bonus(){return this.connection+(this.circuit?500:0)}
  get late(){return this.elapsed>this.target}
  get remaining(){return max(0,(this.late?this.limit:this.target)-this.elapsed)}
  get score(){
    const lateness=clamp((this.elapsed-this.target)/(this.limit-this.target))
    return clamp(this.comfort-(this.late?12+lateness*68:0),0,100)
  }
  get stars(){return 1+Number(this.score>=28)+Number(this.score>=52)+Number(this.score>=73)+Number(this.score>=90)}
  get tip(){return round(this.maxTip*clamp((this.score-18)/72))}
  get total(){return this.base+this.bonus+this.tip}
  tick(c:Vehicle,dt:number){
    const late=this.late
    this.elapsed+=dt
    this.strike=max(0,this.strike-dt)
    this.complaint=''
    const speed=abs(c.speed)
    const decel=(this.lastSpeed-speed)/max(.001,dt)
    this.lastSpeed=speed
    const impact=c.impact>2.1&&!this.strike
    if(impact)this.strike=.43
    const skid=clamp((c.slip-.23)*1.6)
    const turn=clamp((speed*abs(c.yawRate)-8.1)/12)
    const rough=c.onRoad?0:clamp((speed-3)/8)
    const brake=clamp((decel-12)/8)*clamp((speed-7)/11)
    const loss=(impact?min(48,7+c.impact*2.2):0)+dt*(max(turn*10,skid*23,rough*14)+brake*5.1)
    this.comfort=max(0,this.comfort-loss*this.request.weight)
    if(!late&&this.late)this.complaint='We’re running late. Can we still make it?'
    else if(this.stars<this.previousRating){
      this.complaint=impact?'You all right? Watch the bodywork.':rough?'Can we stick to the street?':
        skid||turn?'Easy on the corners!':brake?'A little softer on the brakes, please.':'We should be there by now.'
    }
    this.previousRating=this.stars
  }
}
