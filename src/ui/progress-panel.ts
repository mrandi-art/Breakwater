import type {Game} from '../sim/game'
import { decode } from '../sim/progress'
import type {Checkpoint} from '../sim/progress'
import type {Saves} from '../core/saves'
import {models} from '../sim/vehicle'

const element=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const money=(n:number)=>'$'+n.toLocaleString('en-US')
const time=(n:number)=>Math.floor(n/60)+' min'
const message=()=>element('saveState')
const dates=(n:number)=>new Date(n).toLocaleString(undefined,{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})

export class ProgressPanel {
  private pending:Checkpoint|null=null
  constructor(private g:Game,private saves:Saves) {
    const file=element<HTMLInputElement>('loadFile')
    element('save').onclick=()=>{
      if(saves.status==='other-tab') {
        this.propose(null,'Another tab saved progress. Overwrite that save with this session?')
        return
      }
      saves.save(g)
      this.refresh()
    }
    element('export').onclick=()=>{
      const blob=new Blob([saves.export(g)],{type:'application/json'})
      const url=URL.createObjectURL(blob)
      const link=document.createElement('a')
      link.href=url
      link.download='Breakwater-'+new Date().toISOString().slice(0,10)+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),3000)
      message().textContent='Progress exported. Use Import to load it on another device.'
    }
    element('import').onclick=()=>file.click()
    file.onchange=async()=>{
      const data=file.files?.[0]
      file.value=''
      if(!data)return
      let checkpoint:Checkpoint|null=null
      try{if(data.size<200000)checkpoint=decode(await data.text())}catch{}
      if(!checkpoint){
        message().textContent='Could not open this save. Choose a Breakwater JSON file.'
        return
      }
      const car=models[checkpoint.car.kind]
      this.propose(checkpoint,'Replace this session with '+money(checkpoint.cash)+', '+car.name+' and '+time(checkpoint.stats.seconds)+' played?')
    }
    element('cancelLoad').onclick=()=>this.refresh()
    element('confirmLoad').onclick=()=>{
      if(this.pending){
        if(saves.import(this.pending))location.reload()
        else message().textContent='Storage unavailable. Enable local storage to load a save.'
      }else{
        saves.save(g,true)
        this.refresh()
      }
    }
  }
  propose(pending:Checkpoint|null,detail:string){
    this.pending=pending
    element('proposal').textContent=detail
    element('verifySave').hidden=false
    element('verifySave').scrollIntoView({block:'nearest'})
    element('cancelLoad').focus({preventScroll:true})
  }
  refresh(){
    const s=this.saves,g=this.g
    this.pending=null
    element('verifySave').hidden=true
    const stats=g.stats
    element('lifetime').textContent=[time(stats.seconds),g.jobs.totalJobs+' jobs',(stats.metres/1000).toFixed(1)+' km driven',...(stats.biked>0?[(stats.biked/1000).toFixed(1)+' km ridden']:[]),...(stats.flew>0?[(stats.flew/1000).toFixed(1)+' km flown',stats.landings+' landing'+(stats.landings===1?'':'s')]:[]),...(stats.surfed>0?[(stats.surfed/1000).toFixed(1)+' km surfed',stats.spins+' spins',stats.bestAir.toFixed(2)+' s best air']:[]),stats.fastest+' mph best',g.law.evaded+' escapes'].join('   ·   ')
    const text={
      empty:'Autosaves on this device.',
      saved:'Saved on this device  ·  '+dates(s.last?.at??Date.now()),
      recovered:'Recovered from your previous save.',
      offline:'Browser storage unavailable. Use Export to keep your progress.',
      'other-tab':'Another tab saved progress. Autosave is paused for this tab.',
    }[s.status]
    message().textContent=text+(g.jobs.busy?' Active jobs restart at their start point.':'')
  }
}
