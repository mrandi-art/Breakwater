import * as T from 'three'
import {cos,distSq,PI,Random,sin,sq,TAU} from '../core/math'
import {CURB} from '../world/city'
import {entryPosts,liftPosts,marlin,roadsideSign,serviceRooms,workbenches} from '../world/marlin'
import type {Game} from '../sim/game'
import type {Materials} from './materials'
import type {QualityControl} from './quality'
import type {Weather} from './weather'
import type {XYZ} from './mesh'
import {Batch,shade} from './mesh'
import {WorkshopArt} from './marlin-art'

const tar=0x222b2c,rail=0x46525a,teal=0x157878,light=0xe7e4cb,red=0xbd422f,pewter=0x9b9f9b
const deep=0x102931,metal=0x909990,yellow=0xf0ad2e,rubber=0x151921
const tubeLight=shade(0xcffaff,3.43)
const west=-PI*.5

/** The workshop is open to the street. The camera orbits the same lift that
 * the player drives over. Keep costly interior details local to this block. */
export class Marlin {
  readonly root=new T.Group()
  private near=new T.Group()
  private lifts:T.Group[]=[]
  private lamps=new T.Group()
  private art=new WorkshopArt()
  constructor(private m:Materials){
    this.root.name=marlin.name
    this.root.position.y=CURB
    this.root.add(this.near,this.lamps)
    for(const [x,z,col,power] of [[214.7,96.77,0xe4f7ff,36],[220.11,101.38,0xffeddb,46]]){
      const lamp=new T.PointLight(col,power,11.35)
      lamp.position.set(x,4.58,z)
      this.lamps.add(lamp)
    }
    this.shell()
    this.apron()
    this.workshop()
    this.art.finish(this.root,{name:'Marlin painted signs',cast:false})
  }
  update(g:Game,q:QualityControl,w:Weather,eye:T.Vector3,outdoors:boolean){
    const d=distSq(marlin.bay,g.p)
    this.root.visible=outdoors&&d<sq(q.settings.skyline*.68)&&q.visible(marlin.bay,3.4,28,43)
    if(!this.root.visible)return
    // Keep the beam falloff local to the shop, especially looking out at
    // night. Off-street views pay no per-fragment cost for the service lights.
    this.lamps.visible=g.garage.active
    this.near.visible=d<sq(q.cheap?39:81)
    for(const rig of this.lifts)rig.visible=!g.garage.active||distSq(eye,rig.position)>sq(3.68)
    if(g.p.x>=205.3&&g.p.x<=225.3&&Math.abs(g.p.z-99)<7.69){
      if(g.garage.active)w.sun.intensity*=.44
    }
  }
  private shell(){
    const m=this.m,a=this.art
    const body=new Batch(m.wall),brick=new Batch(m.brick),metalwork=new Batch(m.solid)
    const glass=new Batch(m.buildingGlass),glow=new Batch(m.matte)
    body.uvScale=4
    brick.uvScale=2.82
    const b=marlin.building
    const h=marlin.roof
    for(const r of serviceRooms){
      brick.box(r.x,h*.5,r.z,r.w,h,r.d,0xbda798)
      metalwork.box(r.x,.37,r.z,r.w+.04,.74,r.d+.048,deep)
    }
    body.box(b.x,h+.69,b.z,b.w,1.38,b.d,0xf8efd7)
    metalwork.box(b.x,h+1.42,b.z,b.w+.46,.17,b.d+.48,teal)
    metalwork.box(b.x,h+1.55,b.z,b.w+.52,.103,b.d+.52,tar)
    metalwork.box(205.38,5.37,99,.34,1.16,b.d,teal)
    metalwork.box(204.83,4.86,99,1.89,.167,b.d+.3,deep)
    glow.box(203.85,4.89,99,.059,.064,b.d+.3,tubeLight)
    for(const z of [84.11,91.16,106.84,113.89]){
      body.box(205.28,2.39,z,.77,4.8,.71,0xede4ca)
      metalwork.box(205.22,.61,z,.94,1.22,.82,teal)
      metalwork.box(205.26,1.41,z,.85,.17,.765,red)
    }
    for(const z of [87.57,110.43]){
      metalwork.box(205.46,2.28,z,.22,4.56,6.2,deep)
      metalwork.box(205.26,4.26,z,.24,.87,6.33,rail)
      a.label(z<99?'paint':'service',205.12,4.26,z,west,5.83,.832)
      if(z<99){
        for(let i=0;i<31;i++)metalwork.box(205.27,.068+.119*i,z,.1,.111,5.88,i%2?0x8f9991:0xb2b9ae)
        metalwork.box(205.19,1.36,z,.085,.43,5.88,teal)
        metalwork.box(205.19,1.685,z,.085,.135,5.88,red)
        for(const dz of [-1.7,0,1.7]){
          metalwork.box(205.18,2.51,z+dz,.086,.69,1.49,tar)
          glass.box(205.126,2.51,z+dz,.028,.524,1.337,0x5d878e)
        }
      }else{
        for(let j=0;j<6;j++){
          const p=z-2.46+j*.99
          const door=j===1||j===2
          glass.box(205.23,door?1.82:2.24,p,.073,door?3.43:2.61,.918,0x82a7a5)
          if(!door)body.box(205.25,.41,p,.38,.82,.94,light)
          if(door)metalwork.box(205.125,1.56,p+(j===1?.385:-.385),.117,.664,.062,pewter)
        }
        metalwork.box(205.16,2.78,z,.103,.085,5.93,light)
        a.label('hours',205.11,1.84,z+1.48,west,.699,.946)
      }
    }
    const signW=15.67
    metalwork.box(205.02,6.38,99,.461,2.81,signW+.09,deep)
    a.label('header',204.768,6.38,99,west,signW,2.72)
    for(const z of [92.89,96,99,102,105.11]){
      metalwork.box(204.35,7.924,z,1.57,.076,.086,rail)
      glow.box(203.62,7.825,z,.32,.105,.574,tubeLight)
    }
    // Air handlers and sheet-metal roof vents.
    for(const z of [89,107,110.1]){
      metalwork.box(212.5,7.98,z,2.61,1.57,2.76,pewter)
      metalwork.box(212.5,8.725,z,2.67,.136,2.83,rail)
      for(let i=0;i<7;i++)metalwork.box(211.17,7.59+i*.131,z,.095,.082,2.22,tar)
    }
    for(const z of [91.35,106.65]){
      metalwork.tube([204.8,.05,z],[204.8,4.65,z],.08,rail,8)
      for(let y=.25;y<4.6;y+=1.05)metalwork.box(204.84,y,z,.271,.063,.204,pewter)
    }
    brick.finish(this.root,{name:'Marlin brickwork'})
    body.finish(this.root,{name:'Workshop parapet'})
    metalwork.finish(this.root,{name:'Shutters and vents'})
    glass.finish(this.root,{name:'Marlin office windows',cast:false})
    glow.finish(this.root,{name:'Canopy lights',cast:false})
  }
  private apron(){
    const m=this.m
    const hard=new Batch(m.solid),concrete=new Batch(m.concrete)
    const ink=new Batch(m.lines)
    concrete.plane(210.08,.009,99,27.44,29.13,0xa8b0a7,6.6)
    // Chevrons pointing up the drive. Each arm has a mitred join at the tip.
    for(const x of [199.58,201.12,202.66])for(const d of [-1,1]){
      const front=99+d*1.63
      const a:XYZ=[x-.63,.029,front],b:XYZ=[x+.51,.029,99],c:XYZ=[x+1.04,.029,99],e:XYZ=[x-.1,.029,front]
      if(d>0)ink.quad(a,e,c,b,yellow)
      else ink.quad(a,b,c,e,yellow)
    }
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const z=99+side*(6.35+i*3.52)
        ink.plane(201.35,.02,z,5.99,.107,light)
      }
      ink.plane(210.09,.021,99+side*3.06,13.07,.112,yellow)
      ink.plane(201.04,.022,99+side*4.19,8.25,.125,teal)
      ink.plane(201.04,.022,99+side*4.51,8.25,.29,teal)
    }
    for(const p of entryPosts){
      hard.tube([p.x,0,p.z],[p.x,1.113,p.z],.152,yellow,10)
      for(const y of [.32,.85])hard.tube([p.x,y,p.z],[p.x,y+.124,p.z],.155,tar,10)
      hard.tube([p.x,0,p.z],[p.x,.088,p.z],.249,rail)
    }
    const {x,z}=roadsideSign
    hard.tube([x,0,z],[x,6.74,z],.214,teal,12)
    hard.box(x,5.35,z,3.82,3.82,.372,deep)
    hard.box(x,2.914,z,3.82,.976,.3,rail)
    for(const s of [1,-1]){
      this.art.label('crest',x,5.35,z+s*.2,s>0?0:PI,3.67,3.67)
      this.art.label(s>0?'way':'reverse',x,2.914,z+s*.176,s>0?0:PI,3.68,.955)
    }
    hard.finish(this.root,{name:'Marlin street sign'})
    concrete.finish(this.root,{name:'Apron',cast:false})
    ink.finish(this.root,{name:'Driveway instructions',cast:false})
  }

  private workshop(){
    const m=this.m
    const floorMaterial=new T.MeshPhongMaterial({map:m.assets.concrete_floor_02,vertexColors:true,shininess:39,specular:0x353a3d})
    floorMaterial.color.setRGB(1.84,2.02,2.21)
    const wood=new Batch(m.wall),slab=new Batch(floorMaterial),tools=new Batch(m.detail)
    const frame=new Batch(m.solid),hard=new Batch(m.metal),tire=new Batch(m.rubber)
    const lamp=new Batch(m.matte)
    const rng=new Random(418)
    const {x,z}=marlin.bay
    const art=this.art
    wood.uvScale=3.3
    slab.uvScale=4.4
    slab.plane(215.11,.012,z,19.77,15.425,0xadb4ac,5.4)
    for(const j of [-1,1]){
      const wall=z+7.64*j
      wood.box(215.28,2.865,wall,19.36,5.71,.114,0xded7c5)
      wood.box(215.28,1.027,wall-j*.08,19.36,2.054,.082,teal)
      frame.box(215.28,2.223,wall-j*.104,19.36,.153,.12,red)
      frame.box(215.28,2.43,wall-j*.109,19.36,.099,.121,deep)
      frame.box(215.28,.129,wall-j*.111,19.36,.258,.21,deep)
      for(let k=0;k<6;k++){
        const colX=206.24+3.62*k
        frame.box(colX,2.78,wall-j*.26,.33,5.56,.19,rail)
        frame.box(colX,2.86,wall-j*.38,.46,5.7,.071,deep)
        hard.box(colX,4.28,wall-j*.44,.48,.07,.09,metal)
      }
      for(let i=0;i<3;i++){
        const px=209.62+i*5.76
        frame.box(px,4.773,wall-j*.46,5.32,.278,.332,tar)
        lamp.box(px,4.687,wall-j*.57,5.178,.138,.22,tubeLight)
      }
      for(let k=0;k<8;k++){
        const px=206.87+k*2.44
        const y=4.06-.31*(k%2)
        hard.tube([px,y,wall-j*.292],[px,4.54,wall-j*.32],.03,metal)
      }
      frame.tube([205.58,4.086,wall-j*.49],[224.81,4.086,wall-j*.49],.044,red)
      frame.tube([205.58,4.27,wall-j*.49],[224.81,4.27,wall-j*.49],.036,rail)
      art.label(j>0?'race':'blue',210.76,3.542,wall-j*.352,j>0?PI:0,.808,1.066)
      art.label(j<0?'race':'blue',223.19,3.536,wall-j*.344,j>0?PI:0,.812,1.078)
      // A removable two-post lift. The base remains in shot at low angles.
      const post=liftPosts[j<0?0:1]
      const group=new T.Group()
      group.position.set(post.x,0,post.z)
      this.lifts.push(group)
      this.near.add(group)
      const rig=new Batch(m.detail)
      rig.box(0,.125,0,.81,.25,.81,deep)
      rig.box(0,2.21,0,.46,4.41,.48,0x216771)
      rig.box(0,4.34,0,.57,.225,.71,deep)
      rig.box(0,2.398,-j*.255,.297,3.738,.047,tar)
      rig.box(0,2.41,-j*.291,.074,3.748,.039,metal)
      rig.box(-.299,1.222,0,.143,.5,.32,0xe9dba9)
      for(const k of [-1,0,1])rig.tube([-.41,1.224+k*.135,0],[-.37,1.224+k*.135,0],.042,k===0?teal:red)
      for(let k=0;k<3;k++)rig.box(0,.31+.22*k,0,.493,.11,.523,yellow)
      rig.finish(group,{name:'Twin post lift'})
      frame.box(x,.036,z+j*.861,6.53,.045,.49,rail)
      frame.box(x,.064,z+j*.861,5.35,.013,.356,0x2b333a)
      frame.box(x,.022,z+1.4*j,7.13,.014,.096,yellow)
      for(let i=-14;i<15;i++)frame.box(x+i*.196,.079,z+j*.861,.047,.023,.377,tar)
      for(const end of [-1,1])for(let i=0;i<6;i++){
        const sx=x+end*3.53,sz=z+j*(.22+i*.213)
        frame.plane(sx,.032,sz,.33,.117,yellow)
      }
    }
    for(let j=0;j<6;j++){
      const px=206.24+3.62*j
      frame.box(px,5.512,99,.226,.45,15.26,rail)
      frame.box(px,5.298,99,.353,.078,15.26,tar)
    }
    for(let i=0;i<6;i++){
      const pz=92.89+i*2.44
      frame.box(215.071,5.207,pz,18.966,.095,.227,deep)
      lamp.box(215.071,5.143,pz,18.966,.046,.147,tubeLight)
    }
    for(let j=-3;j<=3;j++){
      frame.box(224.869,3.34,z+j*2.122,.148,4.55,2.062,0xc4ccc3)
      frame.box(224.802,1.115,z+j*2.122,.214,2.23,2.069,teal)
      frame.box(224.768,2.256,z+j*2.122,.157,.166,2.1,red)
    }
    art.label('header',224.708,3.665,z,west,10.45,2.156)
    art.label('bay',224.703,3.665,z+6.254,west,1.914,.736)
    art.label('tune',224.703,3.665,z-6.254,west,1.92,.733)
    // Steel chests, rails, pegboard and hand tools.
    for(let j=0;j<workbenches.length;j++){
      const bench=workbenches[j],side=j===2?-1:1
      const width=j===0?bench.d:bench.w
      const yaw=j===0?west:side===1?0:PI
      for(const batch of [frame,tools,hard,lamp])batch.frame(bench.x,0,bench.z,yaw)
      frame.box(0,.117,0,width,.19,1.16,tar)
      frame.box(0,.659,0,width,1,.981,j===0?red:deep)
      hard.box(0,1.154,0,width+.049,.139,1.239,metal)
      frame.box(0,1.982,-.294,width-.137,1.569,.082,0x3f4a4b)
      frame.box(0,2.821,-.15,width,.16,.637,tar)
      lamp.box(0,2.751,.07,width-.085,.069,.18,tubeLight)
      const n=Math.floor(width/1.22)
      const palette=[red,teal,0x536277,0x962f1d,0xc99837]
      for(let i=0;i<n;i++){
        const u=width/n,px=(i+.5)*u-width*.5,tone=j===0?red:i%3===0?teal:0x43505c
        for(let k=0;k<4;k++){
          const y=.331+k*.214
          frame.box(px,y,.511,u-.047,.193,.098,tone)
          hard.box(px,y+.046,.578,u*.78,.043,.056,pewter)
        }
        if(i%3!==0){
          const count=rng.int(3,6)
          for(let k=0;k<count;k++){
            const xx=px-u*.31+k*.15,yy=rng.range(.171,.45)
            tools.tube([xx,1.24,.18],[xx,1.24+yy,.18],.068,rng.pick(palette),8)
            hard.tube([xx,1.244+yy,.18],[xx,1.28+yy,.18],.049,light,8)
          }
        }
        for(let k=0;k<5;k++){
          const xx=px+(k-2)*.184
          const y=2.549-rng.range(.047,.31),l=rng.range(.2,.51)
          hard.tube([xx,y,-.205],[xx,y-l,-.205],.023,pewter,5)
          if(i%2===0){
            hard.ring(xx,y,-.198,.051,.021,pewter,[0,0,0],7)
            tools.tube([xx,y-l,-.205],[xx,y-l+.178,-.205],.041,k%2?red:tar)
          }else hard.tube([xx-.074,y,-.21],[xx+.074,y,-.21],.033,metal,6)
        }
      }
    }
    for(const batch of [frame,tools,hard,lamp])batch.frame()
    // Caged wall fan, tyre stacks, and a compressed air hose.
    for(const s of [-1,1]){
      const cz=z+s*6.68
      for(const xx of [207.29,208.07,208.85])for(let i=0;i<(xx===208.07?5:4);i++){
        const y=.141+i*.248
        tire.ring(xx,y,cz,.265,.104,rubber,[PI*.5,0,0],15)
        tire.tube([xx,y-.101,cz],[xx,y+.101,cz],.351,rubber,15,.351,false)
        tools.tube([xx,y-.011,cz],[xx,y+.011,cz],.365,0x242829,15,.365,false)
      }
      const fx=207.94,fy=3.17
      frame.tube([fx,fy,cz+s*.41],[fx,fy,cz],.688,tar,20)
      hard.ring(fx,fy,cz-s*.018,.691,.042,rail)
      for(let k=0;k<11;k++){
        const a=k*TAU/11
        hard.tube([fx,fy,cz-s*.06],[fx+sin(a)*.663,fy+cos(a)*.663,cz-s*.06],.019,rail,4)
      }
      for(let i=1;i<=5;i++)tools.ring(210.21,1.703,cz-s*i*.04,.44,.026,i%2?yellow:0xe39127)
      tools.tube([210.66,1.703,cz],[210.74,.307,cz-s*.64],.032,yellow)
    }
    wood.finish(this.root,{name:'Painted workshop walls'})
    slab.finish(this.root,{name:'Service floor',cast:false})
    frame.finish(this.near,{name:'Lift rails and chests'})
    tools.finish(this.near,{name:'Workshop equipment',cast:false})
    hard.finish(this.near,{name:'Workshop fittings',cast:false})
    tire.finish(this.near,{name:'Used tyres'})
    lamp.finish(this.near,{name:'Workshop lighting',cast:false})
  }
}
