import {abs,clamp,cos,max,mix,sin,smooth,sq} from '../core/math'

// Millimetres from the head joint. Each row locates the left and right edges,
// the front of the face and the back of the cranium. Extra samples concentrate
// resolution on the nose, mouth and chin.
export const skull=[
  [-124,23,-62,-99,-46],[-123,33,-58,-105,-31],[-119,43,-53,-110,-23],
  [-114,53,-45,-113,-14],[-107,60,-36,-112,-5],[-99,66,-27,-110,6],
  [-92,70,-21,-110,18],[-87,72,-17,-111,28],[-83,74,-15,-112,36],
  [-79,74,-14,-113,46],[-75,75,-11,-112,55],[-72,76,-9,-112,60],
  [-68,76.5,-7,-112,65],[-62,77,-5,-111,72],[-57,78,-3,-110,77],
  [-53,79,-2,-109,80],[-51,79.5,-1.5,-108,82],[-48,80,-1,-107,85],
  [-45,81,0,-106,88],[-41,82,0,-105,92],[-36,83,1,-104,95],
  [-31,84,1,-103,98],[-25,84.5,1,-102,101],[-17,84,1.4,-101,104],
  [-10,83.5,1.8,-100,106],[-3,83.5,2,-102,108],[4,84,2,-104,109],
  [11,85,2,-104,109],[20,86,2.5,-103,109],[34,87,3,-101,107],
  [55,86,4,-97,102],[72,81,5,-87,95],[89,73,6,-76,84],
  [102,59,6,-59,68],[112,40,6,-38,47],[119,12,6,-7,19]
]

export const bell=(x:number,width:number)=>Math.exp(-sq(x/width))
export const mouthLine=(x:number)=>-78.7+1.2*bell(x-6,5)-.71*bell(x-19,6)+1.9*bell(x-26,4)
export const browLine=(x:number)=>5+5.4*bell(x-43,20)-.23*max(0,x-49)

export function features(a:number,p:number[]){
  const [y,r,centre,front,back]=p
  const s=sin(a),c=cos(a)
  const lateral=r*s
  const x=abs(lateral)
  const z=centre+(c>0?(front-centre)*(1+(.219+.109*bell(y+22,36))*s*s):centre-back)*c
  const dy=clamp(1-c)*12*smooth(-41,-119,y)
  if(c<=0||y>54)return [lateral,y+dy,z]
  const spot=(u:number,v:number,rx:number,ry:number)=>bell(x-u,rx)*bell(y-v,ry)
  const ridge=spot(0,-28,10.3,24)*15.5+spot(0,-42,12,9.7)*16.1
  const nose=spot(13,-47,6.3,6.6)*13-spot(10,-52,4.3,2.7)*3.7
  const eye=spot(38,-12,20,12)*-6.3+spot(32,6,25,7)*4.7
  const cheek=spot(51,-31,21,15)*6.5-spot(57,-61,15,22)*4.35
  const chin=spot(15,-110,18,10)*2.3-spot(0,-94,24,5)*2.6
  const lip=y-mouthLine(x)
  const mouth=bell(x,23)*(5.4*bell(lip-4.3,3.1)+6*bell(lip+4.1,3.3)-2.3*bell(lip,1.5))
  const philtrum=spot(5,-64,3.9,8)*1.42-spot(0,-64,3,6)
  const smile=spot(25,-76,4,5)*-2.9-spot(21-(y+62)*.44,-63,2.75,12)*1.9
  return [lateral,y+dy,z-(ridge+nose+eye+cheek+chin+mouth+philtrum+smile)*smooth(.04,.48,c)]
}

/** Match the skin texture to the surface even at a narrow jaw. */
export function faceRow(y:number){
  let i=1
  while(i<skull.length-1&&skull[i][0]<y)i++
  const a=skull[i-1],b=skull[i]
  const t=clamp((y-a[0])/(b[0]-a[0]))
  return a.map((v,j)=>mix(v,b[j],t))
}
