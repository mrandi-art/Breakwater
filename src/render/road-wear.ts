import * as T from 'three'
import {Random,clamp,cos,floor,max,sin,TAU} from '../core/math'
import {HALF,LANE} from '../world/roads'

// One channel, approximately 19 mm per texel. Trace short branching splits
// and their wider sealed edges just once. Wrap each stamp at the tile border
// so a crack crossing the edge still has a continuous shape at every mip.
export function tarSeams(){
  const n=1024,mask=n-1,ink=new Uint8Array(n*n),r=new Random(48471)
  function trace(x:number,y:number,direction:number,length:number,width:number,fork:boolean){
    let heading=direction
    for(let j=0;j<length;j++){
      if(j%6===0)heading=direction+r.range(-.79,.79)
      if(j%31===0)direction+=r.range(-.58,.58)
      const t=j/length
      const size=width*(1-.72*t*t)*r.range(.83,1.25)
      const edge=Math.ceil(size+1)
      for(let v=floor(y)-edge;v<=floor(y)+edge;v++)for(let u=floor(x)-edge;u<=floor(x)+edge;u++){
        const d=(u-x)**2+(v-y)**2
        const amount=clamp(.99-d/(size*size+.29))+.25*clamp(1-d/(size+1)**2)
        const k=(u&mask)+(v&mask)*n
        ink[k]=max(ink[k],Math.round(200*amount*(1-.68*t**5)))
      }
      if(fork&&j%21===0&&r.chance(.39)){
        trace(x,y,heading+r.pick([-.97,1.12]),r.int(15,75),width*.53,false)
      }
      const a=heading+r.range(-.5,.5)
      x+=cos(a)
      y+=sin(a)
    }
  }
  for(let i=0;i<31;i++)trace(r.range(0,n),r.range(0,n),r.range(0,TAU),r.int(55,321),r.range(.51,1.68),true)
  const t=new T.DataTexture(ink,n,n,T.RedFormat)
  t.name='Bitumen seams'
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

// All the painted rectangles share this coordinate system with the asphalt.
// A turn or a trip across a junction cannot slide a split off its overpaint.
export const wearField=`
  uniform sampler2D tarMask;
  float fissure(vec2 p){
    vec2 uv=mat2(.864,.504,-.504,.864)*p;
    return texture2D(tarMask,uv*.051).r;
  }
`

export const roadWear=`
  vec3 macroTex=texture2D(macroRoad,vMapUv*.116).rgb;
  vec3 fine=diffuseColor.rgb;
  float seam=fissure(vGround.xz);
  float coverage=smoothstep(.0,6.,min(vStrip.y,vStrip.z));
  float across=abs(vStrip.x);
  float width=length(fwidth(vGround.xz));
  float erosion=clamp((macroTex.r-.126)*3.2,-.25,.21);
  float distanceToTyre=abs(abs(across-${LANE})-.796+erosion*.39);
  float contact=1.-smoothstep(.05,.51,distanceToTyre);
  float lane=1.-smoothstep(.93,1.93,abs(across-${LANE}));
  float shoulder=smoothstep(${HALF-1.4},${HALF-.1},across+erosion);
  float wear=coverage*(.073*lane+.209*contact+.24*shoulder);
  vec3 binder=mix(macroTex,fine,.315)*vec3(.855,.913,1.019);
  binder*=1.-wear*(.93-erosion);
  // A shoulder collects fines while the wheel paths polish down. Fade
  // detail once the aggregate would jump between pixels at driving speed.
  float chips=(fine.r-.093)*(1.-smoothstep(.01,.17,width));
  binder+=coverage*shoulder*vec3(.033,.02,.009)*(.88+chips*2.31);
  diffuseColor.rgb=mix(binder,binder*vec3(.18,.204,.237),seam);
`

export const wornInk=`
  // Workshop paint is raised. The dark kerb seams share the street batch.
  if(vGround.y<.02 && vColor.r>.43){
    float split=fissure(vGround.xz);
    float speckle=texture2D(macroRoad,vGround.zx*.19).r;
    float tooth=texture2D(map,vGround.xz*.587).r;
    float abrasion=1.-smoothstep(.065,.128,tooth*.73+speckle*.37);
    float loss=clamp(.108+.64*abrasion+.96*split,0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.087,.091,.096),loss);
  }
`
