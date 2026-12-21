import type {Batch,Tint} from '../mesh'

/** Small stencil lettering shares the uniform or vehicle draw call. */
const letters={
  M:[17,27,21,17,17],
  P:[30,17,30,16,16],
  O:[14,17,17,17,14],
  L:[16,16,16,16,31],
  I:[31,4,4,4,31],
  C:[15,16,16,16,15],
  E:[31,16,30,16,31]
}
export function stencil(b:Batch,label:'MP'|'POLICE',height:number,color:Tint=0xf8eed1){
  const dx=height*.153,dy=height/5
  for(let i=0;i<label.length;i++){
    const rows=letters[label[i] as keyof typeof letters]
    for(let j=0;j<5;j++){
      let start=-1
      for(let k=0;k<=5;k++){
        if(k<5&&(rows[j]&(16>>k))){
          if(start<0)start=k
        }else if(start>=0){
          const mid=(i-(label.length-1)*.5)*6.4+(start+k-5)*.5
          b.panel(mid*dx,(2-j)*dy,0,(k-start)*dx,dy,color)
          start=-1
        }
      }
    }
  }
  b.frame()
}
