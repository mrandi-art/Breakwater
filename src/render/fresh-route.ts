import * as T from 'three'
import {distSq,PI,sin,smooth,sq} from '../core/math'
import type {Game} from '../sim/game'
import type {Ticket} from '../world/fresh-route'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import type {Contacts} from './cars'
import {Character} from './cast'
import {Batch} from './mesh'

const dark=0x0f3c39,mint=0x59e1be,canvas=0x14736c,orange=0xff922d,cream=0xffebb8
const both=[-1,1]
function box(m:Materials){
  const b=new Batch(m.detail)
  b.box(0,.122,0,.438,.239,.34,0xba7441)
  b.box(0,.239,0,.45,.059,.353,0xde9348)
  for(const side of both){
    b.box(.15*side,.137,0,.028,.271,.359,canvas)
    b.box(0,.134,side*.172,.13,.076,.007,cream)
    b.box(0,.131,side*.178,.083,.034,.004,orange)
  }
  return b
}
function cooler(m:Materials){
  const b=new Batch(m.detail)
  b.box(0,.275,.236,.412,.451,.243,dark)
  b.box(0,.288,.25,.421,.379,.242,canvas)
  b.box(0,.47,.246,.433,.088,.263,dark)
  b.box(0,.426,.249,.43,.023,.263,orange)
  b.box(0,.094,.367,.342,.049,.022,mint)
  // Reflective strips, shoulder straps and a sewn-on citrus badge.
  b.tube([0,.267,.371],[0,.267,.38],.116,cream,20)
  b.tube([0,.267,.38],[0,.267,.389],.099,orange,20)
  for(let i=0;i<4;i++){
    const x=sin(i*PI*.25)*.098,y=Math.cos(i*PI*.25)*.098
    b.tube([-x,.267-y,.39],[x,.267+y,.39],.005,cream,5)
  }
  for(const s of both){
    b.box(.184*s,.212,.373,.02,.22,.013,cream)
    b.tube([.144*s,.399,.187],[.13*s,.536,.047],.026,dark,7)
    b.tube([.13*s,.536,.047],[.148*s,.514,-.095],.025,dark,7)
    b.tube([.148*s,.514,-.095],[.167*s,.326,-.119],.023,canvas,7)
    b.tube([.167*s,.326,-.119],[.167*s,.108,.131],.024,dark,7)
  }
  return b
}

function actor(m:Materials,p:Ticket){
  const i=p.seed
  return new Character(m,{
    hair:[0x3c2520,0x261a18,0x553122,0x16171d][i%4],hairdo:(['puff','bob','fade'] as const)[i%3],
    skin:[0xa55c37,0x733921,0xf1b581,0xd38962][i%4],shirt:[0xd76c34,0x2c5282,0x3ba087,0xe65a62,0xcc7736,0xfbb936][i%6],
    glasses:i===4||i===9,hat:i===7||i===0,earrings:i===3||i===6,apron:i===8,bottom:0x203347,trim:cream,
  })
}

/** Only allocate people on the first close approach. Reuse them on rematches. */
export class FreshView {
  readonly root=new T.Group()
  private cast=new Map<string,Character>()
  private pack?:T.Mesh
  private ring?:T.Mesh
  private parcel?:T.Mesh
  constructor(private m:Materials,private player:T.Group){}
  update(g:Game,contacts:Contacts,q:QualityControl,outdoors:boolean){
    const job=g.jobs.fresh,last=job.receipt
    const thanking=last&&g.time-last.at<4.25&&(!g.jobs.busy||job.active)
    this.root.visible=outdoors&&(job.active||!!thanking)
    if(job.active&&!this.pack){
      this.pack=cooler(this.m).finish(this.player,{name:'Pomelo cooler'})
      this.parcel=box(this.m).finish(this.root,{name:'Market delivery'})
      const line=new Batch(new T.MeshBasicMaterial({vertexColors:true}))
      line.ring(0,0,0,.97,.027,mint,[PI*.5,0,0],40)
      line.ring(0,0,0,.88,.013,cream,[PI*.5,0,0],40)
      this.ring=line.finish(this.root,{name:'Delivery',cast:false,receive:false})
    }
    if(this.pack)this.pack.visible=job.active&&!g.driving&&(!g.access||g.access.seat<.22)&&!g.hero.swimming
    if(!this.root.visible||!this.ring||!this.parcel)return
    for(const person of this.cast.values())person.root.visible=false
    this.ring.visible=this.parcel.visible=false
    const show=(p:Ticket,done:boolean)=>{
      if(distSq(g.p,p)>sq(q.cheap?54:92)||!q.visible(p,1.23,1.65,4))return
      let person=this.cast.get(p.key)
      if(!person){
        person=actor(this.m,p)
        this.cast.set(p.key,person)
        this.root.add(person.root)
      }
      const y=g.city.ground(p)
      person.root.visible=true
      const gesture=done?.15:smooth(-.27,.53,sin(g.time*1.85+p.seed))*(.88+.115*sin(g.time*8))
      person.update(g,p,p.h-PI*.5,done,gesture,contacts,y)
      if(done){
        this.parcel!.visible=true
        this.parcel!.position.set(p.x+.48*sin(p.h),y,p.z-.48*Math.cos(p.h))
        this.parcel!.rotation.y=-p.h+1.39
      }else{
        // Numbered targets are spaced farther apart than the ring's draw range.
        if(distSq(g.p,p)>sq(34))return
        this.ring!.visible=true
        this.ring!.position.set(p.x,y+.04,p.z)
        this.ring!.scale.setScalar(.98+.056*sin(g.time*3))
      }
    }
    if(thanking)show(last.order,true)
    for(const p of job.remaining)show(p,false)
  }
}
