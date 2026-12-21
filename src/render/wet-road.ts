import * as T from 'three'
import {Random,abs,clamp,floor,min,mix,smooth} from '../core/math'
import {AVES,STS,HALF,LANE} from '../world/roads'

// One metre per texel, centred on integer world coordinates. R8 records
// half the water level needed to cover that point.
// A value above .5 means that even a full downpour leaves the aggregate proud.
const size=1344,x0=144,z0=634
function offsets(lines:number[],start:number){
  const out=new Uint8Array(size)
  for(let i=0;i<size;i++){
    let d=HALF+2
    for(const line of lines)d=min(d,abs(i-start-line))
    out[i]=d
  }
  return out
}

export function drainageField(){
  const dx=offsets(AVES,x0),dz=offsets(STS,z0)
  const rng=new Random(178941)
  const data=new Uint8Array(size*size)
  const step=4,n=size/step+1
  const broad=Float32Array.from({length:n*n},()=>rng.range(-.39,.39))
  const profile=Float32Array.from({length:HALF+3},(_,d)=>{
    const crown=1-smooth(0,2,d)
    const rut=1-smooth(.2,.9,abs(abs(d-LANE)-.8))
    const gutter=smooth(HALF-2.6,HALF-.25,d)*(1-smooth(HALF,HALF+2,d))
    return 1.145+.236*crown-.098*rut-.558*gutter
  })
  for(let j=0;j<size;j++){
    const z=j/step,b=z-floor(z),row=floor(z)*n
    for(let i=0;i<size;i++){
      const x=i/step,a=x-floor(x),k=row+floor(x)
      const hollow=mix(mix(broad[k],broad[k+1],a),mix(broad[k+n],broad[k+n+1],a),b)
      // The crown continues across junctions. The lower shoulders run
      // parallel to each kerb and continue over all three bridge decks.
      const level=profile[min(dx[i],dz[j])]+hollow+rng.range(-.48,.48)
      data[i+size*j]=Math.round(255*clamp(level*.5,.0625,1))
    }
  }
  const t=new T.DataTexture(data,size,size,T.RedFormat)
  t.name='Road drainage'
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

export const wetUniforms=`
uniform sampler2D drainage;
uniform sampler2D mirrorMap;
uniform samplerCube streetSky;
uniform float mirrorMix;
uniform float roadRain;
varying vec4 vReflect;

// A separate splash origin for every impact. The largest wave dies
// within its own cell. Slopes cancel on either side of each moving crest.
vec2 rainSlope(vec2 p,float footprint){
  vec2 cell=p*1.81;
  vec2 id=floor(cell);
  vec3 seed=fract(id.xyx*vec3(.1031,.103,.0973));
  seed+=dot(seed,seed.yzx+33.33);
  vec2 pair=fract((seed.xx+seed.yz)*seed.zy);
  float t=localClock*(1.57+pair.y*.89)+pair.x;
  float age=fract(t);
  vec2 centre=.5+.39*(fract(vec2(.75488,.56984)*floor(t)+pair)-.5);
  vec2 delta=fract(cell)-centre;
  float r=length(delta);
  float wave=r-.286*age;
  float band=.016+min(.04,footprint*1.24);
  float rise=1.-smoothstep(0.,band,abs(wave));
  float fall=1.-smoothstep(0.,band,abs(wave+.032));
  float echo=1.-smoothstep(0.,band,abs(wave+.067));
  float strength=smoothstep(.0,.14,age)*(1.-smoothstep(.31,1.,age));
  return delta/max(.013,r)*(rise-.88*fall+.36*echo)*strength;
}`

// Reuse the original asphalt texture to erode the outline of the pool.
// Only the disturbance has a clock. The edge remains at the same world
// position after a shower, even when the camera changes.
type Surface='road'|'sidewalk'|'markings'
export function waterLevel(surface:Surface){
  const asphalt=surface!=='sidewalk',paint=surface==='markings'
  return `
    float pool=0.,film=0.;
    vec2 wave=vec2(0.);
    ${paint?`
      // Even raised thermoplastic receives some reflection under standing
      // water. Keep the gutter fully submerged and the workshop dry.
      float submerge=1.-.47*smoothstep(.16,.56,vColor.r);
    `:''}
    if(roadWet>.001${paint?' && vGround.y<.02 && submerge>0.':''}){
      vec2 xy=vGround.xz;
      float footprint=length(fwidth(xy));
      float grain=clamp((texture2D(macroRoad,xy*.086,1.6).r-.133)*5.8,-.32,.32);
      vec2 shift=vec2(grain,-grain*.57);
      if(cheapShadows<.5){
        shift.y=clamp((texture2D(macroRoad,xy.yx*.123,1.7).r-.133)*6.2,-.36,.36);
      }
      float level=2.*texture2D(drainage,(xy+shift+vec2(${x0+.5},${z0+.5}))/${size}.).r;
      float depth=roadWet-level-.41*grain${asphalt?'':'-.19'};
      float edge=.052+min(.26,fwidth(depth)*.52);
      pool=smoothstep(-edge,edge,depth)*smoothstep(.12,.39,roadWet);
      film=smoothstep(.0,1.,roadWet*(1.51-.45*level-.29*grain));
      ${paint?'pool*=submerge;film*=submerge;':''}
      ${asphalt?`
      diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.525,.56),film);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.47,.54),pool);
      if(roadRain>.001 && cheapShadows<.5 && footprint<.093){
        wave=rainSlope(xy,footprint)*roadRain*pool*(1.-smoothstep(.014,.093,footprint));
      }`:`
      diffuseColor.rgb*=1.-.19*film-.21*pool;`}
    }
  `
}

export const wetNormal=`
  if(roadWet>.001){
    vec3 waveView=mat3(viewMatrix)*vec3(wave.x,0.,wave.y);
    normal=normalize(mix(normal,nonPerturbedNormal,.918*pool)+.036*waveView);
  }`

export const wetSpecular=`
  if(roadWet>.001){
    material.specularStrength*=mix(1.,.28+.39*pool,roadWet);
    material.specularShininess*=1.+pool*1.55;
  }`

export function reflectWater(surface:Surface){
  return `
    if(roadWet>.001 && (mirrorMix>.001 || cheapShadows>.5)${surface==='markings'?' && submerge>0. && vGround.y<.02':''}){
      vec3 eye=normalize(cameraPosition-vGround);
      float grazing=1.-clamp(eye.y,0.,1.);
      float fresnel=grazing*grazing;
      float strength=mix((.046+.169*fresnel)*film,.21+.57*fresnel,pool);
      vec3 reflected;
      if(cheapShadows>.5){
        // The existing street probe approximates the skyline on Economy.
        reflected=textureCube(streetSky,vec3(-eye.x,eye.y,-eye.z)).rgb;
        strength*=.645;
      }else{
        vec2 uv=vReflect.xy/max(vReflect.w,.01)*.5+.5;
        float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        strength*=mirrorMix*smoothstep(0.,.038,edge);
        vec2 rough=(normal-nonPerturbedNormal).xy;
        vec2 grain=vec2(texture2D(macroRoad,vGround.xz*.37).r,texture2D(macroRoad,vGround.zx*.41).r)-.133;
        vec2 distortion=rough*vec2(.22,.41)+grain*vec2(.094,.25)*(1.-.93*pool);
        vec2 centre=clamp(uv+distortion,.002,.998);
        vec2 blur=vec2(.0014,.0135)*(1.-.94*pool);
        reflected=texture2D(mirrorMap,centre).rgb*.48
          +texture2D(mirrorMap,centre+blur).rgb*.26
          +texture2D(mirrorMap,centre-blur).rgb*.26;
        // Bright and dark arcs face opposite directions on each ring.
        float crest=.72*dot(wave,wave)+.41*dot(wave,vec2(-.6,.8));
        reflected+=crest*mix(vec3(.16,.19,.23),vec3(.018,.024,.038),nightLight);
      }
      outgoingLight=mix(outgoingLight,reflected,strength*mix(ao,1.,.56)*${surface==='sidewalk'?'.36':'1.'});
    }
  `
}
