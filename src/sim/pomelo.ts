import {abs,distSq} from '../core/math'
import {cup,fruitStand,stalls,yard} from '../world/pomelo'
import type {Game} from './game'
import type {Action} from './director'
import type {FootTraffic} from './walkers'
import {onFoot} from './action/combat'

export class Pomelo {
  served=-10
  greeted=-10
  constructor(crowd:FootTraffic){
    // Independent, evenly spaced walkers. Leave both random streams and the
    // block paths untouched. Shoppers still use ordinary avoidance and falls.
    const block={x:yard.x,z:yard.z,w:3.4,d:17.8}
    for(const [i,seed] of [23,146,17,67,55,109].entries()){
      const s=i*2*(block.w+block.d)/6+.9
      const west=s<block.d
      const x=yard.x+(west?-1:1)*block.w*.5
      const z=yard.z+(west?block.d*.5-s:s-1.5*block.d-block.w)
      crowd.people.push({id:crowd.people.length,seed,x,y:crowd.city.ground({x,z}),z,h:west?0:Math.PI,
        block,s,side:0,dir:1,stride:i,panic:0,idle:0,cruise:1.03,speed:1.03})
    }
  }
  offer(g:Game):Action|null{
    const p=g.hero
    if(distSq(p,fruitStand)>1.85**2||abs(p.z-stalls[0].z)>1.79||p.x<238.76||
      g.jobs.busy||g.gallery.active||g.heat||g.combat.defeated||!onFoot(g))return null
    const cooling=g.time-this.served<3
    const label=cooling?'Nia is slicing fruit…':p.health>=100?'Talk to Nia  ·  Full health':
      'Mango cup  ·  +'+Math.min(cup.health,Math.ceil(100-p.health))+' health  ·  $'+cup.price
    return {label,run:()=>{
      this.greeted=g.time
      if(g.time-this.served<3){g.say('Just a moment','Nia is slicing the next mango.',1.4);return}
      if(p.health>=100){g.say('Feeling good','Your health is full. Come back for a mango cup.',2.4);return}
      if(g.funds<cup.price){g.say('Short on cash','A mango cup costs $'+cup.price+'.',2);return}
      const added=Math.min(cup.health,100-p.health)
      p.health+=added
      g.funds-=cup.price
      this.served=g.time
      g.cue('cash')
      g.say('Mango cup','+'+Math.round(added)+' health  ·  −$'+cup.price+'  ·  Pomelo Yard',2.6)
    }}
  }
}
