import './ui/style.css'
import './ui/chart.css'
import './ui/flight.css'
import './ui/surf.css'
import './ui/race.css'
import './ui/garage.css'
import { browserStore, Saves } from './core/saves'
import { Sound } from './audio/sound'
import { Game } from './sim/game'
import { Controls } from './core/input'
import { WorldView } from './render/view'
import { loadAssets } from './render/materials'
import { HUD, el } from './ui/hud'

const frame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
const game=new Game()
const canvas=el<HTMLCanvasElement>('world')
const controls=new Controls(canvas,game.gallery)
const sound=new Sound()
const bar=el('loadTrack').firstElementChild as HTMLElement
const status=el('status')
const saves=new Saves(browserStore())
saves.open(game)
window.addEventListener('pagehide',()=>saves.leave(game))
document.addEventListener('visibilitychange',()=>{if(document.hidden)saves.leave(game)})
async function start(){
  controls.onActivity=()=>{game.active=true;sound.unlock()}
  const [assets]=await Promise.all([
    loadAssets(f=>bar.style.width=6+f*65+'%'),
    document.fonts.load('400 86px Yellowtail').catch(()=>undefined),
    document.fonts.load('italic 900 52px "Barlow Condensed"').catch(()=>undefined),
  ])
  status.textContent='Warming up the engine…'
  await frame()
  const view=new WorldView(canvas,game,assets)
  const hud=new HUD(game,controls,view,sound,saves)
  bar.style.width='86%'
  await frame()
  function render(dt=0,instant=false) {
    // The cabinet fills the screen. Keep the city ticking behind it without
    // running hidden WebGL passes or feeding their cadence into auto quality.
    if(!game.gallery.active)view.draw(dt,controls,instant)
    hud.draw()
    sound.update(game)
    game.cues.length=0
    saves.update(game)
  }
  render(0,true)
  bar.style.width='100%'
  status.textContent=game.street+', '+game.district
  await frame()
  el('splash').classList.add('dismiss')
  setTimeout(()=>el('splash').hidden=true,460)
  window.addEventListener('resize',()=>{
    view.resize()
    if(hud.paused)hud.refresh()
    render()
  })
  const sample=()=>controls.sample(view.camera.yaw,game.driving)
  function advance(dt:number){
    view.camera.look(controls,dt)
    game.advance(dt,sample)
  }
  let previous=performance.now(),parked=-1
  function animate(now:number){
    const dt=Math.max(0,Math.min(.125,(now-previous)/1000))
    previous=now
    controls.poll(dt,game.driving)
    if(!hud.paused&&!document.hidden&&(!view.quality.standby||game.active)) {
      // A stationary shop view has no running simulation or particles. Only
      // redraw when the preview, viewport or orbit changes.
      if(game.garage.active&&parked===game.garage.revision&&!controls.lookX&&!controls.lookY&&!controls.wheel){
        requestAnimationFrame(animate)
        return
      }
      advance(dt)
      render(dt)
      parked=game.garage.active?game.garage.revision:-1
    }
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
start().catch(e=>{
  console.error(e)
  status.textContent='Unable to start. '+e.message
})
