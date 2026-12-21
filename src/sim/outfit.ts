// The ids, rather than the current order of these lists, travel in a save.
export const tops=[
  {id:'shell',name:'Daybreak',base:'#fcf9ee',accent:'#d2b997'},
  {id:'sundown',name:'Afterglow',base:'#182039',accent:'#ff854a'},
  {id:'racing',name:'Marlin 08',base:'#ca392b',accent:'#fff4d7'},
  {id:'coast',name:'Sea glass',base:'#21afa0',accent:'#d9ffca'},
  {id:'dusk',name:'Night tide',base:'#493261',accent:'#f9a4b5'}
] as const
export const shorts=[
  {id:'dune',name:'Sand camo',base:'#90805c',accent:'#cbb98d'},
  {id:'black',name:'Graphite',base:'#2d313c',accent:'#d8d5c4'},
  {id:'lagoon',name:'Tidal blue',base:'#1c6179',accent:'#70d8cb'},
  {id:'salt',name:'Linen',base:'#e7d7ba',accent:'#835137'},
  {id:'mango',name:'Citrus',base:'#f38b30',accent:'#6b322d'}
] as const
export type Outfit={top:typeof tops[number]['id'];shorts:typeof shorts[number]['id']}
export const defaultOutfit=():Outfit=>({top:'shell',shorts:'dune'})
export const isDefault=(d:Outfit)=>d.top==='shell'&&d.shorts==='dune'
export function readOutfit(value:unknown):Outfit{
  if(!value||typeof value!=='object')return defaultOutfit()
  const o=value as {top?:unknown;shorts?:unknown}
  return {top:tops.find(t=>t.id===o.top)?.id??'shell',shorts:shorts.find(t=>t.id===o.shorts)?.id??'dune'}
}
