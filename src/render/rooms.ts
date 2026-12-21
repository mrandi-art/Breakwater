import { Random, TAU } from '../core/math'
import { canvasTexture } from './mesh'

/** Opaque interior tiles for upper floors. The first row is residential.
 * Offices have strip lights, shelving and roller blinds. */
export function roomTexture(){
  return canvasTexture(1024,512,c=>{
    const r=new Random(4116)
    const dark='#262523',trim='#534237'
    const box=(x:number,y:number,w:number,h:number,color:string)=>{
      c.fillStyle=color
      c.fillRect(x,y,w,h)
    }
    function glow(x:number,y:number,radius:number){
      const pool=c.createRadialGradient(x,y,0,x,y,radius)
      pool.addColorStop(0,'#fff9e4d8')
      pool.addColorStop(.4,'#ffecba80')
      pool.addColorStop(1,'#ffe5af00')
      c.fillStyle=pool;c.fillRect(x-radius,y-radius,radius*2,radius*2)
    }
    function curtain(left:number,width:number){
      for(let x=left;x<left+width;x+=18){
        const pleat=c.createLinearGradient(x,0,x+18,0)
        pleat.addColorStop(0,'#93847a');pleat.addColorStop(.26,'#ebe3d4')
        pleat.addColorStop(.8,'#bfb19d');pleat.addColorStop(1,'#716864')
        c.fillStyle=pleat;c.fillRect(x,0,18,256)
      }
    }
    for(let i=0;i<8;i++){
      const office=i>3
      c.save()
      c.translate(i%4*256,Math.floor(i/4)*256)
      c.beginPath();c.rect(0,0,256,256);c.clip()
      box(0,0,256,256,office?'#b0c1c4':'#ccb9a0')
      box(0,0,256,32,office?'#8d9799':'#9e8f86')
      box(0,32,256,5,'#685e58')
      box(0,209,256,47,trim)
      if(office){
        for(let k=0;k<4;k++)box(k*66,33,3,176,'#586461')
        box(46,26,158,9,'#fffdf1')
        glow(140,29,115)
        if(i===4||i===5){
          box(24,174,206,12,dark)
          for(let k=0;k<(i===4?2:1);k++){
            const x=34+108*k
            box(x,124,71,43,dark);box(x+27,166,14,8,dark)
          }
        }else if(i===7){
          box(42,71,81,64,trim);box(47,76,71,54,'#b3cdcb')
          box(21,172,117,21,dark);box(27,179,12,46,dark)
          for(const x of [30,89])box(x,149,29,35,trim)
        }
        if(i===5||i===6){
          box(163,58,83,183,trim)
          for(let k=0;k<4;k++)for(let j=0;j<7;j++){
            const x=169+j*10,y=66+k*42
            box(x,y,8,34,r.pick(['#53585b','#d9d3c3','#76716e']))
            box(x+1,y+6,6,8,'#efe9d9')
          }
        }
      }else{
        box(59,62,82,66,trim)
        box(63,66,74,58,'#f3ead1')
        box(69,72,62,46,'#6d8484')
        box(69,92,62,26,'#82684c')
        box(22,169,188,54,i===2?'#285253':'#746356')
        box(50,162,37,25,'#b99579')
        box(26,189,156,8,trim)
        const lamp=i%2?86:173
        box(lamp,116,4,96,dark)
        box(lamp-20,98,44,33,'#fff2c1')
        glow(lamp,125,92)
        if(i!==1)for(let j=0;j<15;j++){
          c.fillStyle=j%3?'#253832':'#4b5945'
          c.beginPath()
          c.ellipse(49+r.range(-31,31),170-r.range(0,63),6,29,r.range(-.9,.9),0,TAU)
          c.fill()
        }
        curtain(0,[19,46,17,97][i])
        curtain([223,158,241,97][i],160)
      }
      if(i===2||office&&i!==4){
        const depth=[0,0,89,0,0,75,197,22][i]
        for(let y=0;y<=depth;y+=9){
          box(0,y,256,7,'#b3b1a9')
          box(0,y+6,256,2,'#706657')
        }
        box(0,depth+7,256,5,trim)
      }
      const shade=c.createLinearGradient(0,0,0,256)
      shade.addColorStop(0,'#1212188e');shade.addColorStop(.43,'#22160e00')
      shade.addColorStop(1,'#141418ac')
      c.fillStyle=shade;c.fillRect(0,0,256,256)
      c.restore()
    }
  })
}

// These varyings are supplied by Materials.rooms after the city reflection
// pass. The garage and distant shop glass keep their existing street lighting.
export const roomLighting=`
  vec3 wallNormal=inverseTransformDirection(normal,viewMatrix);
  if(vBay.y<0.){
    vec2 tile=floor(vBay);
    vec2 pane=fract(vBay);
    float seed=fract(sin(dot(tile,vec2(17.738,83.77)))*3745.43);
    float office=step(32.,-vBay.y);
    vec2 cell=vec2(floor(fract(seed*13.1)*4.),1.-office);
    vec3 eye=normalize(cameraPosition-vPane);
    vec3 right=vec3(wallNormal.z,0.,-wallNormal.x);
    vec2 rear=pane-vec2(dot(eye,right)*.14,eye.y*.22);
    if(fract(seed*6.75)>.5)rear.x=1.-rear.x;
    vec2 roomUV=(cell+clamp(rear,.014,.986))*vec2(.25,.5);
    vec3 room=texture2D(roomSheet,roomUV).rgb;
    vec2 edges=min(rear,1.-rear);
    float depth=smoothstep(-.03,.045,min(edges.x,edges.y));
    vec2 rim=min(pane,1.-pane);
    float opening=smoothstep(.006,.028,min(rim.x,rim.y));
    float occupied=step(.54,seed);
    float cool=smoothstep(.76,.98,seed)+office*.20;
    vec3 hue=mix(vec3(1.05,.56,.28),vec3(.59,.8,1.),min(1.,cool));
    float light=nightRoom*occupied;
    vec3 ambient=mix(vec3(.089,.086,.081),vec3(.013,.019,.026),nightRoom);
    outgoingLight*=mix(.65,1.,pane.y)*mix(.48,1.,opening);
    outgoingLight+=room*(ambient+hue*light*(.64+.62*fract(seed*3.5)))*mix(.29,1.,depth)*opening;
  }else{
    float sideX=step(.45,abs(wallNormal.x));
    vec2 axis=mix(vPane.xz,vPane.zx,sideX);
    vec2 pane=vec2(axis.x*.303,vPane.y*.27);
    vec2 tile=floor(pane);
    vec2 inset=fract(pane);
    float rng=fract(sin(dot(tile,vec2(17.738,83.77))+floor(axis.y)*8.663)*3745.43);
    vec3 lightColor=mix(vec3(1.,.53,.206),vec3(.6,.798,1.),smoothstep(.78,.98,rng));
    float mullion=smoothstep(.012,.022,min(inset.x,1.-inset.x));
    vec3 lamps=lightColor*smoothstep(.68,.702,inset.y)*(1.-smoothstep(.732,.756,inset.y))*mullion*1.21;
    vec3 stores=(vec3(.159,.105,.064)+lightColor*.159)*(.3+inset.y)*mullion+lamps;
    outgoingLight*=mix(.74,1.,inset.y);
    outgoingLight+=stores*(nightRoom*.86+.046);
  }
`
