import * as T from 'three'
import { Batch } from './mesh'

/** One opaque plane for each street frontage. Room dimensions are in metres
 * so the contents stay the same size through different numbers of bays. */
export class ShopWindows extends Batch {
  private rooms:number[]=[]
  front(width:number,door:number,tenant:number,offset:number){
    this.panel(0,1.85,.073,width,3.34,0xffffff,-width/2,0,width/2,3.34)
    for(let i=0;i<4;i++)this.rooms.push(width/2,door,tenant,offset)
  }
  geometry(){
    const g=super.geometry()
    g.setAttribute('room',new T.Float32BufferAttribute(this.rooms,4))
    return g
  }
}

const vertexShader=`
#include <common>
#include <fog_pars_vertex>
attribute vec4 room;
varying vec4 vRoom;
varying vec2 vPane;
varying vec3 vEye;
varying vec3 vNormal;
void main(){
  vRoom=room;
  vPane=uv;
  vEye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
  vNormal=mat3(modelMatrix)*normal;
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`

const fragmentShader=`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D interiors;
uniform sampler2D displays;
uniform samplerCube cityCube;
uniform float night;
uniform float wet;
varying vec4 vRoom;
varying vec2 vPane;
varying vec3 vEye;
varying vec3 vNormal;

// Repeat wrapping keeps texture derivatives continuous across a panorama
// boundary. The vertical inset protects the adjacent row during filtering.
vec2 roomUV(vec2 p) {
  return vec2(p.x/12.8,clamp(p.y/3.34,0.,1.)*.121+.877-.125*vRoom.z);
}
void main(){
  vec3 eye=normalize(vEye);
  vec3 wall=normalize(vNormal);
  vec3 right=vec3(wall.z,0.,-wall.x);
  float face=clamp(dot(eye,wall),0.,1.);
  vec2 slope=-vec2(dot(eye,right),eye.y)/max(face,.23);
  vec2 rear=vPane+slope*2.12;
  vec2 nearPoint=vPane+slope*.49;
  // Start the displays on either side of the aisle so the doorway never
  // slices through a surfboard, chair or counter. Offset only the far wall.
  float dx=nearPoint.x-vRoom.y;
  vec3 room=texture2D(interiors,roomUV(rear)+vec2(vRoom.w,0.)).rgb;
  vec4 display=texture2D(displays,roomUV(vec2(dx-1.26*sign(dx),nearPoint.y)));
  float floorLight=.048+.072*smoothstep(-2.,0.,rear.y);
  room=mix(vec3(floorLight)*vec3(1.,.75,.55),room,smoothstep(-.04,.02,rear.y));
  room=mix(room,vec3(.052,.04,.032),smoothstep(3.29,3.36,rear.y));
  // Stop the room at its return walls. Leave a clear aisle behind the doors.
  room*=mix(.22,1.,smoothstep(0.,.55,vRoom.x-abs(rear.x)));
  float aisle=smoothstep(1.25,1.31,abs(dx));
  float inRoom=step(0.,nearPoint.y)*step(nearPoint.y,3.34)*step(abs(nearPoint.x),vRoom.x);
  room=mix(room,display.rgb,display.a*inRoom*aisle);
  float reveal=smoothstep(0.,.31,vRoom.x-abs(vPane.x));
  room*=mix(.58,1.06,night)*mix(.55,1.,reveal)*(1.-.58*smoothstep(2.35,3.4,vPane.y));
  vec3 reflected=textureCube(cityCube,reflect(-eye,wall)).rgb;
  float coat=(.105+.55*pow(1.-face,3.))*(1.-night*.38+wet*.08);
  vec3 color=mix(room,reflected*vec3(.81,.93,1.),coat);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

export function windowMaterial(interiors:T.Texture,displays:T.Texture,env:T.IUniform,night:T.IUniform,wet:T.IUniform){
  return new T.ShaderMaterial({
    name:'Shop windows',vertexShader,fragmentShader,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),interiors:{value:interiors},displays:{value:displays},cityCube:env,night,wet},
  })
}
