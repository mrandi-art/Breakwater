import * as T from 'three'
import { angle, bearing, clamp, cos, dist, distSq, mix, PI, Random, sin, smooth, sq } from '../core/math'
import type { Game } from '../sim/game'
import {DECK_Y,vendors} from '../world/pier'
import {DJ} from '../sim/jobs/night-shift'
import {shop} from '../world/sunstop'
import {Batch, shade, tint} from './mesh'
import type { Materials } from './materials'
import type { Contacts } from './cars'
import type { QualityControl } from './quality'

const white=0xede4d7,black=0x121719,blue=0x1c3547,gold=0xdaaa51
export interface Style {
  skin:number;hair:number;shirt:number;bottom:number;trim:number
  hairdo:'puff'|'fade'|'bob'
  headphones?:boolean
  apron?:boolean
  hat?:boolean
  glasses?:boolean
  earrings?:boolean
}
const clerk:Style={skin:0xbf784e,hair:0x281918,shirt:0xd54629,trim:0xf9b851,bottom:0x233840,apron:true,earrings:true,hairdo:'puff'}
const dj:Style={skin:0x884931,hair:0x1c1712,shirt:0x1a858e,trim:0xeabc4b,bottom:0x302d3d,headphones:true,hat:true,glasses:true,hairdo:'fade'}
function head(b:Batch,s:Style){
  const {skin,hair}=s
  const lip=tint(skin,0x882421,.63)
  b.loft([
    [-.126,.035,.051,0,-.052],[-.112,.059,.072,0,-.038],[-.086,.077,.086,0,-.02],
    [-.047,.089,.101,0,-.005],[-.023,.091,.11,0,.003],[.027,.092,.111,0,.002],
    [.059,.09,.11,0,.003],[.1,.075,.088,0,.006],[.122,.041,.051,0,.008]
  ],skin,18,.92)
  for(const sign of [-1,1]){
    const x=.039*sign
    b.sphere(sign*.09,-.033,.004,.019,.033,.023,skin)
    b.sphere(sign*.099,-.032,.0,.011,.02,.013,shade(skin,.61))
    if(s.earrings)b.ring(sign*.095,-.091,-.003,.031,.0041,gold,[0,sign*.91,0],14)
    b.sphere(x,-.022,-.101,.019,.009,.006,0xdaaf8a,10)
    b.sphere(x,-.021,-.107,.0081,.008,.004,0x36241e)
    b.sphere(x,-.022,-.111,.005,.006,.002,black)
    b.sphere(x-.002,-.019,-.113,.002,.002,.001,white,5)
    b.tube([sign*.031,-.003,-.111],[sign*.062,.003,-.094],.005,hair,6,.003)
    b.tube([sign*.018,-.002,-.111],[sign*.043,.002,-.107],.003,hair,6,.0058)
    if(s.glasses){
      b.sphere(x,-.021,-.119,.041,.029,.009,0x11242b,12,[0,-sign*.36,0])
      b.tube([sign*.077,-.012,-.102],[sign*.099,-.003,.018],.004,gold,6)
    }
    b.sphere(sign*.014,-.081,-.106,.015,.006,.005,lip,8,[0,0,sign*.23])
  }
  b.sphere(0,-.089,-.106,.025,.006,.008,lip,8)
  b.sphere(0,-.061,-.112,.016,.012,.009,skin,9)
  b.sphere(0,-.042,-.11,.012,.027,.015,skin,8)
  if(s.glasses)b.tube([-.014,-.018,-.12],[.015,-.018,-.12],.004,gold,5)
  b.sphere(0,.061,.023,.105,.092,.109,hair,11)
  b.sphere(0,.021,.064,.098,.101,.071,hair,9)
  const rng=new Random(139)
  if(s.hairdo==='puff'){
    b.tube([0,.075,.08],[0,.146,.127],.058,s.trim,10)
    for(let j=0;j<40;j++){
      const a=rng.range(-PI,PI),r=rng.range(0,.086)
      b.sphere(sin(a)*r,.183+rng.range(-.061,.067),.098+cos(a)*r,.052,.043,.046,shade(hair,rng.range(.81,1.28)),7)
    }
  }
  if(s.hairdo==='bob'){
    b.sphere(0,-.021,.094,.133,.164,.071,hair,11)
    for(const d of [-1,1])b.sphere(d*.091,-.028,.013,.029,.133,.071,hair,9)
  }
  if(s.hat) {
    b.loft([[.004,.134,.151],[.028,.131,.139],[.056,.108,.127],[.131,.095,.119],[.139,.068,.079]],s.trim,16)
    b.loft([[.042,.12,.135],[.069,.111,.128]],s.shirt,14)
  }
  if(s.headphones){
    b.ring(0,-.005,.004,.13,.012,black,[0,0,0],19)
    for(const k of both){
      b.tube([k*.092,-.024,.005],[k*.126,-.024,.005],.062,black,12)
      b.tube([k*.126,-.024,.005],[k*.137,-.024,.005],.048,s.trim,12)
      b.tube([k*.137,-.024,.005],[k*.145,-.024,.005],.033,s.shirt,12)
    }
  }
}
const both=[-1,1]
function figure(b:Batch,s:Style){
  const {skin,shirt,trim,bottom}=s
  for(const d of both){
    const x=.113*d
    b.loft([
      [.093,.061,.063,x,0],[.176,.064,.064,x,0],[.31,.069,.074,x,.014],[.464,.074,.076,x,-.011],
      [.576,.085,.09,x*.93,.005],[.781,.093,.121,x*.87,.017],[.877,.089,.089,x*.83,0],
    ],bottom,10)
    b.loft([[.016,.068,.141,x,-.069],[.043,.072,.149,x,-.058],[.08,.064,.151,x,-.051],[.124,.057,.076,x,-.027]],black,11,.72)
    b.loft([[.012,.071,.147,x,-.063],[.043,.073,.15,x,-.063]],white,11,.72)
  }
  b.loft([[.733,.162,.118],[.841,.198,.14],[.96,.168,.129]],bottom,16)
  b.loft([[.872,.195,.153],[.922,.193,.156],[1.019,.172,.139],[1.152,.168,.131],[1.28,.208,.145,0,-.011],[1.397,.202,.127],[1.439,.165,.107],[1.486,.068,.069]],shirt,16)
  b.loft([[1.425,.068,.064],[1.488,.061,.063],[1.583,.066,.071,0,-.002]],skin,9)
  b.loft([[1.421,.16,.113],[1.454,.121,.102],[1.49,.068,.079]],trim,14)
  for(const d of both){
    b.quad([d*.095,1.434,-.087],[d*.079,1.36,-.129],[0,1.403,-.132],[0,1.447,-.124],trim)
    b.tube([d*.087,1.45,-.082],[d*.016,1.367,-.139],.007,trim,5)
  }
  if(s.apron){
    b.loft([[.654,.187,.128,0,-.073],[.773,.204,.152,0,-.042],[.911,.206,.167,0,-.006],[1.014,.184,.154]],bottom,14,.81)
    b.box(0,1.13,-.152,.278,.324,.039,bottom)
    b.box(0,1.244,-.173,.256,.021,.006,trim)
    b.box(-.055,1.187,-.175,.115,.044,.006,white)
    b.box(-.055,1.187,-.179,.072,.011,.004,blue)
    for(const d of both)b.tube([d*.123,1.28,-.159],[d*.136,1.445,-.049],.016,bottom,6)
  }else{
    b.box(0,1.233,-.16,.183,.123,.008,trim)
    b.box(0,1.234,-.167,.113,.077,.008,black)
    b.box(0,1.234,-.173,.091,.039,.006,white)
  }
}

export class Character {
  root=new T.Group()
  head=new T.Group()
  arms:{side:number;arm:T.Group;fore:T.Group}[]=[]
  constructor(m:Materials,s:Style){
    const body=new Batch(m.solid)
    figure(body,s)
    body.finish(this.root)
    const face=new Batch(m.detail)
    head(face,s)
    face.finish(this.head)
    this.head.position.set(0,1.643,-.022)
    this.root.add(this.head)
    for(const side of both){
      const arm=new T.Group(),fore=new T.Group()
      arm.position.set(side*.205,1.374,0)
      fore.position.set(0,-.289,.004)
      arm.add(fore)
      this.root.add(arm)
      this.arms.push({side,arm,fore})
      const a=new Batch(m.solid),f=new Batch(m.solid)
      a.tube([0,-.298,.004],[0,0,0],.043,s.skin,9,.065)
      a.loft([[-.181,.068,.069],[-.153,.068,.073],[-.056,.073,.079],[.011,.071,.079],[.042,.05,.055],[.047,.026,.029]],s.shirt,11)
      a.tube([0,-.184,0],[0,-.161,0],.072,s.trim,10)
      a.sphere(0,-.29,0,.045,.046,.044,s.skin,8)
      f.loft([[-.265,.029,.034],[-.217,.031,.036],[-.122,.04,.043],[-.05,.049,.051],[0,.041,.039]],s.skin,10)
      f.sphere(0,-.302,-.009,.038,.071,.043,s.skin,8)
      f.sphere(-side*.026,-.301,-.049,.017,.039,.02,s.skin,7)
      for(let j=0;j<4;j++)f.sphere(0,-.357,-.046+j*.021,.014,.029,.011,s.skin,6)
      f.tube([0,-.206,0],[0,-.231,0],.039,side>0?gold:blue,9)
      a.finish(arm)
      f.finish(fore)
    }
  }
  update(g:Game,home:{x:number;z:number},h:number,talk:boolean,gesture:number,contacts:Contacts,y=.17){
    const d=dist(home,g.p)
    const look=clamp(angle(bearing(home,g.p)-h),-1.28,1.28)*smooth(15,3,d)
    const t=g.time
    const move=.003*sin(t*3.41)
    this.root.position.set(home.x,y+move,home.z)
    this.root.rotation.y=-(h+look*.32)
    this.head.rotation.set(talk?-.053+.076*sin(t*9.46):.018*sin(t*2.1),-look*.63+.03*sin(t*2.91),.027*sin(t*3.43))
    for(const {side,arm,fore} of this.arms) {
      const a=side===-1?gesture:0
      const chat=talk?.44+sin(t*5.71)*.29:0
      arm.rotation.set(.14+side*.065*sin(t*2.68)+a*1.23+chat*.376,-side*chat*.21,side*(.153+.18*a))
      fore.rotation.set(.21+chat*1.34+.23*a,side*-.18,0)
    }
    contacts.add(home.x,y+.011,home.z,h,.91,.846)
  }
}

function tapeBag(b:Batch) {
  b.loft([[-.135,.154,.058],[-.105,.217,.099],[.081,.217,.096],[.141,.177,.079]],0x192632,14,.57)
  b.box(0,.019,.089,.371,.179,.033,0x476265)
  b.box(0,.036,.124,.27,.073,.021,0xf39e4d)
  b.box(0,.036,.137,.176,.031,.014,black)
  for(const s of both){
    b.box(s*.151,0,.111,.041,.281,.03,0x322c21)
    b.box(s*.151,.039,.13,.043,.048,.016,gold)
  }
}

export class Cast {
  root=new T.Group()
  jules:Character
  sol:Character
  vendors:Character[]
  bag=new T.Group()
  carried=new T.Group()
  constructor(m:Materials,player:T.Group){
    this.jules=new Character(m,clerk)
    this.sol=new Character(m,dj)
    this.vendors=vendors.map((stall,j)=>{
      const s:Style={
        skin:[0x81492b,0xe59c74,0xb8734e,0x974627][j],
        hair:[0x211913,0xc9a971,0x422e24,0x161621][j],
        shirt:stall.shade,bottom:0x263241,trim:0xf5e8c6,
        hairdo:j===0?'bob':'fade',glasses:j===1,earrings:j===2,hat:j>1,apron:j%2===0
      }
      const clerk=new Character(m,s)
      this.root.add(clerk.root)
      return clerk
    })
    this.root.add(this.jules.root,this.sol.root,this.bag)
    const b=new Batch(m.detail)
    tapeBag(b)
    b.finish(this.bag)
    const personal=new Batch(m.detail)
    tapeBag(personal)
    personal.tube([.135,.1,-.034],[-.092,.344,-.03],.024,0x392e22)
    personal.tube([-.092,.344,-.03],[-.221,.482,-.15],.025,0x392e22)
    personal.tube([-.221,.482,-.15],[-.221,.483,-.273],.028,0x392e22)
    personal.tube([-.22,.483,-.273],[-.162,.36,-.392],.024,0x392e22)
    personal.tube([-.162,.36,-.392],[.146,.017,-.341],.024,0x392e22)
    personal.finish(this.carried)
    this.carried.position.set(.076,.072,.20)
    this.carried.rotation.z=-.106
    player.add(this.carried)
  }
  update(g:Game,contacts:Contacts,q:QualityControl){
    const job=g.jobs.night,talk=g.jobs.talk
    const j=shop.clerk
    const talking=(name:string)=>talk.remaining>0&&talk.who===name
    this.jules.root.visible=g.jobs.shopClosed<=0&&distSq(g.p,j)<sq(37)&&q.visible(j,1.07,1.47,6.7)
    if(this.jules.root.visible){
      const f=job.stage==='collect'?smooth(0,.28,job.timer)*smooth(1.09,.48,job.timer):0
      this.jules.update(g,j,-PI/2,talking('Jules'),f,contacts)
    }
    this.sol.root.visible=distSq(g.p,DJ)<sq(87)&&q.visible(DJ,1.03,1.37,8)
    if(this.sol.root.visible){
      const wave=job.stage==='drop'&&distSq(g.p,DJ)<sq(28)?.83+.31*sin(g.time*5.7):0
      this.sol.update(g,DJ,PI/2,talking('Sol'),wave,contacts)
    }
    for(const [i,stall] of vendors.entries()){
      const vendor=this.vendors[i],d=distSq(g.p,stall)
      vendor.root.visible=d<sq(q.cheap?19:44)&&q.visible(stall,DECK_Y+1.1,1.917,6)
      if(vendor.root.visible)vendor.update(g,stall,stall.h,d<sq(4)&&sin(i+g.time*.66)>.33,0,contacts,DECK_Y)
    }
    this.bag.visible=job.stage==='collect'
    if(this.bag.visible){
      const t=smooth(.18,.928,job.timer)
      const a=shop.bag
      this.bag.position.set(mix(j.x-.327,a.x,t),mix(1.56,.321,t)+.749*sin(t*PI),mix(j.z-.19,a.z,t))
      this.bag.rotation.y=.23+t*1.21
      this.bag.rotation.z=.66*sin(PI*t)
      contacts.add(a.x,.17,a.z,.28,.61,.54)
    }
    this.carried.visible=g.jobs.hasTape&&!g.ride&&(!g.access||g.access.seat<.29)
  }
}
