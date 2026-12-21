import { Random, TAU, cos, sin } from '../core/math'
import { canvasTexture } from './mesh'

// Profiles follow the existing business names. The same tenant should read
// the same way on both faces of a corner and after a block is streamed again.
export const shops=[
  {type:'hotel',caption:'HOTEL  •  LOBBY',ink:0x165657,metal:0xeabd79},
  {type:'coffee',caption:'COFFEE  •  ROASTERY',ink:0x3d4f39,metal:0xeab574},
  {type:'music',caption:'RECORDS  •  HI-FI',ink:0x22364c,metal:0xe69f71},
  {type:'surf',caption:'BOARDS  •  SURFWEAR',ink:0x105a67,metal:0xd5dfcb},
  {type:'clothing',caption:'ISLAND  GOODS',ink:0x5a3541,metal:0xffdfac},
  {type:'gelato',caption:'GELATO  •  SORBET',ink:0x91373b,metal:0xffca84},
  {type:'flowers',caption:'FLOWER  MARKET',ink:0x265546,metal:0xe3b56f},
  {type:'dining',caption:'KITCHEN  •  BAR',ink:0x504235,metal:0xffbe73},
] as const
export const shopIndex=[0,0,2,1,4,0,0,6,5,1,0,7,7,3,4,7,4,2,6,1,3,0,3,5]

/** One panorama per row. Each layer can tile independently in the
 * horizontal direction. All the drawing is original. */
export function displayTexture(layer:'wall'|'display'){
  return canvasTexture(1024,2048,c=>{
    const r=new Random(layer==='wall'?5314:2657)
    const cream='#fff0c6',black='#191b20',wood='#825039'
    const palette=['#e46348','#e9ad59','#f7dec4','#669693','#324856','#c8454e','#695a84']
    function box(x:number,y:number,w:number,h:number,color:string){
      c.fillStyle=color;c.fillRect(x,y,w,h)
    }
    function oval(x:number,y:number,w:number,h:number,color:string,a=0){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,TAU);c.fill()
    }
    function word(text:string,x:number,y:number,w:number,h:number,color=cream,script=false){
      c.fillStyle=color
      c.font=script?'400 '+h+'px Yellowtail':'700 '+h+'px "Barlow Condensed"'
      c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y,w)
    }
    function pool(x:number,y:number,radius:number,color:string){
      const grad=c.createRadialGradient(x,y,0,x,y,radius)
      grad.addColorStop(0,color);grad.addColorStop(1,'#ffcc7800')
      c.fillStyle=grad;c.fillRect(x-radius,y-radius,radius*2,radius*2)
    }
    function pendant(x:number,y:number){
      box(x-1,0,2,y,black)
      oval(x,y,13,11,'#ad6b32')
      box(x-16,y-2,32,5,'#59341c')
      oval(x,y+3,11,5,'#fff5bd')
      pool(x,y+4,42,'#ffcf7590')
    }
    function plant(x:number,y:number,h:number){
      for(let j=0;j<18;j++){
        const angle=r.range(-1.08,1.08),length=h*r.range(.52,1)
        const dx=sin(angle)*length,dy=-cos(angle)*length
        c.strokeStyle='#3e592f';c.lineWidth=2
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,y+dy*.85,x+dx*.55,y+dy*.63);c.stroke()
        oval(x+dx*.45,y+dy*.77,h*.084,h*.24,r.pick(['#263f2b','#5d833e','#879d4a','#285446']),angle)
      }
      box(x-h*.19,y-h*.24,h*.38,h*.24,'#b5673d')
      box(x-h*.21,y-h*.29,h*.42,h*.075,'#e89b5c')
      box(x-h*.08,y-h*.21,h*.27,h*.21,'#3b231f38')
    }
    function shelf(x:number,y:number,w:number){
      box(x,y,w,6,wood);box(x,y+6,w,5,'#170f0f67')
      for(let i=x+6;i<x+w-11;i+=r.int(12,17)){
        const h=r.int(13,25)
        box(i,y-h,10,h,r.pick(palette));box(i+2,y-h-5,5,6,'#c5a075')
        box(i+1,y-h*.74,8,h*.54,cream);box(i+2,y-h*.63,5,2,wood)
      }
    }
    function artwork(x:number,y:number,size:number,music=false){
      box(x-3,y-3,size+6,size+6,'#211e1a')
      box(x,y,size,size,r.pick(palette))
      const cx=x+size*.5
      if(music){
        oval(cx,y+size*.5,size*.39,size*.39,black)
        oval(cx,y+size*.5,size*.12,size*.12,r.pick(palette))
        oval(cx,y+size*.5,1,1,cream)
      }else{
        oval(cx,y+size*.42,size*.28,size*.28,cream)
        for(let j=0;j<6;j++)box(x,y+size*(.48+j*.08),size,size*.047,'#2d7277')
      }
    }
    function surfboard(x:number,y:number,h:number){
      c.save()
      c.translate(x,y);c.rotate(r.range(-.18,.18))
      c.beginPath();c.ellipse(0,-h*.5,h*.142,h*.5,0,0,TAU);c.clip()
      box(-32,-h,64,h,r.pick(palette))
      box(-32,-h*.73,64,h*.18,cream)
      box(-32,-h*.52,64,4,cream)
      box(-2,-h,4,h,'#36262077')
      oval(0,-h*.825,6,6,black)
      c.restore()
    }
    function shirts(x:number,y:number,w:number){
      box(x,y,w,4,black)
      for(let i=x;i<x+w-34;i+=25){
        const col=r.pick(palette)
        box(i+15,y,3,12,black)
        box(i+4,y+12,26,42,col)
        box(i,y+12,35,14,col)
        oval(i+17,y+11,6,4,'#342a2b')
        box(i+11,y+24,11,3,cream)
        box(i+26,y+23,4,30,'#160d1250')
      }
    }
    function counter(x:number,y:number,w:number,paint:string){
      box(x,y,w,256-y,paint)
      for(let i=x+5;i<x+w;i+=8)box(i,y,2,256-y,'#301b2145')
      box(x,y,w,11,'#130c0c62')
      box(x-4,y-7,w+8,8,'#ddb58c')
      box(x-4,y-7,w+8,2,cream)
    }
    function menu(x:number,y:number,title:string){
      box(x-68,y-3,136,84,'#aa7146')
      box(x-65,y,130,78,'#1c3233')
      word(title,x,y+14,117,19)
      for(let i=0;i<6;i++){
        box(x-55,y+28+i*8,r.int(46,84),2,'#e8d5a7')
        box(x+42,y+28+i*8,11,2,'#cf9954')
      }
    }
    function cafe(x:number,y:number){
      for(let j=0;j<2;j++){
        const dx=x+(j?59:-59)
        box(dx-17,y-50,34,5,'#472512');box(dx-17,y-78,34,23,wood)
        for(const a of [-17,13])box(dx+a,y-60,4,60,black)
      }
      box(x-4,y-72,8,72,black);box(x-29,y-6,58,6,black)
      box(x-60,y-77,120,8,wood)
      box(x-10,y-90,16,13,cream);oval(x-2,y-90,8,2,'#4d2417')
      box(x+15,y-89,12,12,cream)
    }
    type Tenant=typeof shops[number]['type']
    function wall(type:Tenant,row:number){
      const back=['#ad8456','#825335','#2c4356','#48979b','#ac7869','#ef9a95','#567559','#8c5037'][row]
      box(0,0,1024,256,back)
      for(let x=0;x<1024;x+=16)box(x,0,2,256,'#24131923')
      box(0,0,1024,24,black)
      box(0,24,1024,5,'#ffcd82')
      box(0,205,1024,51,'#444044')
      for(let j=0;j<4;j++)pool(121+256*j,46,141,'#ffc776ca')
      if(type==='hotel'){
        for(let j=0;j<5;j++){
          const x=j*200+41
          if(j%2){
            box(x-3,52,146,151,'#835f39')
            artwork(x+21,65,98)
            plant(x+15,228,114)
            continue
          }
          oval(x+70,119,70,70,'#3d3b2b');box(x,119,140,96,'#3d3b2b')
          for(let i=0;i<5;i++)for(let k=0;k<4;k++){
            box(x+9+25*i,93+23*k,21,19,wood)
            box(x+15+25*i,102+23*k,9,3,'#e5b864')
          }
          oval(x+70,71,15,15,cream)
          box(x+70,62,2,10,black);box(x+70,70,j===0?-8:j===2?4:10,2,black)
        }
      }else if(type==='music'){
        for(let j=0;j<17;j++)for(let k=0;k<2;k++)artwork(9+j*60,47+58*k,49,r.chance(.6))
        for(let x=0;x<1024;x+=5)box(x,171,4,57,r.pick(palette))
      }else if(type==='surf'||type==='clothing'){
        for(let j=0;j<6;j++){
          const x=16+j*168
          if(type==='surf'&&j%2===0){
            for(let k=0;k<4;k++)surfboard(x+23+k*33,226,r.range(139,192))
          }else{
            artwork(x+53,42,53)
            shirts(x,105,149);shirts(x,162,149)
          }
        }
      }else if(type==='flowers'){
        for(let j=0;j<12;j++){
          plant(44+j*84,147,r.range(71,110));plant(44+j*84,222,78)
        }
        box(0,147,1024,9,wood)
      }else{
        for(const y of [78,115,152])shelf(24,y,196)
        menu(307,50,type==='gelato'?'FLAVOURS':type==='coffee'?'ESPRESSO':'SPECIALS')
        menu(451,50,type==='gelato'?'SUNDAES':type==='coffee'?'BAKERY':'WINES')
        counter(8,164,540,wood)
        for(let j=0;j<4;j++)box(267+j*39,140,27,17,cream)
        plant(580,231,164)
        const mural=type==='gelato'?'Dolce vita':type==='coffee'?'Daily roast':'Sunport'
        box(634,36,231,152,'#5e3728')
        box(638,40,223,144,type==='gelato'?'#347777':'#253d43')
        oval(749,96,44,44,'#f2ba7a')
        for(let j=0;j<7;j++)box(638,89+7*j,223,3,'#364c52')
        word(mural,750,139,198,53,cream,true)
        cafe(740,234)
        artwork(909,52,76)
        plant(922,232,100)
      }
      // Back wall light falloff. Keep the foreground layer clear between props.
      const shade=c.createLinearGradient(0,0,0,256)
      shade.addColorStop(0,'#0e1119ca');shade.addColorStop(.32,'#2016213a')
      shade.addColorStop(1,'#101221cd')
      c.fillStyle=shade;c.fillRect(0,0,1024,256)
    }
    function display(type:Tenant){
      for(const x of [84,278,512,714,938])pendant(x,r.range(43,71))
      if(type==='coffee'||type==='dining'){
        for(const x of [128,382,642,895])cafe(x,252)
        for(const x of [242,766])plant(x,251,105)
      }else if(type==='music'){
        for(const x of [14,396,758]){
          counter(x,173,244,'#9d5937')
          for(let j=0;j<4;j++)artwork(x+8+j*60,116+r.int(0,6),47,true)
          word(x<100?'VINYL':x<500?'USED':'NEW IN',x+122,199,140,24)
        }
        for(const x of [324,695]){
          box(x-27,110,54,137,black)
          for(const y of [134,176,219]){
            oval(x,y,19,19,'#655651');oval(x,y,14,14,'#1c1620');oval(x,y,6,6,'#ae8554')
          }
        }
      }else if(type==='gelato'){
        const x=24
        counter(x,183,315,'#349c95')
        for(let j=0;j<7;j++){
          const tx=x+27+j*43
          oval(tx,163,19,12,r.pick(['#f29299','#fff1cb','#965d45','#acce81','#f8c375']))
          box(tx-19,164,38,10,'#bdc6be');box(tx-9,142,18,9,cream)
        }
        box(x,128,315,47,'#8cc3cf38')
        box(x,126,315,3,cream)
        for(const dx of [0,155,312])box(x+dx,126,3,55,'#302c2b')
        word('Gelato',x+158,213,150,40,cream,true)
        cafe(465,254);plant(613,252,121);cafe(798,247);plant(972,252,158)
      }else if(type==='hotel'){
        const x=14
        counter(x,158,365,'#68432e')
        word('RECEPTION',x+183,199,211,24)
        box(x+67,114,63,36,black);box(x+90,150,16,6,black)
        oval(x+247,145,11,7,'#f9bc59')
        for(const x of [445,979])plant(x,252,167)
        for(const x of [550,763]){
          box(x+15,180,113,71,'#402e25')
          box(x,157,145,72,'#2a6460');box(x+5,158,135,4,'#699175')
          box(x-7,188,159,45,'#205254');box(x+7,183,129,29,'#507873')
          box(x+35,161,29,25,'#e79857')
        }
        box(718,116,6,136,'#a87546');box(694,107,52,41,cream)
        pool(720,127,72,'#ffd88593')
      }else if(type==='flowers'){
        for(let j=0;j<14;j++){
          const x=44+72*j
          plant(x,246,r.range(83,147))
          for(let i=0;i<14;i++)oval(x+r.range(-25,25),r.range(110,164),6,5,r.pick(['#ff8977','#ffd473','#fff0de']))
        }
      }else{
        for(const x of [83,396,706]){
          if(type==='surf')for(let j=0;j<3;j++)surfboard(x+j*52,251,r.range(163,218))
          else{
            shirts(x,104,207)
            counter(x-8,194,200,'#81534c')
            for(let i=0;i<3;i++)for(let k=0;k<4;k++)box(x+61*i,182-6*k,55,6,r.pick(palette))
          }
          plant(x+235,253,r.range(89,129))
        }
      }
    }
    for(const [row,{type}] of shops.entries()){
      c.save()
      c.translate(0,row*256)
      c.beginPath();c.rect(0,0,1024,256);c.clip()
      if(layer==='wall')wall(type,row)
      else display(type)
      c.restore()
    }
  })
}

/** Fabric rolls. The last 56 pixels are the hanging hem. */
export function awningTexture(){
  return canvasTexture(1024,1024,c=>{
    const r=new Random(7246)
    const ivory='#fff2d5'
    for(const [i,{type}] of shops.entries()){
      c.save()
      c.translate((i%2)*512,Math.floor(i/2)*256)
      const striped=type==='gelato'||type==='coffee'||type==='flowers'
      const scallop=striped||type==='dining'
      const bands=type==='gelato'?16:12
      const step=512/bands
      const edge=(y:number)=>{
        c.beginPath();c.moveTo(0,y)
        for(let j=0;j<bands;j++){
          const x=j*step
          if(scallop)c.bezierCurveTo(x+2,y+16,x+step-2,y+16,x+step,y)
          else c.lineTo(x+step,y)
        }
      }
      edge(scallop?240:250)
      c.lineTo(512,0);c.lineTo(0,0);c.closePath();c.clip()
      c.fillStyle=['#0d665f','#6f5436','#314e68','#127782','#90544f','#c3343a','#347060','#9e472e'][i]
      c.fillRect(0,0,512,256)
      for(let j=0;j<bands;j++){
        const x=j*step
        if(striped&&j%2){
          c.fillStyle=ivory
          if(type==='gelato')c.fillRect(x,0,step+.4,256)
          else{
            c.fillRect(x+6,0,step*.57,256)
            c.fillRect(x+step-8,0,2,256)
          }
        }
        const fold=c.createLinearGradient(x,0,x+step,0)
        fold.addColorStop(0,'#2b112111');fold.addColorStop(.16,'#fff1d810')
        fold.addColorStop(.74,'#120e1510');fold.addColorStop(1,'#271a2524')
        c.fillStyle=fold;c.fillRect(x,0,step+.3,256)
      }
      for(const x of [2,507]){
        c.fillStyle='#e4c790'
        c.fillRect(x,0,3,256)
      }
      for(let y=0;y<256;y+=2){
        c.fillStyle=r.chance(.48)?'#3526200a':'#ffedd713'
        c.fillRect(0,y,512,1)
      }
      const shade=c.createLinearGradient(0,0,0,256)
      shade.addColorStop(0,'#110b1a5f');shade.addColorStop(.68,'#22091600')
      shade.addColorStop(.77,'#fff7e024');shade.addColorStop(.8,'#210e183d')
      shade.addColorStop(1,'#23091118')
      c.fillStyle=shade;c.fillRect(0,0,512,256)
      c.strokeStyle=striped?'#6a342c95':'#f4d390'
      c.lineWidth=3;edge(scallop?235:243);c.stroke()
      if(!striped){c.lineWidth=1.6;edge(235);c.stroke()}
      c.restore()
    }
  })
}
