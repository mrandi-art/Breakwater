import * as T from 'three'
import { flash } from './glows'
import {drainageField,waterLevel,wetNormal,wetSpecular,wetUniforms,reflectWater} from './wet-road'
import {tarSeams,wearField,roadWear,wornInk} from './road-wear'
import {Outages,outageShader} from './action/street-debris'
import {Scorches,scorchUniforms,scorchedSurface} from './action/scorch'
import {streetLighting,streetShader} from './night-streets'
import {RoadLights,carLightUniforms} from './vehicle-lights'
import {distSq,smooth} from '../core/math'
import type { Game } from '../sim/game'
import type { Materials } from './materials'

/** World-space lighting layers. R carries occlusion and road wear, G the portable
 * directional shadow fallback and B the inverse strength of the street light pools. */
export class GroundLighting {
  readonly outages=new Outages()
  readonly scorches=new Scorches()
  cheap={value:0}
  street={value:null as T.DataTexture|null}
  traffic=new RoadLights()
  bars={value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]}
  barCount={value:0}
  rain={value:0}
  mirror={value:null as T.Texture|null}
  mirrorVP={value:new T.Matrix4()}
  reflectionStrength={value:0}
  constructor(private m:Materials) {
    const drainage={value:drainageField()}
    const tarMask={value:tarSeams()}
    const ground=[m.road,m.pavement,m.concrete,m.grass,m.sand,m.lines]
    for(const mat of ground) {
      const asphalt=mat===m.road,beach=mat===m.sand
      const surface=asphalt?'road':mat===m.pavement?'sidewalk':mat===m.lines?'markings':null
      mat.customProgramCacheKey=()=>(beach?'sand':mat===m.grass?'lawn':surface??'ground')+' lighting'
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{
          lightField:{value:m.assets.ground},macroRoad:{value:beach?m.assets.coast_sand_02:m.assets.aerial_asphalt_01},
          cheapShadows:this.cheap,nightLight:m.night,roadWet:m.wet,
          emergency:this.bars,emergencyCount:this.barCount,
          outages:this.outages.lamps,outageCount:this.outages.count,
          scorchAt:this.scorches.spots,scorchCount:this.scorches.count,charDensity:this.scorches.density,
          streetField:this.street,carLightCount:this.traffic.count,
          carColours:this.traffic.colour,carPoses:this.traffic.pose,carBeams:this.traffic.beam,carTails:this.traffic.tail,
          roadRain:this.rain,drainage,tarMask,streetSky:m.env,
          mirrorMap:this.mirror,mirrorVP:this.mirrorVP,mirrorMix:this.reflectionStrength,localClock:m.time,
        })
        shader.vertexShader=`
          varying vec3 vGround;
          ${asphalt?'attribute vec3 strip; varying vec3 vStrip;':''}
          ${surface?'uniform mat4 mirrorVP; varying vec4 vReflect;':''}
        `+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vGround=(modelMatrix*vec4(transformed,1.)).xyz;
          ${asphalt?'vStrip=strip;':''}
          ${surface?'vReflect=mirrorVP*vec4(vGround.x,-vGround.y,vGround.z,1.);':''}
        `)
        shader.fragmentShader=`
          varying vec3 vGround;
          uniform sampler2D lightField;
          uniform float nightLight;
          uniform float roadWet;
          uniform float cheapShadows;
          uniform sampler2D streetField;
          uniform vec4 emergency[3];
          uniform int emergencyCount;
          uniform vec3 outages[12];
          uniform int outageCount;
          uniform sampler2D macroRoad;
          uniform float localClock;
          ${scorchUniforms}
          ${asphalt?'varying vec3 vStrip;':''}
          ${asphalt||surface==='markings'?wearField:''}
          ${surface?wetUniforms:''}
          ${carLightUniforms}
        `+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          ${mat===m.grass?`
            // Uneven irrigation breaks up repetition across the long park
            // strip. Follow the lawn coordinates, including in reflections.
            vec3 cover=texture2D(map,vGround.xz*.041).rgb;
            float lush=smoothstep(.11,.42,cover.g);
            diffuseColor.rgb*=mix(vec3(.98,.81,.66),vec3(.61,.88,.94),lush);
            diffuseColor.rgb*=1.-.26*roadWet;
          `:''}
          ${beach?`
            vec2 point=vGround.xz;
            vec3 macroSand=texture2D(macroRoad,point*.057).rgb;
            vec3 grain=texture2D(map,mat2(.6,-.8,.8,.6)*point*.612).rgb;
            float tide=-75.2+1.02*sin(localClock*1.052+point.y*.081)+.68*sin(point.y*.46)+macroSand.r*3.;
            float wetBand=1.-smoothstep(tide-2.25,tide+2.06,point.x);
            diffuseColor.rgb*=mix(vec3(.814),1.749*macroSand+grain,.32);
            diffuseColor.rgb=mix(diffuseColor.rgb,macroSand*1.571,.111);
            diffuseColor.rgb*=mix(vec3(1.13,1.031,.916),vec3(.419,.456,.477),max(wetBand,roadWet*.79));
            diffuseColor.rgb+=wetBand*vec3(.022,.034,.039);
          `:''}
          ${asphalt?roadWear:surface==='markings'?wornInk:''}
          ${scorchedSurface}
          ${surface?waterLevel(surface):''}
        `).replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          ${surface?wetNormal:''}
        `).replace('#include <lights_phong_fragment>',`
          #include <lights_phong_fragment>
          ${surface?wetSpecular:''}
        `).replace('#include <opaque_fragment>',`
          vec2 uvGround = (vGround.xz+vec2(144.,634.))/1344.;
          vec3 lighting = texture2D(lightField,vec2(uvGround.x,1.-uvGround.y)).rgb;
          float ao=clamp(lighting.r,.25,1.);
          float dayShadow=1.-(1.-lighting.g)*cheapShadows*(1.-nightLight)*(1.-roadWet*.7);
          outgoingLight *= mix(vec3(dayShadow),vec3(dayShadow*.84,dayShadow*.92,dayShadow*1.14),1.-dayShadow);
          ${outageShader}
          ${streetShader}
          if(carLightCount>0){
            float glint=${asphalt?'clamp(.94+(macroTex.r-.14)*6.+(fine.r-.09)*4.,.28,1.44)':'1.'};
            outgoingLight+=projectCars(diffuseColor.rgb,${surface?'film,pool':'0.,0.'},glint);
          }
          for(int i=0;i<3;i++){
            if(i>=emergencyCount)break;
            vec2 e=vGround.xz-emergency[i].xy;
            float d2=dot(e,e);
            float falloff=max(0.,1.-d2*.019);
            vec3 color=mix(vec3(.93,.028,.007),vec3(.006,.121,1.),emergency[i].z);
            outgoingLight+=color*(.23+nightLight*.44+roadWet*.066)*falloff*falloff/(1.+.16*d2);
          }
          outgoingLight*=ao;
          ${surface?reflectWater(surface):''}
          #include <opaque_fragment>
        `)
      }
      m.fireLights?.receive(mat)
    }
  }
  update(g:Game,cheap:boolean) {
    this.m.fireLights?.update(g)
    this.scorches.update(g,cheap)
    this.rain.value=g.rain
    this.cheap.value=cheap?1:0
    const changed=this.outages.update(g,this.m.night.value)
    if(!this.street.value||changed)this.street.value=streetLighting(g.city,this.outages.dark,this.street.value)
    this.traffic.update(g,this.m.night.value,cheap)
    let count=0
    for(const unit of g.law.units){
      const car=unit.car
      if(car.wreckedAt!==undefined||distSq(car,g.p)>72*72)continue
      this.bars.value[count++].set(car.x,car.z,flash(g.time,car.id),0)
      if(count===3)break
    }
    this.barCount.value=count
  }
}

/** Planar reflection of the city about the asphalt. The reflected view never reads
 * the framebuffer being drawn. Ground materials are excluded for the reflection pass. */
export class RoadMirror {
  target=new T.WebGLRenderTarget(512,288,{type:T.HalfFloatType,minFilter:T.LinearFilter,depthBuffer:true})
  private lastMobileRender=0
  camera=new T.PerspectiveCamera()
  private point=new T.Vector3()
  private dimensions=new T.Vector2()
  render(renderer:T.WebGLRenderer,scene:T.Scene,view:T.PerspectiveCamera,ground:T.Group,skip:T.Object3D[],light:GroundLighting,wet:number) {
    const mobile=matchMedia('(pointer:coarse)').matches
    const now=performance.now()
    // Keep the last road reflection between updates on mobile; rendering a
    // second mirrored city view every frame is costly on entry-level GPUs.
    if(mobile&&this.lastMobileRender&&now-this.lastMobileRender<900)return
    if(mobile)this.lastMobileRender=now
    light.reflectionStrength.value=0
    if(wet<.04 || view.position.y<.06)return
    // Match the viewport in portrait and landscape. On a 1080p display
    // the longest edge is 864 px. Never oversample a small main view.
    const {x,y}=renderer.getDrawingBufferSize(this.dimensions)
    const longest=Math.max(x,y,1)
    const scale=Math.min(1,Math.max(.45,512/longest),864/longest)
    this.target.setSize(Math.max(1,Math.round(x*scale)),Math.max(1,Math.round(y*scale)))
    const camera=this.camera
    camera.position.copy(view.position)
    camera.position.y*=-1
    camera.up.set(0,1,0).applyQuaternion(view.quaternion)
    camera.up.y*=-1
    view.getWorldDirection(this.point)
    this.point.y*=-1
    this.point.add(camera.position)
    camera.lookAt(this.point)
    camera.fov=view.fov
    camera.aspect=view.aspect
    // Overscan leaves room for displaced samples at the edges of the frame.
    camera.zoom=.912*view.zoom
    camera.near=.16
    camera.far=248
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    light.mirrorVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const prev=renderer.getRenderTarget()
    const shadows=renderer.shadowMap.autoUpdate
    const visible=skip.map(item=>item.visible)
    for(const item of skip)item.visible=false
    const wasVisible=ground.visible
    ground.visible=false
    renderer.shadowMap.autoUpdate=false
    light.mirror.value=null
    try{
      renderer.setRenderTarget(this.target)
      renderer.render(scene,camera)
      light.reflectionStrength.value=smooth(.04,.14,wet)
    }finally{
      renderer.setRenderTarget(prev)
      renderer.shadowMap.autoUpdate=shadows
      ground.visible=wasVisible
      for(let i=0;i<skip.length;i++)skip[i].visible=visible[i]
      light.mirror.value=this.target.texture
    }
  }
}
