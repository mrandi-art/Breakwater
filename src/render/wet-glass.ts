import * as T from 'three'

// Work in glass UVs, so drops stay on the car when the driver looks around.
// The front pane starts at U=2. Side windows keep their own unswept patterns.
const water=`
varying vec2 vGlass;
uniform vec4 rainGlass;
vec3 glassSeed(vec2 cell){
  vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}

// Two linked arms move out and return, with a pause at the base. Use the
// time of each crossing to repopulate the cleared arc as rain accumulates.
vec2 wipe(vec2 q,float cycle,float blade){
  float r=length(q);
  float angle=atan(q.y,q.x);
  float inside=smoothstep(.075,.11,r)*(1.-smoothstep(.995,1.012,r));
  float area=inside*smoothstep(.05,.08,angle)*(1.-smoothstep(1.74,1.77,angle));
  float pass=acos(clamp(1.-(angle-.065)*1.18343,-1.,1.))*.159155;
  float age=cycle<pass?cycle+1.53+pass:cycle<1.-pass?cycle-pass:cycle-1.+pass;
  float dry=area*(1.-smoothstep(.02,1.28,age));
  float depth=dot(q,vec2(cos(blade),sin(blade)));
  float across=abs(dot(q,vec2(-sin(blade),cos(blade))));
  float width=mix(.007,.015,step(.15,depth))+.004*(1.-smoothstep(.015,.055,abs(depth-.53)));
  float aa=max(.0015,fwidth(across)*.6);
  float arm=1.-smoothstep(width-aa,width+aa,across);
  return vec2(dry,arm*step(0.,depth)*(1.-smoothstep(.985,1.,depth)));
}

// Return coverage, sky glint and tail wetness. Each cell holds a single
// growing bead. Larger ones slip, leaving a narrow broken track behind.
vec3 beads(vec2 uv,float time,float scale,float slip){
  vec2 p=uv*scale;
  vec2 cell=floor(p);
  vec3 seed=glassSeed(cell);
  float age=fract(time*(.19+seed.z*.46)+seed.x*7.);
  float fall=smoothstep(.27,1.,age)*slip;
  vec2 q=fract(p)-.5-(seed.xy-.5)*vec2(.58,.29);
  q.y+=fall*.46-slip*.176;
  q.x+=.029*slip*sin(q.y*12.+seed.x*50.);
  float radius=mix(.037,.147,seed.z)*smoothstep(0.,.16,age)*(1.-smoothstep(.78,1.,age));
  q.y*=1.-.31*fall;
  float d=length(q);
  float aa=clamp(.48*fwidth(p.y),.009,.11);
  float body=1.-smoothstep(radius-aa,radius+aa,d);
  float rim=smoothstep(radius*.45,radius+.002,d)*smoothstep(-.03,.04,q.y-q.x*.5);
  float spark=1.-smoothstep(.003,.039+aa,length(q-vec2(.014,-.032)));
  float trail=(1.-smoothstep(.005,.032+aa,abs(q.x)))*step(0.,q.y)*(1.-smoothstep(0.,.39*fall+.001,q.y));
  return vec3(body,body*max(spark,rim*.92),trail*fall);
}
`

const finish=`
  bool front=vGlass.x>1.5;
  vec2 pane=vGlass-vec2(front?2.:0.,0.);
  float amount=rainGlass.x;
  float night=rainGlass.y;
  float time=rainGlass.z;
  vec2 sweep=vec2(0.);
  if(front){
    float cycle=mod(time*.942,2.53);
    float blade=.065+.845*(1.-cos(min(cycle,1.)*6.2831853));
    sweep=max(wipe(vec2((.414-pane.x)*2.62,pane.y+.036),cycle,blade),
              wipe(vec2((.862-pane.x)*2.62,pane.y+.036),cycle,blade));
  }
  vec2 uv=vec2(pane.x*(front?2.62:1.98),pane.y);
  // Air pushes water towards the rear of the side windows at speed.
  if(!front)uv.x+=pane.y*rainGlass.w*.58;
  vec3 water=beads(uv,time,19.,1.)+beads(uv+1.33,time,45.,.08)*.55;
  water*=amount*(1.-sweep.x*.96);
  float alpha=clamp(water.x*.45+water.z*.12,0.,.62);
  float glint=water.y*(.85-.49*night);
  vec3 wet=vec3(.011,.022,.033)+vec3(.77,.89,1.)*glint;
  outgoingLight=mix(outgoingLight,wet,alpha/(diffuseColor.a+alpha));
  diffuseColor.a+=alpha;
  float bladeOpacity=sweep.y*smoothstep(0.,.2,amount);
  outgoingLight=mix(outgoingLight,vec3(.009,.013,.016),bladeOpacity);
  diffuseColor.a=mix(diffuseColor.a,.965,bladeOpacity);
  #include <opaque_fragment>
`

export class WetGlass {
  private state={value:new T.Vector4()}
  readonly material:T.MeshBasicMaterial
  constructor(base:T.MeshBasicMaterial){
    const m=this.material=base.clone()
    m.forceSinglePass=true
    m.customProgramCacheKey=()=> 'swept cabin glass'
    m.onBeforeCompile=shader=>{
      shader.uniforms.rainGlass=this.state
      shader.vertexShader='varying vec2 vGlass;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vGlass=uv;
      `)
      shader.fragmentShader=water+shader.fragmentShader.replace('#include <opaque_fragment>',finish)
    }
  }
  update(amount:number,night:number,time:number,speed:number){
    this.state.value.set(amount,night,time,Math.min(1,Math.abs(speed)/32))
    return this.material
  }
}
