import * as T from 'three'
import { clamp, floor, mix, Random } from '../core/math'

// East from Pearl Beach, slightly south along Mirage Drive. Share the bearing
// between the fast upper deck, the lower shelf and the rain at street level.
export const onshore=new T.Vector2(1,.29).normalize()

/** Periodic weather field. The last cell interpolates back into the first
 * one at every octave. The channels carry banks, eddies, grit and billows.
 * Generated only at scene creation, no texture uploads as the wind changes. */
export function cloudField(){
  const size=512,pixels=size*size
  const data=new Uint8Array(4*pixels),sum=new Float32Array(4*pixels)
  const rng=new Random(16773)
  let weight=1
  const weights=[0,0,0,0]
  for(let n=5;n<=320;n*=2){
    const grid=Float32Array.from({length:n*n},()=>rng.next())
    for(let z=0;z<size;z++){
      const v=z*n/size,j=floor(v),b=v-j
      const a0=j*n,a1=(j+1)%n*n,t=b*b*(3-2*b)
      for(let x=0;x<size;x++){
        const u=x*n/size,i=floor(u),k=(i+1)%n,d=u-i
        const s=d*d*(3-2*d)
        const f=mix(mix(grid[a0+i],grid[a0+k],s),mix(grid[a1+i],grid[a1+k],s),t)
        const p=4*(z*size+x)
        sum[p]+=weight*f
        if(n>=20)sum[p+1]+=weight*f
        if(n>=80)sum[p+2]+=weight*f
        sum[p+3]+=weight*Math.abs(2*f-1)
      }
    }
    weights[0]+=weight
    if(n>=20)weights[1]+=weight
    if(n>=80)weights[2]+=weight
    weights[3]+=weight
    weight*=.576
  }
  const gain=weights.map(w=>1/w)
  for(let i=0;i<data.length;i++)data[i]=Math.round(255*clamp(sum[i]*gain[i%4]))
  const t=new T.DataTexture(data,size,size)
  t.name='Onshore cumulus'
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

export const skyVertex=`
varying vec3 vRay;
#ifdef SKY_ECONOMY
  varying vec2 vHigh;
#endif
void main(){
  vRay=position;
  #ifdef SKY_ECONOMY
    vHigh=vec2(1.442-uv.x,uv.y);
  #endif
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=clip.xyww;
}`

export const skyFragment=`
varying vec3 vRay;
uniform sampler2D uSky;
uniform sampler2D uClouds;
uniform vec2 uWind;
#ifdef SKY_ECONOMY
  varying vec2 vHigh;
#endif
uniform vec3 uSun;
uniform vec3 uHaze;
uniform float uDay;
uniform float uDusk;
uniform float uStorm;
uniform float uTime;

// Advect the high, thin cloud photograph as a plane above the city. Each
// cycle crossfades away before the projection gets too oblique. Its original
// solar hotspot is suppressed in the baked mask. The sun uses the light vector.
float highCloud(vec3 v,float offset){
  vec2 drift=(cameraPosition.xz-vec2(360.,45.))/2650.-offset*uWind;
  #ifdef SKY_ECONOMY
    // Approximate the upper deck's angular displacement around the dome UV.
    float y=max(.07,v.y);
    float radius=max(.35,length(v.xz));
    vec2 uv=vHigh+vec2(dot(vec2(-v.z,v.x),drift)*.15915494/radius,-dot(v.xz,drift)*y*.31830989)*y/radius;
  #else
    vec3 q=normalize(v+vec3(drift.x,0.,drift.y)*max(v.y,.07));
    vec2 uv=vec2(.942+atan(q.z,q.x+.000001)*.15915494,.5+asin(clamp(q.y,0.,1.))*.31830989);
  #endif
  return texture2D(uSky,uv).r;
}
float stars(vec3 v){
  // Fixed celestial grid, with no longitude seam and subpixel attenuation.
  vec3 p=v*214.;
  vec3 cell=floor(p);
  vec3 salt=fract(cell*vec3(.1031,.103,.0973));
  salt+=dot(salt,salt.yxz+33.33);
  float spark=fract((salt.x+salt.y)*salt.z);
  vec3 d=fract(p)-.5;
  float r=clamp(length(fwidth(p))*.29,.125,.415);
  return step(.981,spark)*(.016/(r*r))*(1.-smoothstep(.0,r,length(d)));
}
vec3 skyColour(vec3 v){
  // Below the horizon the shader resolves entirely to the fog colour.
  // This matters in particular for the lower half of a road reflection.
  if(v.y<-.006)return uHaze;
  float h=max(v.y,0.);
  float sunDot=clamp(dot(uSun,v),0.,1.);
  float horizon=exp(-4.5*h);
  float dusk=uDusk;
  float rain=uStorm;
  float clear=1.-rain;
  float phase=fract(uTime/144.);
  float cirrus=0.;
  if(rain<1.){
    cirrus=highCloud(v,phase-.36);
    if(phase>.72)cirrus=mix(cirrus,highCloud(v,phase-1.36),smoothstep(.72,1.,phase));
  }
  vec3 blue=mix(vec3(.031,.167,.523),vec3(.333,.583,.875),horizon);
  vec3 amber=mix(vec3(.14,.14,.344),vec3(1.65,.509,.137),
    min(1.,horizon*.78+.32*pow(sunDot,4.)));
  vec3 daySky=mix(blue,amber,dusk);
  vec3 nightSky=mix(vec3(.003,.008,.027),vec3(.012,.031,.065),horizon);
  if(uDay<1.&&rain<1.) {
    float lunar=clamp(dot(v,normalize(vec3(-.92,.389,.187))),0.,1.);
    nightSky+=vec3(.52,.709,1.)*(.17*pow(lunar,77.)+1.74*smoothstep(.99977,.99986,lunar));
    nightSky+=stars(v)*.43;
  }
  vec3 sky=mix(nightSky,daySky,uDay);
  vec3 highLight=mix(vec3(.036,.057,.108),vec3(1.45,1.62,1.75),uDay);
  highLight=mix(highLight,vec3(2.39,.924,.518),dusk*.82);
  sky=mix(sky,highLight,cirrus*.91);
  vec3 solar=mix(vec3(1.,.87,.62),vec3(1.,.39,.083),dusk);
  sky+=solar*(.19*pow(sunDot,5.)+.65*pow(sunDot,60.)+2.8*pow(sunDot,1060.))*uDay;
  sky=mix(sky,mix(vec3(.012,.028,.055),vec3(.46,.57,.59),uDay),rain);

  // Two intersections with a shallow curved deck. Approach the base at
  // glancing angles without stretching the last few pixels to infinity.
  float distanceToBase=(515.-cameraPosition.y)*2./(h+sqrt(h*h+.034));
  vec2 ground=cameraPosition.xz+v.xz*distanceToBase;
  vec2 p=(ground-uWind*(uTime*14.2))/3030.+vec2(.217,.545);
  vec4 base=texture2D(uClouds,p);
  float threshold=.571-.321*rain;
  float backlight=pow(sunDot,7.);
  #ifdef SKY_ECONOMY
    // Use the packed detail bands for all low-cloud shading in one fetch.
    float density=base.r+.17*(base.g-.5)-.073*(base.a-.33);
    float shade=clamp(.48+1.47*(base.g-.5)+.48*(base.b-.5),0.,1.);
    float veil=base.g;
  #else
    vec2 shift=(base.gb-.5)*.045;
    vec2 top=p+v.xz*distanceToBase*.000043+shift;
    vec4 upper=texture2D(uClouds,top);
    vec4 front=texture2D(uClouds,p+shift+uSun.xz*.032);
    vec4 wisp=texture2D(uClouds,top*3.27+uWind*(uTime*.0023));
    float erosion=base.g+(wisp.g-.5)*.63+(wisp.a-.33)*.32;
    float density=base.r*.81+upper.r*.19+.18*(erosion-.5)-.073*(base.a-.33);
    float shade=clamp(.49+2.74*(base.r-front.r)+1.85*(upper.r-base.r)+.83*(erosion-.5),0.,1.);
    float veil=upper.g;
  #endif
  float body=smoothstep(threshold-.052,threshold+.084,density);
  float depth=smoothstep(threshold-.012,threshold+.286,density);
  float lit=clamp(.31+.64*shade-.67*depth+.39*backlight*(1.-depth),0.,1.);
  vec3 under=mix(vec3(.007,.018,.043),vec3(.184,.276,.461),uDay);
  vec3 white=mix(vec3(.034,.063,.124),vec3(1.71,1.76,1.79),uDay);
  under=mix(under,vec3(.286,.122,.181),dusk*.87);
  white=mix(white,vec3(2.34,.827,.279),dusk);
  vec3 bank=mix(under,white,lit);
  bank+=solar*backlight*(1.-depth)*uDay*1.19;
  vec3 squall=mix(vec3(.005,.01,.024),vec3(.038,.064,.093),uDay);
  squall+=mix(vec3(.014,.029,.042),vec3(.273,.313,.305),uDay)*
    clamp(.49+1.69*(.49-density)+.57*(shade-.57),0.,1.);
  bank=mix(bank,squall,rain);
  sky=mix(sky,bank,body*smoothstep(.006,.164,h));
  // Slanting rain veils distant banks before it obscures the solid horizon.
  float air=exp(-h*mix(8.,4.8,rain))*(1.+rain*(veil-.49)*1.4);
  sky=mix(sky,uHaze,clamp(air,0.,1.));
  sky=mix(uHaze,sky,smoothstep(-.006,.071,v.y));
  float disc=smoothstep(.99985,.99995,sunDot);
  sky+=solar*disc*13.*uDay*clear*clear*(1.-.86*depth);
  return sky;
}
void main(){
  gl_FragColor=vec4(skyColour(normalize(vRay)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
