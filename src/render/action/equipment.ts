import * as T from 'three'
import {clamp,dist,max,sin,smooth} from '../../core/math'
import type {Game} from '../../sim/game'
import type {Item} from '../../sim/action/loadout'
import {Batch} from '../mesh'
import type {Rig} from '../rig'

type Art=Item|'rocket'|'shell'
const dark=0x202431,steel=0x56606b,silver=0xb4bcc1,brass=0xdba959,wood=0x92502d
const olive=0x626844,red=0x9a351f
const color=new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x464447})
const shapes=new Map<Art,T.BufferGeometry>()

/** Original low-poly props in the character's local coordinates. One shared
 * silhouette per item, drawn only while raised or in flight. */
export function itemGeometry(id:Art){
  const cached=shapes.get(id)
  if(cached)return cached
  const b=new Batch()
  switch(id){
    case 'revolver':
      b.loft([[-.093,.029,.048,0,.025],[-.061,.032,.043,0,.021],[.066,.025,.035,0,-.015]],wood,10,.62)
      b.box(0,.084,-.112,.046,.064,.287,steel,silver)
      b.tube([0,.066,-.105],[0,.066,-.018],.05,dark,12)
      b.tube([0,.066,-.084],[0,.066,-.06],.051,brass,12)
      b.box(0,.121,-.189,.024,.012,.167,silver)
      b.box(0,.134,-.249,.01,.019,.023,brass)
      b.box(0,.078,-.246,.052,.049,.064,steel)
      break
    case 'shotgun':
      b.loft([[-.036,.033,.082,0,.244],[.018,.041,.162,0,.159],[.096,.033,.169,0,.153]],wood,8,.44)
      b.box(0,.04,-.058,.064,.119,.213,dark,steel)
      b.box(0,.082,-.377,.062,.061,.604,steel,dark)
      b.box(0,.032,-.286,.082,.067,.221,wood)
      for(let i=0;i<8;i++)b.box(0,.032,-.197-i*.024,.085,.058,.008,0x5c321d)
      b.box(0,.076,-.065,.067,.032,.174,silver)
      b.box(0,.12,-.643,.015,.017,.022,red)
      break
    case 'rifle':
      b.box(0,.056,.144,.059,.058,.288,steel)
      b.loft([[-.035,.033,.061,0,.227],[.08,.035,.099,0,.184]],dark,8,.3)
      b.box(0,.041,-.114,.071,.126,.304,dark,steel)
      b.box(0,-.011,0,.052,.162,.069,dark)
      b.loft([[-.154,.036,.047,0,-.209],[.037,.032,.053,0,-.13]],0x34383b,8,.27)
      b.box(0,.07,-.317,.081,.094,.243,0x385756)
      for(let i=0;i<6;i++)b.box(0,.09,-.24-i*.032,.084,.021,.017,dark)
      b.box(0,.128,-.151,.045,.044,.177,steel)
      b.box(0,.143,-.212,.056,.02,.068,silver)
      b.box(0,.119,-.277,.058,.012,.056,brass)
      b.tube([0,.074,-.407],[0,.074,-.618],.022,dark,8)
      b.box(0,.071,-.602,.056,.064,.085,steel)
      break
    case 'rpg':
      b.box(0,.036,.006,.064,.174,.083,dark)
      b.tube([0,.136,.452],[0,.136,-.479],.083,olive,12)
      b.tube([0,.136,.489],[0,.136,.351],.122,steel,12,.088)
      b.tube([0,.136,.497],[0,.136,.482],.124,silver,12)
      b.tube([0,.136,.499],[0,.136,.497],.096,dark,12)
      b.tube([0,.136,.501],[0,.136,.499],.073,0x0f1319,12)
      b.tube([0,.136,.329],[0,.136,.309],.09,brass,12)
      for(const z of [.293,.254,-.17,-.417])b.tube([0,.136,z],[0,.136,z-.032],.093,z===.254?brass:steel,12)
      b.box(0,.043,-.213,.074,.125,.064,dark)
      b.box(.029,.208,-.071,.09,.084,.14,steel)
      b.tube([0,.136,-.461],[0,.136,-.57],.056,steel,10,.112)
      b.tube([0,.136,-.57],[0,.136,-.807],.112,0x969564,10,.012)
      break
    case 'shell':
      b.sphere(0,0,0,.107,.107,.186,0xffdca9,9)
      b.tube([0,0,.143],[0,0,.079],.104,brass,10)
      break
    case 'rocket':
      b.tube([0,0,.189],[0,0,-.072],.048,dark,8,.079)
      b.tube([0,0,-.07],[0,0,-.227],.087,olive,8,.009)
      b.box(0,0,.141,.192,.023,.083,steel)
      b.box(0,0,.141,.023,.192,.083,steel)
      break
    case 'molotov':
      b.loft([[-.114,.05,.05],[-.099,.062,.062],[.088,.061,.061],[.134,.029,.029],
        [.191,.027,.027],[.201,.032,.032]],0x31644b,14)
      b.tube([0,-.064,0],[0,.047,0],.063,0xe6cc92,14)
      b.tube([0,-.05,0],[0,.016,0],.064,red,14)
      b.tube([0,.176,0],[0,.195,0],.034,brass,12)
      b.sphere(0,.216,0,.034,.036,.031,0x281a1d)
      break
  }
  const geo=b.geometry()
  shapes.set(id,geo)
  return geo
}
const flame=new T.MeshBasicMaterial({color:0xffb543,toneMapped:false})
const center=new T.MeshBasicMaterial({color:0xfff3ac,toneMapped:false})
const glow=new T.OctahedronGeometry(1,1)

export function prop(id:Art){
  const mesh=new T.Mesh(itemGeometry(id),id==='shell'?center:color)
  mesh.name='Sunport '+id
  mesh.castShadow=mesh.receiveShadow=true
  if(id==='molotov'){
    mesh.add(new T.Mesh(glow,flame),new T.Mesh(glow,center))
    mesh.children[0].position.y=.289
    mesh.children[1].position.y=.261
    mesh.children[1].scale.set(.032,.057,.033)
  }
  return mesh
}
export function flicker(m:T.Object3D,t:number){
  const f=m.children[0]
  f.scale.set(.028,.089+.028*sin(t*26)+.019*sin(t*49),.026)
  f.rotation.z=.21*sin(t*17)-.21
}

export class HeldItem {
  readonly root=new T.Group()
  private current?:T.Mesh
  private cache=new Map<Art,T.Mesh>()
  private id?:Item
  readonly tip=new T.Vector3()
  update(rig:Rig,g:Game){
    const c=g.combat,id=c.kit.item.id
    this.root.visible=c.focus>.045&&!g.driving&&!g.access&&!g.falls.has(g.hero)
    if(!this.root.visible)return
    if(id!==this.id){
      if(this.current)this.current.visible=false
      let model=this.cache.get(id)
      if(!model){model=prop(id);this.cache.set(id,model);this.root.add(model)}
      this.current=model
      this.id=id
    }
    const p=c.aim?.point,h=g.hero
    const pitch=p?clamp(Math.atan2(p.y-h.y-1.36,max(.3,dist(h,p))),-.94,.56):0
    const reach=smooth(.05,.68,c.focus)
    rig.limbs[1].fore.localToWorld(this.root.position.set(0,-.323,0))
    const lift=id==='molotov'?-.11+.12*sin(g.time*3.3):pitch+c.kick*(id==='shotgun'?.19:.094)
    this.root.rotation.set(lift*reach-(1-reach)*.73,-h.h,0,'YXZ')
    this.root.scale.setScalar(.55+reach*.45)
    this.current!.visible=id!=='molotov'||(c.toss<=0&&c.charge>0)
    if(id==='molotov')flicker(this.current!,g.time)
    const z=id==='revolver'?-.282:id==='shotgun'?-.687:id==='rpg'?-.812:-.654
    this.root.localToWorld(this.tip.set(0,id==='rpg'?.136:.083,z))
  }
}
