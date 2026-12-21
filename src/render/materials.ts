import * as T from 'three'
import { canvasTexture } from './mesh'
import { canopyTexture, hardwoodTexture } from './broadleaf'
import { awningTexture, displayTexture, shops } from './shop-art'
import { roomLighting, roomTexture } from './rooms'
import { windowMaterial } from './shop-windows'
import {FireLights} from './action/fire-light'
import { floor, Random } from '../core/math'
import { STORE_NAMES } from '../world/city'

const texturePaths = ['asphalt_02','asphalt_02_normal','aerial_asphalt_01','concrete_pavement_02','concrete_pavement_02_normal','concrete_floor_02','palm_tree_bark','leafy_grass','coast_sand_02','sand_03','sea_slope','white_plaster_rough_01','red_bricks_04','brown_planks_04'] as const
type TexName = typeof texturePaths[number]
export type Assets = Record<TexName,T.Texture> & {sky:T.Texture;ground:T.Texture;portrait:T.Texture;wardrobe:T.Texture}

export async function loadAssets(progress: (frac:number)=>void) {
  const loader=new T.TextureLoader()
  const assets={} as Assets
  let count=0
  const done=()=>progress(++count/(texturePaths.length+5))
  const base=import.meta.env.BASE_URL+'textures/'
  await Promise.all([
    ...texturePaths.map(async k=>{
      const t=await loader.loadAsync(base+k+(k==='sea_slope'?'.png':'.jpg'))
      if(!k.includes('normal')&&k!=='sea_slope')t.colorSpace=T.SRGBColorSpace
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=4
      t.name=k
      assets[k]=t
      done()
    }),
    ...(['portrait','wardrobe'] as const).map(async key=>{
      const t=await loader.loadAsync(base+key+'.webp')
      t.colorSpace=T.SRGBColorSpace
      t.anisotropy=4
      assets[key]=t
      done()
    }),
    loader.loadAsync(base+'ground-light.webp').then(t=>{
      assets.ground=t
      done()
    }),
    loader.loadAsync(base+'cirrus.webp').then(t=>{
      // Linear cloud coverage uses the same projection
      // and filtering as the source HDR. No colour conversion or mip chain.
      t.format=T.RedFormat
      t.wrapS=T.RepeatWrapping
      t.minFilter=T.LinearFilter
      t.generateMipmaps=false
      assets.sky=t
      done()
    }),
    Promise.all([document.fonts.load('700 42px "Barlow Condensed"'),document.fonts.load('400 48px Yellowtail'),document.fonts.load('700 18px "Archivo Variable"')]).then(done)
  ])
  return assets
}
const lambert=(map?:T.Texture)=>new T.MeshLambertMaterial({vertexColors:true,map:map??null})
const shiny=(power:number,color:number)=>new T.MeshPhongMaterial({vertexColors:true,shininess:power,specular:color})
const unlit=()=>new T.MeshBasicMaterial({vertexColors:true})
function makeSigns(){
  return canvasTexture(2048,1024,ctx=>{
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle='white'
    ctx.fillRect(0,0,16,16) // Solid lamp sample, outside all letter cells below.
    const titles=[...STORE_NAMES,...shops.map(shop=>shop.caption)]
    for(let i=0;i<titles.length;i++){
      const name=titles[i]
      const x=(i%4)*512+256,y=Math.floor(i/4)*128+64
      const script=name!==name.toUpperCase()
      ctx.fillStyle='#ffffff'
      ctx.font=script?'400 102px Yellowtail':i>=STORE_NAMES.length?'700 66px "Barlow Condensed"':'700 85px "Barlow Condensed"'
      ctx.fillText(name,x,y+(script?0:-1),478)
    }
  })
}

function bladeTexture() {
  return canvasTexture(2048,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<STORE_NAMES.length;i++){
      const word=['SOLANA','CLUB','HOUR','AZUL','GIFTS','MIRAGE','RIVIERA','FLOR','LUNA','DAWN','MOTEL','OSPREY','COVE','TIDAL','SANDS','ROMA','WEST','DUSK','HAVEN','ROSA','SURF','SUN','PACIFIC','CALYPSO'][i]
      const x=i%12*170+85,y=floor(i/12)*512
      const dy=440/word.length
      c.fillStyle='white'
      c.font='700 '+Math.min(Math.round(dy*.97),105)+'px "Barlow Condensed"'
      for(let j=0;j<word.length;j++)c.fillText(word[j],x,y+35+dy*(j+.5),124)
      c.fillRect(x-66,y+29,3,454)
      c.fillRect(x+63,y+29,3,454)
    }
  })
}


function makeShadow(){
  return canvasTexture(128,128,ctx=>{
    const grad=ctx.createRadialGradient(64,64,0,64,64,64)
    grad.addColorStop(0,'rgba(6,5,11,0.82)')
    grad.addColorStop(.48,'rgba(9,9,16,0.65)')
    grad.addColorStop(.8,'rgba(18,17,27,0.24)')
    grad.addColorStop(1,'rgba(23,19,35,0)')
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  })
}
function paintLeaf(){
  return canvasTexture(1024,512,ctx=>{
    const rng=new Random(95755)
    for(const dir of [-1,1]) {
      for(let i=0;i<83;i++){
        const t=i/83
        const x=t*959+8+rng.range(-3,3),y=256
        const dx=rng.range(62,150)*(1-t*.54)
        const amp=Math.pow(Math.sin(.23+t*2.86),.58)
        const dy=dir*rng.range(169,247)*amp*(1-.29*t)*(rng.chance(.11)?.63:1)
        const width=rng.range(4.5,9.2)*(1.1-t*.36)
        const l=rng.range(34,58)
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.quadraticCurveTo(x+dx*.58-width,y+dy*.7,x+dx,y+dy)
        ctx.quadraticCurveTo(x+dx*.72+width,y+dy*.57,x+width*2,y)
        ctx.closePath()
        const grad=ctx.createLinearGradient(x,256,x+dx,256+dy)
        grad.addColorStop(0,'hsl(95,42%,'+(l*.5)+'%)')
        grad.addColorStop(.39,'hsl(88,43%,'+(l*.82)+'%)')
        grad.addColorStop(1,'hsl(71,58%,'+l+'%)')
        ctx.fillStyle=grad
        ctx.fill()
        ctx.strokeStyle='rgba(226,238,149,.23)'
        ctx.lineWidth=.9
        ctx.beginPath()
        ctx.moveTo(x+width,256)
        ctx.quadraticCurveTo(x+dx*.71,y+dy*.63,x+dx,y+dy)
        ctx.stroke()
      }
    }
    ctx.fillStyle='#75843f'
    ctx.beginPath()
    ctx.moveTo(0,247);ctx.lineTo(1024,256);ctx.lineTo(0,265);ctx.fill()
  })
}
export class Materials {
  solid=lambert()
  detail=shiny(32,0x38393d)
  matte=unlit()
  metal=shiny(72,0xb4b2aa)
  chrome=shiny(106,0xfefcf8)
  paint=shiny(96,0xcbc4b6)
  glass=shiny(89,0x666669)
  shades=shiny(86,0x4c5057)
  windshield=shiny(89,0x585c64)
  rubber=shiny(18,0x282526)
  fireLights=new FireLights()
  interior=shiny(22,0x363335)
  cockpit=shiny(37,0x514d4a)
  buildingGlass=shiny(72,0x383e47)
  portrait:T.MeshLambertMaterial
  wardrobe:T.MeshLambertMaterial
  wall:T.MeshLambertMaterial
  bark:T.MeshLambertMaterial
  brick:T.MeshLambertMaterial
  planks:T.MeshLambertMaterial
  grass:T.MeshLambertMaterial
  sand:T.MeshLambertMaterial
  concrete:T.MeshLambertMaterial
  pavement:T.MeshPhongMaterial
  road:T.MeshPhongMaterial
  lines:T.MeshLambertMaterial
  fabric=lambert(awningTexture())
  signs=lambert(makeSigns())
  blades=lambert(bladeTexture())
  leaf=lambert(paintLeaf())
  canopy=lambert(canopyTexture())
  hardwood=lambert(hardwoodTexture())
  leafDepth:T.MeshDepthMaterial
  canopyDepth:T.MeshDepthMaterial
  contact=new T.MeshBasicMaterial({map:makeShadow(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  wet={value:0}
  night={value:0}
  time={value:0}
  env={value:null as T.CubeTexture|null}
  private roomSheet=roomTexture()
  private interiors=displayTexture('wall')
  private displays=displayTexture('display')
  shopGlass=windowMaterial(this.interiors,this.displays,this.env,this.night,this.wet)
  private originals=new Map<T.Texture,CanvasImageSource>()
  /** CPU rasterizers pay a high cost on the first upload of each large sRGB map.
   * Keep the full image for switching presets in place. */
  configureTextures(cheap:boolean,filter:number) {
    const textures:T.Texture[]=[...Object.values(this.assets),this.blades.map!,this.signs.map!,this.leaf.map!,this.canopy.map!,this.hardwood.map!,this.interiors,this.displays,this.fabric.map!,this.roomSheet]
    for(const t of textures){
      if(t===this.assets.sky)continue
      const original=this.originals.get(t)
      if(!cheap&&original){
        t.image=original
        this.originals.delete(t)
        t.needsUpdate=true
      }
      const img=t.image
      const size=t===this.assets.ground?1344:t===this.assets.aerial_asphalt_01||t===this.signs.map||t===this.blades.map?1024:512
      if(cheap&&!original&&(img instanceof HTMLImageElement||img instanceof HTMLCanvasElement)&&img.width>size){
        this.originals.set(t,img)
        const temp=document.createElement('canvas')
        temp.width=size
        temp.height=Math.round(img.height*size/img.width)
        const ctx=temp.getContext('2d')!
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(img,0,0,temp.width,temp.height)
        t.image=temp
        t.needsUpdate=true
      }
      if(t.anisotropy!==filter){
        t.anisotropy=filter
        t.needsUpdate=true
      }
    }
  }
  constructor(public assets: Assets) {
    this.portrait=lambert(assets.portrait)
    this.wardrobe=lambert(assets.wardrobe)
    this.wall=lambert(assets.white_plaster_rough_01)
    this.wall.color.setRGB(4.8,5.4,8.3)
    this.brick=lambert(assets.red_bricks_04)
    this.brick.color.setRGB(3.5,5,12)
    this.planks=lambert(assets.brown_planks_04)
    this.planks.color.setRGB(2,2,2)
    this.bark=lambert(assets.palm_tree_bark)
    this.grass=lambert(assets.leafy_grass)
    this.grass.color.setRGB(.48,.97,.46)
    this.sand=lambert(assets.sand_03)
    this.sand.color.setRGB(3.52,3.49,3.58)
    this.concrete=lambert(assets.concrete_floor_02)
    this.concrete.color.setRGB(1.68,1.82,2.25)
    this.pavement=new T.MeshPhongMaterial({vertexColors:true,map:assets.concrete_pavement_02,normalMap:assets.concrete_pavement_02_normal,normalScale:new T.Vector2(.42,.42),specular:0x303030,shininess:16})
    this.pavement.color.setRGB(1.52,1.6,1.8)
    this.road=new T.MeshPhongMaterial({vertexColors:true,map:assets.asphalt_02,normalMap:assets.asphalt_02_normal,normalScale:new T.Vector2(.36,.36),specular:0x303030,shininess:13})
    this.lines=lambert(assets.asphalt_02)
    this.lines.color.setRGB(6.2,6.2,6.2)
    this.lines.polygonOffset=true
    this.lines.polygonOffsetFactor=-1
    this.lines.polygonOffsetUnits=-2
    this.interiors.wrapS=this.displays.wrapS=T.RepeatWrapping
    this.fabric.alphaTest=.42
    this.fabric.side=T.DoubleSide
    this.signs.alphaTest=.4
    this.blades.alphaTest=.35
    this.hardwood.map!.wrapS=this.hardwood.map!.wrapT=T.RepeatWrapping
    this.leaf.color.setRGB(.68,.73,.83)
    this.canopy.color.setRGB(.88,.92,.96)
    this.leafDepth=this.wind(this.leaf)
    this.canopyDepth=this.wind(this.canopy)
    this.windshield.transparent=true
    this.windshield.opacity=.38
    this.windshield.depthWrite=false
    this.windshield.side=T.DoubleSide
    this.reflection(this.chrome,.58,.88)
    this.reflection(this.paint,.11,.55)
    this.reflection(this.glass,.35,.69)
    this.reflection(this.shades,.156,.389)
    this.reflection(this.windshield,.4,.73)
    this.reflection(this.metal,.12,.3)
    this.reflection(this.buildingGlass,.15,.4)
    this.cabinFinish()
    this.rooms()
    for(const receiver of [this.solid,this.detail,this.paint,this.chrome,this.glass,this.metal,
      this.wall,this.brick,this.bark,this.hardwood,this.fabric,this.rubber,this.buildingGlass]){
      this.fireLights.receive(receiver)
    }
  }
  // Only the articulated driver's cabin uses this material. Grain lives
  // in local metres so it turns with the rim and fades before it aliases.
  private cabinFinish(){
    const m=this.cockpit
    m.customProgramCacheKey=()=> 'cabin hide and satin metal'
    m.onBeforeCompile=s=>{
      s.uniforms.streetProbe=this.env
      s.uniforms.afterDark=this.night
      const varying='varying vec3 vHide;\n'
      s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vHide=position;
      `)
      s.fragmentShader=varying+'uniform samplerCube streetProbe; uniform float afterDark;\n'
        +s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          float edge=pow(1.-clamp(abs(dot(normal,eye)),0.,1.),3.);
          float metal=smoothstep(.15,.52,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
          float visibility=1.-smoothstep(.002,.006,length(fwidth(vHide)));
          vec3 cell=fract(floor(vHide*299.)*vec3(.1031,.103,.0973));
          cell+=dot(cell,cell.yxz+33.33);
          float tooth=fract((cell.x+cell.y)*cell.z)-.5;
          outgoingLight*=1.+.23*tooth*visibility*(1.-metal);
          vec3 reflected=textureCube(streetProbe,inverseTransformDirection(reflect(-eye,normal),viewMatrix),2.).rgb;
          outgoingLight=mix(outgoingLight,reflected,.39*metal+.043*edge);
          outgoingLight+=vec3(.72,.85,1.)*(.004+.048*edge)*(1.-.67*afterDark);
          #include <opaque_fragment>
        `)
    }
  }

  private reflection(m:T.MeshPhongMaterial,base:number,peak:number) {
    m.customProgramCacheKey=()=> 'coating'
    m.onBeforeCompile=s=>{
      s.uniforms.cityCube=this.env
      s.uniforms.cityCoat={value:new T.Vector2(base,peak)}
      s.fragmentShader='uniform samplerCube cityCube; uniform vec2 cityCoat;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 viewDir = normalize(vViewPosition);
        vec3 reflDir = inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
        float coat = mix(cityCoat.x,cityCoat.y,pow(max(0.,1.0-abs(dot(viewDir,normal))),4.0));
        vec3 reflected = textureCube(cityCube,reflDir).rgb;
        outgoingLight = mix(outgoingLight,reflected,coat);
        #include <opaque_fragment>
      `)
    }
  }

  private rooms() {
    const glass=this.buildingGlass
    const spec=glass.onBeforeCompile
    glass.customProgramCacheKey=()=> 'building reflections + rooms'
    glass.onBeforeCompile=(s,renderer)=>{
      spec.call(glass,s,renderer)
      s.uniforms.nightRoom=this.night
      s.uniforms.roomSheet={value:this.roomSheet}
      const varyings='varying vec3 vPane; varying vec2 vBay;\n'
      s.vertexShader=varyings+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vPane=(modelMatrix*vec4(transformed,1.)).xyz;
        vBay=uv;
      `)
      s.fragmentShader=varyings+'uniform float nightRoom; uniform sampler2D roomSheet;\n'
        +s.fragmentShader.replace('#include <opaque_fragment>',roomLighting+'\n#include <opaque_fragment>')
    }
  }

  private wind(m:T.MeshLambertMaterial) {
    m.alphaTest=m===this.canopy ? .36 : .42
    m.side=T.DoubleSide
    // UV.x is zero at the stem on both models. Evaluate the same gust in
    // the depth pass so the sun shadow doesn't stay put under moving leaves.
    const bend=(s:T.WebGLProgramParametersWithUniforms)=>{
      s.uniforms.uTime=this.time
      s.uniforms.uRain=this.wet
      s.vertexShader='uniform float uTime; uniform float uRain;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 world = (instanceMatrix * vec4(position, 1.)).xyz;
        float gust = sin(dot(world.xz, vec2(.21,.13)) - uTime*1.64);
        float flutter = sin(dot(world, vec3(.71,1.75,.53)) - uTime*3.75);
        float wind = (.044 + .14*uRain)*uv.x;
        vec3 sway = vec3(gust+.24*flutter, .36*gust+.41*flutter, .37*gust);
        transformed += wind * (sway * mat3(instanceMatrix));
      `)
    }
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map,alphaTest:m.alphaTest})
    depth.onBeforeCompile=bend
    m.onBeforeCompile=s=>{
      bend(s)
      // Use the outward crown normals on both sides. Restore colour lost
      // where transparent pixels are averaged into the smaller mip levels.
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal *= faceDirection;
        diffuseColor.rgb /= max(.5, diffuseColor.a);
      `)
    }
    return depth
  }
  update(time:number,wet:number,night:number) {
    this.time.value=time
    this.wet.value=wet
    this.night.value=night
    this.road.shininess=13+wet*49
    this.road.specular.setScalar(.032+wet*.4)
    this.road.normalScale.setScalar(.23-wet*.17)
    this.pavement.specular.setScalar(.028+wet*.17)
    this.signs.emissive.setScalar(.19+night*.91)
    this.blades.emissive.setRGB(1,.82,.54).multiplyScalar(.28+night*2.2)
    this.leaf.emissive.setRGB(.012,.019,.002).multiplyScalar(1-night*.85)
  }
}
