import * as T from 'three'
import {cos,PI,Random,sin,TAU} from '../core/math'
import {canvasTexture} from './mesh'
import type {Batch} from './mesh'

export const ivory=0xf9eacc,brass=0xdda757,bright=0xffe59e,deep=0x102c32,ink=0x132029
export const jade=0x12615e,turquoise=0x77ecd3,coral=0xf0775b,berry=0x8a2440,oak=0x8e5031

function fan(c:CanvasRenderingContext2D,x:number,y:number,r:number){
  c.save();c.translate(x,y)
  for(let i=-4;i<=4;i++){
    c.save();c.rotate(i*.31)
    c.beginPath();c.moveTo(0,0);c.lineTo(-r*.116,-r*.8)
    c.lineTo(0,-r);c.lineTo(r*.116,-r*.8);c.fill();c.restore()
  }
  c.fillRect(-r*.52,r*.072,r*1.04,r*.09)
  c.restore()
}

// All sign faces share a single atlas. The final row holds four separate
// letters for the double-sided blade above Luma Street.
export function orlaSigns(){
  return canvasTexture(1024,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    const labels=['H O T E L    O R L A','O  R  L  A','R E C E P T I O N','↑    L I F T    ↓','S U N   D I A L','L U M A    S T R E E T','L O B B Y']
    labels.forEach((label,i)=>{
      c.save();c.translate(0,i*128)
      c.fillStyle=i===5?'#772641':'#0a353b';c.fillRect(0,0,1024,128)
      c.fillStyle=i===4?'#9ffff0':'#ffe5a2'
      for(const y of [6,119])c.fillRect(12,y,1000,3)
      for(const x of [73,951])fan(c,x,85,55)
      c.font=i===1?'bold 98px Georgia, serif':'bold 79px Arial, sans-serif'
      c.fillText(label,512,69,726)
      c.restore()
    })
    c.font='bold 138px Georgia, serif'
    for(let i=0;i<4;i++){
      c.fillStyle='#07252d';c.fillRect(256*i,896,256,128)
      c.fillStyle='#ffeeaf';c.fillText('ORLA'[i],128+256*i,971)
    }
  })
}
export function sign(b:Batch,row:number,x:number,y:number,z:number,w:number,h:number,yaw=0,letter=0){
  const u=row===7?letter/4:0,span=row===7?.25:1
  b.frame(x,y,z,yaw).panel(0,0,0,w,h,0xffffff,u+.002,1-(row+1)/8+.002,u+span-.002,1-row/8-.002)
}

// Sunburst in brass and polished stone. Tiny chips and the pool from each
// pendant are baked into the paving only on the first close approach.
export function terrazzo(){
  return canvasTexture(1560,960,c=>{
    c.fillStyle='#d4b991';c.fillRect(0,0,1560,960)
    const tile=new Random(9142)
    for(let x=0;x<26;x++)for(let y=0;y<16;y++){
      c.fillStyle=tile.pick(['#e5d6bb','#eaddc6','#e6d9c3','#e8dac1'])
      c.fillRect(x*60+.75,y*60+.75,59,59)
    }
    for(const pad of [15,37,57]){
      c.lineWidth=pad===37?17:4;c.strokeStyle=pad===37?'#215254':'#a87837'
      c.strokeRect(pad,pad,1560-pad*2,960-pad*2)
    }
    for(const x of [264,1296]){
      c.fillStyle='#27635e';c.fillRect(x-161,444,322,376)
      c.strokeStyle='#e9b969';c.lineWidth=3;c.strokeRect(x-152,454,304,356)
      for(let j=0;j<6;j++)for(let i=0;i<5;i++){
        c.fillStyle=(j+i)%2?'#39817a':'#307671';fan(c,x+(i-2)*56,507+j*54,26)
      }
    }
    c.save();c.translate(780,563)
    function circle(r:number,color:string){
      c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle=color;c.fill()
    }
    circle(194,'#ae7a36');circle(188,'#153c42');circle(168,'#e09f49')
    circle(164,'#f6dda9');circle(156,'#276660')
    for(let i=0;i<32;i++){
      c.save();c.rotate(i*PI/16)
      c.fillStyle='#deb775';c.fillRect(-2,-187,4,17)
      c.beginPath();c.moveTo(-4,-31);c.lineTo(-11,-93);c.lineTo(0,i%2?-123:-154);c.lineTo(11,-93);c.lineTo(4,-31)
      c.fillStyle=i%2?'#cd9752':'#ffe4a0';c.fill()
      c.fillStyle='#864a2d';c.fillRect(-1,-128,2,91)
      c.restore()
    }
    circle(48,'#123840');circle(41,'#cd643c');circle(33,'#ffbe65')
    c.restore()
    for(let i=0;i<45000;i++){
      const x=tile.range(0,1560),y=tile.range(0,960),k=tile.range(.6,2.55)
      c.fillStyle=tile.pick(['#553e2833','#ffffff38','#362d2421'])
      c.beginPath();c.moveTo(x,y);c.lineTo(x+k,y-k*.4);c.lineTo(x+.81*k,y+k);c.fill()
    }
    const radial=(x:number,y:number,rs:number,colour:string)=>{
      const g=c.createRadialGradient(x,y,0,x,y,rs)
      g.addColorStop(0,colour);g.addColorStop(1,'transparent')
      c.fillStyle=g;c.fillRect(x-rs,y-rs,rs*2,rs*2)
    }
    // Soft penumbra from the eaves and local light below the lanterns.
    const fade=c.createLinearGradient(0,0,0,960)
    for(const [k,colour] of [[0,'#3e1425a1'],[.139,'#30131d33'],[.61,'#4c28300a'],[1,'#1d172663']] as const)fade.addColorStop(k,colour)
    c.fillStyle=fade;c.fillRect(0,0,1560,960)
    for(const x of [264,780,1296]){
      radial(x,230,233,'#fff9b999')
      radial(x,580,210,'#ffffdb63')
    }
    for(const x of [281,1279])radial(x,600,76,'#181121c4')
    for(const x of [0,1560]){
      const g=c.createLinearGradient(x,0,x===0?165:1395,0)
      g.addColorStop(0,'#34182273');g.addColorStop(1,'transparent')
      c.fillStyle=g;c.fillRect(x===0?0:1395,0,165,960)
    }
    for(const [x,y,w,h] of [[574,205,412,77],[89,481,77,245],[1394,481,77,245],[178,734,210,66],[1170,734,210,66]]){
      c.fillStyle='#201524';c.shadowColor='#170e21bc';c.shadowBlur=24;c.fillRect(x,y,w,h)
    }
  })
}

export function roomPaint(){
  // Local warm bounce, daylight near the glazing and a darker skirting.
  // Vertex lighting avoids per-pixel dynamic point lights in the lobby.
  const m=new T.MeshBasicMaterial({vertexColors:true})
  m.onBeforeCompile=s=>{
    const varying='varying vec3 vOrla;\n'
    s.vertexShader=varying+s.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vOrla=position;
      float light=.75+dot(normal,vec3(-.124,.21,.096))+.17*smoothstep(.22,2.3,position.y);
      vec3 tint=mix(vec3(1.08,.944,.835),vec3(.934,1.,1.095),.64*smoothstep(-9.,1.,position.z));
      light*=.71+.29*smoothstep(.0,1.13,position.y);
      vColor.rgb*=tint*light;
    `)
    s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float luminaire=1.-smoothstep(-15.9,-9.,vOrla.z);
      vec2 delta=vec2(mod(abs(vOrla.x)+2.14,4.28)-2.14,vOrla.y-4.);
      float wash=.34/(1.+dot(delta,delta)*1.1);
      vec2 lamp=vec2(abs(vOrla.x)-2.65,vOrla.z+12.);
      float desk=.54/(1.+dot(lamp,lamp)*2.9);
      float shade=1.-.22*smoothstep(4.5,5.57,vOrla.y);
      diffuseColor.rgb*=vec3(shade*.9)+vec3(1.32,1.07,.76)*(luminaire*wash+desk);
    `)
  }
  return m
}

export function rosette(b:Batch,x:number,y:number,z:number,r:number,col:number){
  for(let i=-4;i<=4;i++){
    const a=i*.309,dx=sin(a)*r,dy=cos(a)*r
    b.quad([x,y,z],[x+dx*.82+dy*.115,y+dy*.82-dx*.115,z],[x+dx,y+dy,z],[x+dx*.82-dy*.115,y+dy*.82+dx*.115,z],col)
  }
  b.panel(x,y-.1*r,z,r,.075*r,col)
}
