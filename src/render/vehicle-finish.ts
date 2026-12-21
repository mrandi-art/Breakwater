import { isMetallic } from '../sim/garage'
import type { Materials } from './materials'

// Reuse the street probe and existing specular response. Sample grain in
// car-local metres so it follows a swinging panel and never slides on turns.
const metallicFlake=`
  float clarity=1.-smoothstep(.007,.027,length(fwidth(paintSpace)));
  vec3 grain=fract(floor(paintSpace*147.)*vec3(.1031,.103,.0973));
  grain+=dot(grain,grain.yxz+33.33);
  float flake=fract((grain.x+grain.y)*grain.z);
  outgoingLight+=.117*reflected*rim+diffuseColor.rgb*clarity*(.081*(flake-.43)+.29*step(.91,flake));
`

const lacquer=`
  float rim=pow(1.-clamp(abs(dot(viewDir,normal)),0.,1.),3.);
  vec3 skyTone=mix(reflected,vec3(dot(reflected,vec3(.21,.72,.07))),.36);
  outgoingLight+=skyTone*rim*(.049+waterFilm*.09);
  if(waterFilm>.012){
    // Beads on upper surfaces, elongated droplets on vertical panels.
    // Fade the entire pattern when a cell falls below five screen pixels.
    vec3 axis=abs(normalize(coachNormal));
    vec2 coord=axis.y>.69?paintSpace.xz:
      (axis.x>axis.z?paintSpace.zy:paintSpace.xy)*vec2(1.,.74);
    vec2 cell=coord*23.;
    float footprint=length(fwidth(cell));
    float detail=1.-smoothstep(.093,.215,footprint);
    vec3 rand=fract(floor(cell).xyx*vec3(.1031,.11369,.13787));
    rand+=dot(rand,rand.yzx+19.19);
    vec3 scatter=fract((rand.xxy+rand.yzz)*rand.zyx);
    vec2 p=(fract(cell)-.24-.52*scatter.xy)/(.056+.164*scatter.z*scatter.z);
    float bead=1.-smoothstep(.69,1.13,length(p));
    float glint=1.-smoothstep(.1,.67,length(p-vec2(-.32,.41)));
    float intensity=waterFilm*detail;
    outgoingLight=mix(outgoingLight,reflected,.052*waterFilm);
    outgoingLight*=1.-bead*intensity*.33;
    outgoingLight+=intensity*(glint*.74+.041*bead)*(skyTone+outgoingLight);
  }
`

export function vehiclePaint(m:Materials,color:number){
  const p=m.paint.clone(),coat=m.paint.onBeforeCompile
  p.color.setHex(color)
  const metallic=isMetallic(color)
  if(metallic){
    p.specular.setRGB(.83,.91,1)
    p.shininess=131
  }
  p.customProgramCacheKey=()=>metallic?'Marlin metallic':'Sunport clearcoat'
  p.onBeforeCompile=(shader,renderer)=>{
    coat.call(p,shader,renderer)
    shader.uniforms.waterFilm=m.wet
    const attributes='varying vec3 paintSpace; varying vec3 coachNormal;\n'
    shader.vertexShader=attributes+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      paintSpace=position;
      coachNormal=normal;
    `)
    shader.fragmentShader=attributes+'uniform float waterFilm;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',lacquer+(metallic?metallicFlake:'')+'\n#include <opaque_fragment>')
  }
  return p
}
