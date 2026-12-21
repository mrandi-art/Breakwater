import * as T from 'three'
import {abs,clamp,cos,distSq,floor,max,min,mix,PI,sin,sq,TAU} from '../core/math'
import type { Building } from '../world/city'
import type { Game } from '../sim/game'
import type { Weather } from './weather'

const side=48,rays=384
const facings=[
  (a:number,b:number)=>[1,-b,-a],
  (a:number,b:number)=>[-1,-b,a],
  (a:number,b:number)=>[a,1,b],
  (a:number,b:number)=>[a,-1,-b],
  (a:number,b:number)=>[a,-b,1],
  (a:number,b:number)=>[-a,-b,-1],
]
/**
 * Reflection for software WebGL. Cast one horizontal fan against the real building
 * footprints, then shade the resulting silhouettes in six small faces. No depth
 * texture, scene redraws or alternate lighting shader passes are needed.
 */
export class StreetProbe {
  private pixels=facings.map(()=>new Uint8Array(4*side*side))
  private dirs=facings.map(()=>new Float32Array(4*side*side))
  private rise=new Float32Array(rays)
  private fall=new Float32Array(rays)
  private face=new Float32Array(rays*4)
  private tint=new T.Color()
  texture:T.CubeTexture
  constructor(){
    const faces=this.pixels.map(p=>new T.DataTexture(p,side,side))
    this.texture=new T.CubeTexture(faces)
    this.texture.generateMipmaps=false
    this.texture.minFilter=T.LinearFilter
    this.texture.magFilter=T.LinearFilter
    for(let k=0;k<6;k++){
      const coords=this.dirs[k]
      for(let i=0;i<side*side;i++){
        const [x,y,z]=facings[k]((2*(i%side)+1)/side-1,(2*floor(i/side)+1)/side-1)
        const scale=1/Math.sqrt(x*x+y*y+z*z),start=i*4
        coords[start]=x*scale;coords[start+1]=y*scale;coords[start+2]=z*scale
        coords[start+3]=floor((Math.atan2(z,x)+PI)*rays/TAU)%rays
      }
    }
  }
  private horizon(g:Game,weather:Weather){
    const c=g.p
    const buildings=g.city.buildings.filter(b=>distSq(c,b)<sq(132))
    const height=c.y+1.29
    const night=weather.night
    for(let k=0;k<rays;k++){
      const a=(k+.5)/rays*TAU-PI,x=cos(a),z=sin(a)
      let depth=135,facade:Building|undefined,side=false
      for(const b of buildings){
        const dx=(b.x-c.x)/x,dz=(b.z-c.z)/z,rx=.5*b.w/abs(x),rz=.5*b.d/abs(z)
        const ix=dx-rx,iz=dz-rz,t=max(ix,iz)
        if(t<=.01||t>=depth||min(dx+rx,dz+rz)<t)continue
        depth=t;side=ix>iz;facade=b
      }
      this.rise[k]=-1;this.fall[k]=1
      if(!facade)continue
      const b=facade
      const top=b.h-height,base=.1-height
      this.rise[k]=top/Math.sqrt(depth*depth+top*top)
      this.fall[k]=base/Math.sqrt(depth*depth+base*base)
      const sunlight=max(0,side?-Math.sign(x)*weather.direction.x:-Math.sign(z)*weather.direction.z)
      const u=(side?c.z+z*depth-b.z:c.x+x*depth-b.x)+100
      const pane=u%3.46<2.34
      const color=this.tint.setHex(b.wall)
      color.multiplyScalar((.055+.27*(1-night)+.66*sunlight*(1-g.rain)*(1-night))*(pane?.34:.9))
      color.lerp(weather.haze,clamp(depth*.0027))
      this.face[4*k]=color.r;this.face[4*k+1]=color.g;this.face[4*k+2]=color.b
      this.face[4*k+3]=depth
    }
  }
  update(g:Game,weather:Weather){
    this.horizon(g,weather)
    const {direction:sun,haze,night,dusk}=weather
    const day=(1-night)*(1-g.rain*.7)
    for(let k=0;k<6;k++){
      const coords=this.dirs[k],out=this.pixels[k]
      for(let i=0;i<out.length;i+=4){
        const x=coords[i],y=coords[i+1],z=coords[i+2],slot=coords[i+3],j=4*slot
        let r,gc,b
        if(y<this.rise[slot]&&y>this.fall[slot]){
          const h=(g.p.y+1.29+y*this.face[j+3]/Math.sqrt(1-y*y))
          const ledge=h%3.09<.33
          const lit=night*.59*(sin(floor(slot/5)*.83+floor(h/3)*3.9)>.81&&!ledge?1:0)
          r=this.face[j]+(ledge?.23*day:lit)
          gc=this.face[j+1]+(ledge?.23*day:lit*.69)
          b=this.face[j+2]+(ledge?.23*day:lit*.43)
        }else if(y<0){
          const floor=.012+.102*day
          const t=clamp(1+y*12)*.47
          r=mix(floor,haze.r,t);gc=mix(floor,haze.g,t);b=mix(floor*1.12,haze.b,t)
        }else{
          const t=clamp(y*1.25)*(.92-g.rain*.5)
          const flare=Math.pow(max(0,sun.x*x+sun.y*y+sun.z*z),19)*day
          r=mix(haze.r,.132*day+.014,t)+flare
          gc=mix(haze.g,.413*day+.025,t)+flare*(.9-dusk*.38)
          b=mix(haze.b,.96*day+.073,t)+flare*(.79-dusk*.61)
        }
        out[i]=clamp(r)*255;out[i+1]=clamp(gc)*255;out[i+2]=clamp(b)*255;out[i+3]=255
      }
    }
    this.texture.needsUpdate=true
    return this.texture
  }
}
