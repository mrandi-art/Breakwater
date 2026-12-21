import {MeshBasicMaterial} from 'three'
import type {Group} from 'three'
import {arcade,bay} from '../../sim/action/gallery'
import {DECK_Y} from '../../world/pier'
import {Batch,canvasTexture} from '../mesh'
import {medallion,midway} from './midway'

/** Fits between the two existing posts on the staffed counter's right. */
export function cabinet(midwayGroup:Group,frame:Batch,bulbs:Batch){
  const dark=0x162242,brass=0xf0a151,rose=0xff5080,cyan=0x45ffdb
  const y=2.098
  frame.box(bay,y,-.55,4.63,1.69,.481,dark)
  frame.box(bay,y,-.306,4.53,1.582,.031,brass)
  frame.box(bay,y,-.274,4.48,1.544,.043,dark)
  for(const s of [-1,1]){
    const accent=s===1?rose:cyan
    bulbs.box(bay,y+.716*s,-.247,4.21,.023,.036,accent)
    for(let j=0;j<7;j++)bulbs.box(bay+s*2.174,y+.2*(j-3),-.241,.053,.079,.041,j===3?brass:accent)
    const x=bay+s*1.126
    frame.box(x,1.236,-.014,1.029,.126,.397,dark)
    frame.box(x,1.309,-.022,.946,.025,.348,brass)
    frame.tube([x-.188,1.32,0],[x-.188,1.47,0],.029,dark)
    frame.sphere(x-.188,1.49,0,.081,.081,.081,accent,7)
    for(let j=0;j<2;j++)bulbs.box(x+.112+j*.157,1.342,0,.119,.048,.139,j?accent:0xffce56)
  }
  const map=canvasTexture(768,256,c=>{
    c.scale(.8,.8)
    c.save();c.translate(0,-20);midway(c);c.restore()
    c.fillStyle='#0d11376b';c.fillRect(0,0,960,320)
    medallion(c,'star',124,138,95)
    medallion(c,'fish',834,138,95)
    c.textAlign='center'
    c.font='400 144px Yellowtail'
    c.fillStyle='#201443';c.strokeStyle='#201443';c.lineWidth=16
    c.strokeText('Prism Tide',480,169,526)
    c.fillStyle='#ff5780';c.fillText('Prism Tide',480,169,526)
    c.fillStyle='#fffbdb';c.fillText('Prism Tide',476,159,526)
    c.fillStyle='#111534';c.fillRect(267,201,426,64)
    c.fillStyle='#76ffe8';c.font='italic 900 44px "Barlow Condensed"'
    c.fillText('F R E E   P L A Y',480,248)
  })
  const screen=new Batch(new MeshBasicMaterial({map,toneMapped:false}))
  screen.frame(arcade.x,DECK_Y,arcade.z+arcade.d*.5)
  screen.panel(bay,y,-.247,4.19,1.38,0xffffff)
  screen.finish(midwayGroup,{name:'Prism Tide',cast:false,receive:false})
}
