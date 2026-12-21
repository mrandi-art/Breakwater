import * as T from 'three'
import { clamp, cos, mix, Random, sin, TAU } from '../core/math'
import { Batch, canvasTexture, shade } from './mesh'
import type { XYZ } from './mesh'

/** One little branch, from the left edge to its outer shoots. Leaving gaps
 * between sprays keeps some sky visible when several mip levels overlap. */
export function canopyTexture() {
  return canvasTexture(512,512,c=>{
    const r=new Random(2281)
    c.translate(0,10)
    c.scale(.975,.96)
    function twig(x:number,y:number,tx:number,ty:number,width:number) {
      c.strokeStyle=width>2?'#594833':'#796339'
      c.lineWidth=width
      c.beginPath()
      c.moveTo(x,y)
      c.quadraticCurveTo(mix(x,tx,.45)+r.range(-8,8),mix(y,ty,.45)+r.range(-8,8),tx,ty)
      c.stroke()
    }
    function leaf(x:number,y:number,a:number,light:number) {
      const length=r.range(13,32),w=length*r.range(.18,.34)
      const dx=cos(a),dy=sin(a)
      const mx=x+dx*length*.58,my=y+dy*length*.58
      const hue=r.int(81,109),saturation=r.int(24,49)
      const l=light+r.int(-9,8)
      for(const side of [-1,1]){
        c.fillStyle='hsl('+hue+','+saturation+'%,'+(l+side*4)+'%)'
        c.beginPath()
        c.moveTo(x,y)
        c.quadraticCurveTo(mx-side*dy*w*1.72,my+side*dx*w*1.72,x+dx*length,y+dy*length)
        c.lineTo(mx,my)
        c.fill()
      }
    }
    // First lay down the scaffold, then work towards the sunlit tips.
    const shoots:XYZ[]=[]
    let x=0,y=256
    for(let i=0;i<5;i++){
      const next=70+i*77,mid=256+r.range(-21,21)
      twig(x,y,next,mid,7-i*1.25)
      for(const dir of [-1,1]){
        const ex=next+r.range(46,93)
        const ey=mid+dir*[99,148,165,130,52][i]*r.range(.73,1.07)
        twig(next,mid,ex,ey,3.4-i*.4)
        for(let k=1;k<=4;k++){
          const t=k/4
          shoots.push([mix(next,ex,t),mix(mid,ey,t),dir*(r.range(.16,1.2)+(k%2)*1.15)])
        }
      }
      shoots.push([next,mid,r.range(-.5,.5)])
      x=next;y=mid
    }
    for(const [x,y,a] of shoots){
      const length=r.range(33,62)
      const dx=cos(a)*length,dy=sin(a)*length
      const light=r.int(29,40)
      twig(x,y,x+dx,y+dy,1.6)
      for(let j=0;j<11;j++){
        const t=j/11
        const px=x+dx*t,py=y+dy*t
        const angle=a+(j%2?1:-1)*r.range(.55,1.45)
        const tx=px+cos(angle)*r.range(10,24),ty=py+sin(angle)*r.range(10,24)
        leaf(px,py,angle,light+5*t)
        leaf(tx,ty,angle+r.range(-.95,.85),light+7*t)
      }
      leaf(x+dx,y+dy,a,light+10)
    }
  })
}

// Longitudinal furrows and patches of pale bark, distinct from the ringed palms.
export function hardwoodTexture() {
  return canvasTexture(256,512,c=>{
    const r=new Random(923)
    c.fillStyle='#908677'
    c.fillRect(0,0,256,512)
    for(let i=0;i<3300;i++){
      const x=r.range(-3,259),y=r.range(-53,514)
      const len=r.range(4,68)
      c.strokeStyle=r.pick(['#4e433976','#352b2437','#c5bfaa71','#b3ac8b59'])
      c.lineWidth=r.range(.6,3.2)
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x+r.range(-3,3),y+len*.47)
      c.lineTo(x+r.range(-3,3),y+len)
      c.stroke()
    }
  })
}

/** Both distances grow from the same branch points. The reduced mesh drops
 * small forks and inner sprays, keeping the tips that define the silhouette. */
export function broadleaf(seed:number,detail:boolean) {
  const r=new Random(seed*947+99)
  const bark=new Batch(),leaves=new Batch()
  const bend=r.range(-.48,.48),lean=r.range(-.52,.52)
  const spread=[1.08,.88,1][seed],rise=[-.42,.55,0][seed]
  const base:XYZ=[0,0,0],fork:XYZ=[bend*.36,2.98,lean*.35]
  const knee:XYZ=[bend,4.62,lean]
  const leader:XYZ=[bend-.34,7.34+rise,lean+.36]

  // A continuous taper around bends avoids gaps between adjoining cylinders.
  function limb(points:XYZ[],radii:number[],sides:number) {
    const tangent=new T.Vector3(),side=new T.Vector3(0,0,1),across=new T.Vector3()
    const n=new T.Vector3()
    let length=0
    const p=points.map(v=>new T.Vector3(...v))
    for(let j=0;j<p.length;j++){
      if(j)length+=p[j].distanceTo(p[j-1])
      tangent.subVectors(p[j+1]??p[j],p[j-1]??p[j]).normalize()
      across.crossVectors(tangent,side).normalize()
      side.crossVectors(across,tangent).normalize()
      const light=shade(0xfff6e5,j===0?.55:j===1?.78:.84)
      for(let i=0;i<=sides;i++){
        const a=TAU*i/sides
        n.copy(across).multiplyScalar(sin(a)).addScaledVector(side,cos(a))
        const radius=radii[j]*(1+.077*sin(a*3+j*.55))
        const v=bark.vertex(p[j].x+radius*n.x,p[j].y+radius*n.y,p[j].z+radius*n.z,
          n.x,n.y,n.z,light,i/sides,length*.34)
        if(i&&j)bark.idx.push(v-sides-2,v-sides-1,v,v-sides-2,v,v-1)
      }
    }
  }
  if(detail)limb([base,[.01,.53,0],fork,knee,leader],[.61,.4,.33,.244,.06],9)
  else limb([base,knee,leader],[.45,.24,.056],5)

  // Each bough starts at a fork. Normals fan out from the crown volume
  // instead of following the flat surface of the individual leaf cards.
  function spray(p:XYZ,a:number,lift:number,roll:number,len:number,width:number) {
    const axis=new T.Vector3(sin(a)*cos(lift),sin(lift),cos(a)*cos(lift))
    const side=new T.Vector3(cos(a),0,-sin(a)).applyAxisAngle(axis,roll)
    const fold=detail&&len>2.6 ? 2 : 1
    const normal=new T.Vector3().crossVectors(axis,side)
    const baseColor=[0xf1ffda,0xe2f7ed,0xfff5ce][seed]
    for(let j=0;j<=fold;j++)for(let u=0;u<=1;u++){
      const v=j/fold
      const pos=new T.Vector3(...p).addScaledVector(axis,u*len).addScaledVector(side,(v-.5)*width)
      // Fold the large sprays along the stem so a turn past the tree
      // doesn't expose a single razor-thin plane.
      const curl=fold===2 ? Math.abs(v-.5)*.73 : (v-.5)*.45*u
      pos.addScaledVector(normal,-curl)
      const n=new T.Vector3(pos.x*.29,(pos.y-6.1)*.42+.54,pos.z*.29)
      n.addScaledVector(side,(v-.5)*.76).normalize()
      const light=(.48+.63*u)*clamp(.85+(pos.y-6)*.125,.6,1.32)
      const index=leaves.vertex(pos.x,pos.y,pos.z,n.x,n.y,n.z,shade(baseColor,light),u,v)
      if(u&&j)leaves.idx.push(index-3,index-2,index,index-3,index,index-1)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*2.4+r.range(-.28,.28)
    const reach=r.range(2.45,3.37)*spread*(i<5?1:.68)
    const t=i/7
    const start:XYZ=[mix(fork[0],knee[0],t),mix(fork[1],knee[1],t),mix(fork[2],knee[2],t)]
    const turn=a+r.range(-.48,.48)
    const joint:XYZ=[start[0]+sin(turn)*reach*.53,start[1]+r.range(.77,1.64),start[2]+cos(turn)*reach*.53]
    const tip:XYZ=i===7?leader:[start[0]+sin(a)*reach,5.24+2.4*t+rise+r.range(-.42,.34),start[2]+cos(a)*reach]
    const split:XYZ=[joint[0]+sin(turn+.85)*.86,tip[1]+.6,joint[2]+cos(turn+.85)*.86]
    if(i<7){
      const radius=.207-.079*t
      if(detail){
        const elbow:XYZ=[mix(start[0],joint[0],.46)+.14*cos(turn),mix(start[1],joint[1],.61),mix(start[2],joint[2],.46)-.14*sin(turn)]
        limb([start,elbow,joint,tip],[radius,radius*.85,.116-.04*t,.025],4)
        limb([joint,split],[.086,.019],3)
      }else if(i<4)limb([start,joint,tip],[radius,.12,.022],3)
      else limb([start,tip],[radius,.022],3)
    }
    const size=r.range(2.64,3.28)
    spray(tip,a,.27+t*.11,r.range(-.94,.93),size,3.32)
    spray(tip,a+.67,.88,r.range(-1.1,1.2),size*1.04,3.84)
    spray(tip,a-.86,.84+t*.36,r.range(-1.15,.91),size,3.51)
    spray(i===7?leader:joint,turn+.88,1.04,-.39,size*1.19,3.6)
    if(detail){
      const anchor=i===7?leader:split
      spray(anchor,turn+1.31,.47,1.17,size*.73,2.41)
      spray(anchor,turn+.52,1.42,-.79,size*.77,2.93)
      spray(tip,a-.49,-.13+t*.46,1.21,size*.72,2.49)
      spray(tip,a+1.35,.13+t*.22,-.91,size*.64,2.49)
      spray(tip,a+2.85,1.13,-1.19,size*.82,2.58)
    }
  }
  return {bark:bark.geometry(),leaves:leaves.geometry()}
}
