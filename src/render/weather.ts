import * as T from 'three'
import { cos, max, min, mix, PI, sin, smooth } from '../core/math'
import {seaVertex,seaFragment,OceanMeshes,WaterMirror} from './ocean'
import { WEST_SHORE, EAST_SHORE, NORTH_SHORE, SOUTH_SHORE, CHANNEL_W, CHANNEL_E } from '../world/roads'
import { SEA } from '../world/city'
import {wakeCapacity} from '../sim/wake'
import type { Game } from '../sim/game'
import type { Materials } from './materials'
import {Rain} from './rain'
import {cloudField,onshore,skyVertex,skyFragment} from './atmosphere'

export class Weather {
  sun = new T.DirectionalLight(0xffdead,3.45)
  hemi = new T.HemisphereLight(0xdbecff,0xffe4cb,1.35)
  fill = new T.DirectionalLight(0xffdbb6,.29)
  fog = new T.FogExp2(0xc0d7e7,.0044)
  direction = new T.Vector3(-1,.7,-.27).normalize()
  haze = new T.Color()
  night = 0
  dusk = 0
  mirror=new WaterMirror()
  private cheap=false
  private mobile=matchMedia('(pointer:coarse)').matches
  readonly ocean=new OceanMeshes()
  private dome=new T.SphereGeometry(1,48,24)
  private smallDome=new T.SphereGeometry(1,28,14)
  water: T.Mesh
  sky: T.Mesh<T.SphereGeometry,T.ShaderMaterial>
  private rain=new Rain()
  get exposed(){return this.rain.exposed}
  readonly drops=this.rain.mesh
  readonly uniforms
  private scratch = new T.Color()
  private lightSide = new T.Vector3()
  private lightUp = new T.Vector3()
  constructor(readonly scene:T.Scene,readonly materials:Materials) {
    this.uniforms={
      uClouds:{value:cloudField()},uWind:{value:onshore},
      uSky:{value:materials.assets.sky},uTime:materials.time,uDay:{value:1},uDusk:{value:0},uStorm:{value:0},
      uSun:{value:this.direction},uHaze:{value:this.haze},waveMap:{value:materials.assets.sea_slope},
      uDownwash:{value:new T.Vector4(0,0,0,0)},
      uWake:{value:Array.from({length:wakeCapacity},()=>new T.Vector4())},uWakeCount:{value:0},
      waterReflection:this.mirror.map,waterVP:this.mirror.vp,waterBlend:this.mirror.blend,
    }
    this.sky=new T.Mesh(this.dome,new T.ShaderMaterial({
      uniforms:this.uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,depthWrite:false,
    }))
    this.sky.frustumCulled=false
    // Draw far surfaces after the opaque city to preserve early depth rejection.
    this.sky.renderOrder=1000
    this.water=new T.Mesh(this.ocean.standard,new T.ShaderMaterial({
      uniforms:this.uniforms,vertexShader:seaVertex,fragmentShader:seaFragment,side:T.DoubleSide,
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor
    }))
    this.water.renderOrder=999
    this.water.position.set(0,SEA,0)
    scene.fog=this.fog
    scene.add(this.sky,this.water,this.sun,this.sun.target,this.hemi,this.fill)
    this.sun.castShadow=true
    const shadow=this.sun.shadow
    Object.assign(shadow.camera,{left:-53,right:53,top:53,bottom:-53,near:5,far:300})
    shadow.camera.updateProjectionMatrix()
    shadow.mapSize.set(2048,2048)
    shadow.normalBias=.024
    shadow.bias=-.000088
    shadow.radius=1.76
    this.fill.position.set(3,1.8,-4)
    scene.add(this.drops)
  }
  economy(enabled:boolean) {
    if(this.cheap===enabled)return
    this.cheap=enabled
    this.sky.material.defines=enabled?{SKY_ECONOMY:1}:{}
    this.sky.material.needsUpdate=true
    this.sky.geometry=enabled?this.smallDome:this.dome
  }
  update(g: Game,camera:T.Camera) {
    const {x,z}=camera.position
    const distance=min(x-WEST_SHORE,EAST_SHORE-x,z-NORTH_SHORE,SOUTH_SHORE-z,max(CHANNEL_W-x,x-CHANNEL_E))
    this.water.geometry=this.ocean.choose(x,z,distance,this.cheap||this.mobile)
    const a=(g.clock-6)*PI/12
    const alt=sin(a)
    const day=smooth(-.18,.18,alt)
    const dusk=smooth(-.24,.035,alt)*(1-smooth(.1,.48,alt))
    const storm=g.rain
    // Let the visible disc, sea reflection and rays cross the horizon.
    // Only the shadow camera needs a minimum angle above the street.
    this.direction.set(cos(a),alt*1.16,-.29).normalize()
    const light=this.sun.position.set(cos(a),max(.042,alt)*1.16,-.29).normalize()
    this.uniforms.uDay.value=day
    this.uniforms.uDusk.value=dusk
    this.uniforms.uStorm.value=storm
    const contacts=g.wake.pulses
    this.uniforms.uWakeCount.value=contacts.length
    for(let i=0;i<contacts.length;i++){
      const p=contacts[i]
      this.uniforms.uWake.value[i].set(p.x,p.z,g.time-p.at,p.power)
    }
    const f=g.flight
    const lift=f.wash*(1-smooth(5,17,f.y-SEA))
    this.uniforms.uDownwash.value.set(f.x-.16*f.vx,f.z-.16*f.vz,lift,4.56+f.y*.11)
    this.night=1-smooth(-.11,.18,alt)
    this.dusk=dusk
    this.materials.update(g.time,g.wet,this.night)
    this.haze.setHex(0x142336).lerp(this.scratch.setHex(0xc9ddec),day).lerp(this.scratch.setHex(0xffbc9e),dusk*.95)
    this.haze.lerp(this.scratch.setRGB(.014+day*.204,.025+day*.254,.046+day*.226),storm)
    this.fog.color.copy(this.haze)
    const flying=g.flight.active?smooth(8,102,g.flight.y):0
    this.fog.density=mix(.00395,.00276,flying)+storm*mix(.00632,.0038,flying)+this.night*.0018
    this.sun.color.setHex(0xffe4bd).lerp(this.scratch.setHex(0xff945e),dusk)
    this.sun.intensity=day*(1-storm*.92)*mix(1.6,4.5,smooth(.02,.6,alt))
    this.hemi.color.setHex(0x91a6d8).lerp(this.scratch.setHex(0xcde7ff),day)
    this.hemi.groundColor.setHex(0x665866).lerp(this.scratch.setHex(0xe3bb9b),day)
    this.hemi.intensity=mix(1.03,1.46,day)*mix(1,1.13,storm)
    this.fill.intensity=mix(.12,.26,day)
    const focus=this.sun.target.position
    // Align the light's image plane to its texel grid. World-axis snapping
    // caused a visible jump in every palm shadow every two metres.
    focus.set(g.p.x,g.flight.active?max(1,g.flight.y-18):1,g.p.z)
    const shadow=this.sun.shadow
    if(this.sun.castShadow){
      const step=(shadow.camera.right-shadow.camera.left)/shadow.mapSize.x
      const side=this.lightSide.set(light.z,0,-light.x).normalize()
      const up=this.lightUp.crossVectors(light,side)
      const u=side.dot(focus),v=up.dot(focus)
      focus.addScaledVector(side,Math.round(u/step)*step-u)
      focus.addScaledVector(up,Math.round(v/step)*step-v)
    }
    light.multiplyScalar(157).add(focus)
    this.rain.update(g,camera,this.night,this.cheap||this.mobile)
  }
}
