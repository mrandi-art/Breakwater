import { ImpactEffects } from './impacts'
import { Finish } from './finish'
import { StreetProbe } from './probe'
import {CloudCourse} from './cloudbreak'
import { TideCourse } from './high-tide'
import { RaceSigns } from './race'
import { PearlBeach } from './lifeguard'
import { Pier } from './pier'
import { Cast } from './cast'
import { Marlin } from './marlin'
import {CutCourse} from './cut-through'
import {FreshView} from './fresh-route'
import {Orla} from './orla'
import {PomeloView} from './pomelo'
import { Market } from './market'
import { Glows } from './glows'
import { Fixtures } from './furniture'
import { GroundLighting, RoadMirror } from './ground-lighting'
import * as T from 'three'
import { abs, angle, distSq, max, min, sq } from '../core/math'
import type { Controls } from '../core/input'
import type { Game } from '../sim/game'
import { Materials } from './materials'
import type { Assets } from './materials'
import {Sailing} from './sloops'
import {Gulls} from './gulls'
import { Weather } from './weather'
import { DriverMirror } from './driver-mirror'
import { DriverDash } from './driver-dash'
import {DashboardMedia} from './dashboard-media'
import type {MediaSource} from './dashboard-media'
import { InteriorGlass } from './interior-glass'
import { FollowCamera } from './camera'
import {courtTexture} from './court'
import { makeTerrain } from './terrain'
import { Architecture } from './buildings'
import { Trees } from './trees'
import { Cars, Contacts } from './cars'
import { QualityControl, useAntialiasing } from './quality'
import type { Preference } from './quality'
import {SurfView} from './surf'
import { FlightView } from './flight'
import { BikeView } from './bikes'
import { People } from './people'

export class WorldView {
  renderer:T.WebGLRenderer
  finish:Finish
  scene=new T.Scene()
  camera=new FollowCamera()
  private glass=new InteriorGlass()
  private dash?:DriverDash
  private media?:DashboardMedia
  mediaSource?:MediaSource
  rearView?:DriverMirror
  private coarse=matchMedia('(pointer:coarse)')
  m:Materials
  weather:Weather
  private sailing=new Sailing()
  private gulls=new Gulls()
  contacts:Contacts
  buildings:Architecture
  trees:Trees
  cars:Cars
  bikes:BikeView
  flight:FlightView
  surf:SurfView
  people:People
  cube:T.CubeCamera
  private probe?:StreetProbe
  lastCube={x:-10000,z:0}
  lastSky=-100
  lastStorm=-1
  lastTime=-100
  pixelScale=1
  private mobileShadowFrame=0
  quality:QualityControl
  ground:T.Group
  fixtures:Fixtures
  lighting:GroundLighting
  mirror=new RoadMirror()
  glows=new Glows()
  effects=new ImpactEffects()
  race:RaceSigns
  cloud=new CloudCourse()
  tide:TideCourse
  pier:Pier
  beach:PearlBeach
  orla:Orla
  yard=new PomeloView()
  course=new CutCourse()
  fresh:FreshView
  market:Market
  marlin:Marlin
  private shopping=false
  cast:Cast
  get software(){return this.quality.software}
  constructor(readonly canvas:HTMLCanvasElement,readonly game:Game,assets:Assets) {
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:useAntialiasing(),alpha:false,powerPreference:'high-performance'})
    this.quality=new QualityControl(renderer)
    this.finish=new Finish(renderer)
    renderer.setClearColor(0xaacfdd)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    // On mobile, refresh the sun shadow map periodically instead of every frame.
    renderer.shadowMap.autoUpdate=!matchMedia('(pointer:coarse)').matches
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.05
    this.m=new Materials(assets)
    this.weather=new Weather(this.scene,this.m)
    this.lighting=new GroundLighting(this.m)
    this.contacts=new Contacts(this.m)
    this.buildings=new Architecture(game.city,this.m)
    this.trees=new Trees(game.city,this.m)
    this.cars=new Cars(this.m)
    this.bikes=new BikeView(game,this.m)
    this.flight=new FlightView(this.m)
    this.surf=new SurfView(this.m)
    this.scene.add(this.bikes.root,this.flight.root,this.surf.root)
    this.people=new People(this.m)
    this.fixtures=new Fixtures(game,this.m)
    this.market=new Market(this.m)
    this.marlin=new Marlin(this.m)
    this.scene.add(this.marlin.root)
    this.pier=new Pier(this.m)
    this.beach=new PearlBeach(this.m)
    this.race=new RaceSigns(this.m)
    this.tide=new TideCourse(game,this.m)
    this.scene.add(this.race.root,this.tide.root,this.cloud.root,this.effects.root)
    this.scene.add(this.pier.root,this.beach.root,this.sailing.root,this.gulls.root)
    this.cast=new Cast(this.m,this.people.hero.body)
    this.fresh=new FreshView(this.m,this.people.hero.body)
    this.orla=new Orla(this.m)
    this.scene.add(this.fresh.root,this.course.root,this.orla.root)
    this.scene.add(this.cast.root)
    this.scene.add(this.fixtures.root,this.glows.mesh,this.market.root,this.yard.root)
    this.ground=makeTerrain(game.city,this.m,courtTexture())
    this.scene.add(this.ground,this.buildings.root,this.trees.root,this.cars.root,this.people.root,this.contacts.mesh)
    const mobile=matchMedia('(pointer:coarse)').matches
    this.cube=new T.CubeCamera(.37,154,new T.WebGLCubeRenderTarget(mobile?64:128,{type:T.HalfFloatType,generateMipmaps:!mobile,minFilter:mobile?T.LinearFilter:T.LinearMipmapLinearFilter}))
    this.applySettings()
  }
  applySettings(pref?:Preference) {
    if(pref)this.quality.set(pref)
    this.lastSky=-100
    const {shadowSize,filter}=this.quality.settings
    const shadow=this.weather.sun.shadow
    this.renderer.shadowMap.enabled=!!shadowSize
    this.weather.sun.castShadow=!!shadowSize
    this.renderer.shadowMap.type=this.quality.level==='performance'?T.BasicShadowMap:T.PCFShadowMap
    if(shadowSize&&shadow.mapSize.x!==shadowSize) {
      shadow.map?.dispose()
      shadow.map=null
      shadow.mapSize.setScalar(shadowSize)
    }
    this.m.configureTextures(this.quality.cheap,filter)
    this.weather.economy(this.quality.cheap)
    this.m.road.normalMap=this.quality.cheap?null:this.m.assets.asphalt_02_normal
    this.m.pavement.normalMap=this.quality.cheap?null:this.m.assets.concrete_pavement_02_normal
    this.m.road.needsUpdate=this.m.pavement.needsUpdate=true
    this.buildings.reset()
    this.resize()
  }
  resize() {
    const w=window.innerWidth,h=window.innerHeight
    // Performance preset targets a 1600px-wide / 720px-tall drawing buffer
    // in landscape. Respect the browser DPR, but never render above that cap.
    // FrameBudget's pixelScale remains an emergency downscale on slow devices.
    const ratio=min(window.devicePixelRatio||1,this.quality.settings.resolution/max(w,h))
    this.renderer.setPixelRatio(ratio*this.pixelScale*this.quality.budget.scale)
    this.renderer.setSize(w,h,false)
    this.finish.resize(this.quality.level)
    this.camera.view.aspect=w/h
    this.camera.view.updateProjectionMatrix()
  }
  refreshReflections(){
    const {renderer,game:g}=this
    this.m.fireLights.count.value=0
    if(this.quality.cheap){
      this.probe??=new StreetProbe()
      this.m.env.value=this.probe.update(g,this.weather)
    }else{
      this.lighting.reflectionStrength.value=0
      this.m.env.value=null
      const bikes=this.bikes.root.visible,flight=this.flight.root.visible,surf=this.surf.root.visible
      this.surf.root.visible=this.flight.root.visible=false
      this.bikes.root.visible=this.cars.root.visible=this.people.root.visible=this.contacts.mesh.visible=false
      this.cube.position.set(g.p.x,g.p.y+1.29,g.p.z)
      renderer.shadowMap.autoUpdate=false
      this.cube.update(renderer,this.scene)
      renderer.shadowMap.autoUpdate=true
      this.bikes.root.visible=bikes
      this.surf.root.visible=surf
      this.flight.root.visible=flight
      this.cars.root.visible=this.people.root.visible=this.contacts.mesh.visible=true
      this.m.env.value=this.cube.renderTarget.texture
    }
    this.lastCube={x:g.p.x,z:g.p.z}
    this.lastSky=g.clock
    this.lastTime=g.time
    this.lastStorm=g.rain
  }
  draw(dt:number,controls:Controls,instant=false) {
    const g=this.game
    if(this.quality.standby&&g.active) {
      this.quality.standby=false
      this.quality.switch(this.quality.automatic)
      this.resize()
      instant=true
    }
    const change=this.quality.samples(dt)
    if(change==='preset')this.applySettings()
    else if(change==='resize')this.resize()
    // Quality measures wall time. Animation follows the simulation.
    const elapsed=dt*g.timeScale
    this.camera.update(g,controls,elapsed,instant)
    const back=controls.has('KeyB')
    const bikeRear=this.bikes.prepareMirrors(g,this.quality,this.camera.bikePOV&&!back)
    let carRear:T.Camera|undefined
    if(this.camera.carPOV&&g.ride&&!back&&abs(angle(this.camera.yaw-g.ride.h))<1.05){
      if(!this.rearView){
        this.rearView=new DriverMirror()
        this.scene.add(this.rearView.mesh)
      }
      this.rearView.resize(innerWidth,innerHeight,this.coarse.matches,g.jobs.racing)
      carRear=this.rearView.prepare(g,g.ride,this.quality.level)
    }else this.rearView?.hide()
    this.quality.startFrame(this.camera.view,g.p,bikeRear??carRear)
    this.weather.update(g,this.camera.view)
    this.market.update(g,this.quality,elapsed,instant)
    const outdoors=!this.market.occluded(this.camera.view.position,this.quality)
    for(const object of [this.ground,this.buildings.root,this.trees.root,this.cars.root,this.fixtures.root,this.weather.sky,this.weather.water])object.visible=outdoors
    if(this.shopping!==g.garage.active){
      this.shopping=g.garage.active
      this.lastSky=-100
    }
    this.marlin.update(g,this.quality,this.weather,this.camera.view.position,outdoors)
    this.race.update(g,outdoors)
    this.cloud.update(g,outdoors)
    this.tide.update(g,outdoors,this.quality,this.weather.ocean.view)
    this.contacts.reset()
    this.orla.update(g,this.quality,this.weather.night,this.contacts,outdoors)
    this.yard.update(g,this.quality,this.weather.night,this.contacts,outdoors)
    this.course.update(g,this.quality,this.weather.night,outdoors)
    if(outdoors) {
      this.pier.update(g,this.quality,this.weather.night,this.contacts)
      this.beach.update(g,this.quality,this.weather.night,this.contacts)
      this.sailing.update(g,this.quality,this.weather.night,this.weather.ocean.view)
      this.gulls.update(g,this.quality,this.weather.night)
      this.buildings.update(g.p,this.quality,instant?20:1,g.flight.active?g.flight.y:0)
      for(const t of this.ground.children) {
        if(!(t instanceof T.Mesh))continue
        const s=t.geometry.boundingSphere
        const d2=distSq(s.center,g.p)
        if(t.name==='Court detail'||t.name==='Court silhouette'){
          const near=!this.quality.cheap&&d2<sq(42)
          t.visible=d2<sq(118)&&near===(t.name==='Court detail')
          continue
        }
        const d=t.name==='Infrastructure'||t.name==='Pearl Beach'?102:t.name==='Road paint'?255:t.name==='Guardrails'?this.quality.settings.skyline:Infinity
        t.visible=d2<sq(d+s.radius)
      }
      this.trees.update(g,this.quality,this.contacts)
      this.cars.update(g,this.contacts,this.weather.night,this.quality,this.camera.carPOV)
      this.fixtures.update(g,this.quality,this.weather.night,this.contacts)
    }
    if(!outdoors)this.pier.root.visible=this.beach.root.visible=this.sailing.root.visible=this.gulls.root.visible=false
    this.flight.update(g,this.contacts,this.quality,this.weather.night,outdoors,this.camera.pilotPOV)
    this.bikes.update(g,this.contacts,this.quality,outdoors)
    this.surf.update(g,this.quality,outdoors,this.weather.night,this.weather.ocean.view)
    this.people.update(g,this.contacts,this.quality,outdoors,this.camera.carPOV)
    this.cast.update(g,this.contacts,this.quality)
    this.fresh.update(g,this.contacts,this.quality,outdoors)
    this.people.hero.cockpit(this.camera.bikePOV||this.camera.pilotPOV||this.camera.carPOV,this.camera.carPOV)
    if(this.camera.bikePOV&&controls.has('KeyB')||!g.driving&&distSq(this.camera.view.position,g.hero)<.31)this.people.hero.root.visible=false
    if(!outdoors)this.weather.drops.visible=false
    this.contacts.finish()
    this.effects.root.visible=false
    this.weather.mirror.blend.value=0
    if(outdoors&&(!this.m.env.value||((abs(this.lastSky-g.clock)>1||abs(this.lastStorm-g.rain)>.3||distSq(g.p,this.lastCube)>sq(this.quality.settings.reflection)&&g.time-this.lastTime>.6)&&(!this.coarse.matches||g.time-this.lastTime>2.5)))) this.refreshReflections()
    if(outdoors)this.glows.update(g,this.quality,this.weather.night,this.camera.view)
    else this.glows.mesh.visible=false
    this.lighting.update(g,this.quality.cheap)
    const cabin=this.camera.carPOV&&g.ride&&outdoors&&!back?this.cars.near.get(g.ride.id):undefined
    if(cabin&&this.rearView?.active)this.rearView.refresh(g,this.weather.night,this.renderer,this.scene,
      [cabin.root,this.people.hero.root,this.weather.drops])
    if(bikeRear&&outdoors)this.bikes.dash?.render(this.renderer,this.scene,[this.bikes.root,this.people.hero.root,this.weather.drops])
    if(outdoors){
      const burn=g.effects.fires.length>0||g.effects.bursts.length>0
      if(burn)this.effects.update(g,this.quality,this.weather.night)
      const skip=[this.weather.water,this.weather.drops,this.contacts.mesh,this.effects.marks.mesh,this.effects.spray.mesh]
      if(this.effects.blood)skip.push(this.effects.blood.mesh)
      this.mirror.render(this.renderer,this.scene,this.camera.view,this.ground,skip,this.lighting,this.quality.cheap?0:g.wet)
      this.weather.mirror.render(this.renderer,this.scene,this.camera.view,this.quality,skip)
      if(!burn)this.effects.update(g,this.quality,this.weather.night)
    }
    try{
      if(this.coarse.matches && this.renderer.shadowMap.enabled){
        this.mobileShadowFrame++
        if(this.mobileShadowFrame%4===0)this.renderer.shadowMap.needsUpdate=true
      }
      if(cabin&&g.ride){
        this.dash??=new DriverDash()
        this.dash.update(g.ride,cabin.frame,this.camera.view,g.mph,this.weather.night,g.rain)
        if(this.mediaSource){
          this.media??=new DashboardMedia()
          this.media.enter(g,cabin.body,this.mediaSource,this.weather.night)
        }
        const rain=this.weather.exposed&&(this.quality.level==='balanced'||this.quality.level==='cinematic')
        this.glass.weather(rain?g.rain:0,this.weather.night,g.time,g.ride.speed)
        this.glass.enter(cabin.body,this.rearView?.liveTexture)
        if(this.rearView?.active)this.rearView.mesh.visible=true
      }
      this.finish.render(this.scene,this.camera.view,this.weather)
    }finally{
      if(cabin){
        if(this.rearView)this.rearView.mesh.visible=false
        this.glass.restore()
        this.media?.restore()
        this.dash?.hide()
      }
    }
  }
}
