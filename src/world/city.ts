import {inLobby,installOrla,lobbyY,orlaId,roof,roofY,suite,suiteY} from './orla'
import {installBuilding} from './rooftops'
import {installCut,onTrack} from './cut-through'
import {inYard,installYard,yard} from './pomelo'
import {beachProps,picnics} from './leisure'
import {airfieldFloor} from './airfields'
import {sandHeight,SEA} from './sand'
import {installPosts,postFloor} from './pearl'
import {shoreSign,tideGates} from './high-tide'
import {installCourt,court} from './court'
import {installMarlin} from './marlin'
import {stops} from './sunline'
import {installPier,onPier,pierY} from './pier'
import { installMarket } from './sunstop'
import { StreetFurniture } from './street'
import { abs, clamp, inside, max, min, mix, Random } from '../core/math'
import type { Point, Rect } from '../core/math'
import { Grid, circleVsSolid, traceBox } from './spatial'
import type { Solid } from './spatial'
import { AVES, BRIDGES, CHANNEL_E, CHANNEL_W, EAST, EAST_SHORE, HALF, NORTH_SHORE, SOUTH_SHORE, STS, StreetGraph, WEST_SHORE, inCanal, onBridge, openWater } from './roads'

export type DistrictStyle = 'deco' | 'villa' | 'tower' | 'brick' | 'dock' | 'resort'
export interface Building extends Rect {
  id: number
  seed: number
  style: DistrictStyle
  h: number
  storeys: number
  face: 1 | -1 // front normal along X
  sign: number
  wall: number
  trim: number
  awning: number
  block: Block
}
export interface Palm extends Point {
  id: number
  h: number
  seed: number
  kind: 'palm' | 'canopy'
}
export interface Block extends Rect {
  i: number; j: number
  park: boolean
  style: DistrictStyle
  buildings: Building[]
}
export const CURB = .155
export {SEA}
export const BEACHPATH = -27
export const PARKS = [[1,3],[2,6],[3,1],[1,8],[5,5],[6,2],[8,6]]
export const STORE_NAMES = [
  'Solana', 'PALM CLUB', 'BLUE HOUR', 'Cafe Azul', 'SOUVENIRS', 'MIRAGE', 'RIVIERA',
  'FLOR DE SAL', 'LUNA', 'Daybreak', 'MOTEL', 'OSPREY', 'The Cove', 'TIDAL', 'SALT & SAND',
  'ROMA', 'WESTEND', 'DUSK', 'HAVEN', 'Casa Rosa', 'SURF SHOP', 'SUNPORT', 'PACIFICO', 'Calypso',
]
const stucco = [0xffead5, 0xf4e4cd, 0xe7ebd3, 0xebf4ec, 0xf9cfb7, 0xf3d5d2, 0xa6d8cc, 0xffedce, 0xf6e8ec, 0xcbdde0]
const deco = [0x4d9a9a, 0xfa9f86, 0xe98880, 0xf9dfbd, 0xb7dace, 0x529093, 0xf1a499, 0xe8b0bf, 0x388490]
const awnings = [0xb83d3b, 0x205564, 0x275448, 0xe45e47, 0xc77c33, 0x812a30, 0x208f90]
function blockStyle(i: number, j: number): DistrictStyle {
  if (i >= EAST) return j >= 7 ? 'dock' : j < 2 ? 'villa' : i >= 8 || j === 2 ? 'brick' : 'tower'
  if (i === 0) return j <= 1 || j >= 8 ? 'resort' : 'deco'
  if (j === 9 && i >= 2) return 'dock'
  if (i === 3 && j >= 3 && j <= 6 || i === 1 && j === 4) return 'resort'
  return i === 2 && j >= 2 && j < 8 ? 'brick' : 'villa'
}

export class City {
  readonly furniture: StreetFurniture
  readonly roads = new StreetGraph()
  readonly blocks: Block[] = []
  readonly buildings: Building[] = []
  readonly trees: Palm[] = []
  readonly solids: Solid[] = []
  readonly grid = new Grid<Solid>(25)
  readonly parks: Block[] = []
  private nearby: Solid[] = []

  constructor() {
    for (let i = 0; i < AVES.length - 1; i++) {
      if (i === EAST - 1) continue
      for (let j = 0; j < STS.length - 1; j++) this.makeBlock(i, j)
    }
    this.beach()
    installMarket(this)
    installMarlin(this)
    installPier(this)
    this.furniture = new StreetFurniture(this)
    installCourt(this)
    installYard(this)
    installCut(this)
    installPosts(this)
    for(const p of picnics)for(const item of beachProps(p))this.solid(item)
    this.solid({...shoreSign,w:.21,d:.21,round:true,top:3.71,type:'prop'})
    for(const gate of tideGates)if(gate.kind==='finish')for(const p of [gate.left,gate.right])
      this.solid({...p,w:.34,d:.34,round:true,top:3.43,type:'prop'})
    for(const {post} of stops)this.solid({...post,type:'bollard',w:.175,d:.175,top:2.98,round:true})
    for (const j of BRIDGES) for (const dir of [-1, 1]) this.solid({
      type: 'rail', x: (CHANNEL_E + CHANNEL_W) * .5, z: STS[j] + dir * (HALF + 1.45),
      w: CHANNEL_E - CHANNEL_W + 6, d: .42, top: 1.25,
    })
  }
  solid(solid: Solid) { this.grid.add(solid); this.solids.push(solid) }
  removeSolid(solid:Solid) {
    const i=this.solids.indexOf(solid)
    if(i<0)return
    this.solids.splice(i,1)
    this.grid.remove(solid)
  }
  private tree(x: number, z: number, rng: Random, kind: Palm['kind'] = 'palm', h?: number) {
    const height = h ?? (kind === 'palm' ? rng.range(6.7, 14.9) : rng.range(6.6, 11))
    const diameter = (kind === 'palm' ? .043 : .068) * height
    this.trees.push({id:this.trees.length, x,z,h:height, kind, seed:rng.int(0,65535)})
    this.solid({type:'tree', x,z,w:diameter,d:diameter,top:height,round:true})
  }
  private beach() {
    const rng = new Random(41259)
    for (let j = 0; j < STS.length - 1; j++) {
      const n = 7
      for (let k = 0; k < n; k++) {
        const z = mix(STS[j], STS[j+1], (k+.5)/n)
        this.tree(-10.1 + rng.range(-.33, .33), z, rng, 'palm', rng.range(9.4, 14.7))
        if (rng.chance(.72)) this.tree(-rng.range(15, 23), z + rng.range(-5.5, 5.5), rng, rng.chance(.24)?'canopy':'palm')
        if (rng.chance(.7)) this.tree(-rng.range(30.5, 39), z + rng.range(-5.5, 5.5), rng)
      }
    }
  }
  private makeBlock(i: number,j: number) {
    const rng = new Random(19 + i * 93 + j * 211)
    const left = AVES[i] + HALF, right = AVES[i+1] - HALF
    const top = STS[j] + HALF, bottom = STS[j+1] - HALF
    const style = blockStyle(i, j)
    const park = PARKS.some(([x,z]) => x === i && z === j)
    const block: Block = {i,j,park,style,buildings:[],x:(left+right)/2,z:(top+bottom)/2,w:right-left,d:bottom-top}
    this.blocks.push(block)
    if (park) this.parks.push(block)
    for (const face of [-1,1] as const) {
      const front = face === -1 ? left : right
      const n = Math.round(block.d / (style === 'villa' ? 14 : style === 'dock' ? 29 : 17))
      for (let k = 0; k < n; k++) {
        const treeZ = mix(top,bottom,(k+.5)/n) + rng.range(-1.1, 1.1)
        const kind = rng.chance(style === 'villa' ? .66 : style === 'brick' ? .7 : style === 'tower' ? .45 : .08) ? 'canopy' : 'palm'
        this.tree(front - face * rng.range(1.15, 1.85), treeZ, rng, kind)
      }
      if (park) {
        for (let k = 0; k < 10; k++) {
          const tz = rng.range(top+6, bottom-6)
          if (abs(tz-block.z) > 5) this.tree(front - face*rng.range(7,block.w*.5-5),tz,rng,rng.chance(.62)?'canopy':'palm')
        }
        continue
      }
      const count = style === 'villa' ? 4 : style === 'deco' ? (j === 5 ? 4 : rng.int(3,4)) : style === 'brick' ? 3 : 2
      const step = (block.d - 10.6)/count
      for (let k = 0; k < count; k++) {
        const gap = style === 'villa' ? rng.range(3, 6) : style === 'dock' || style === 'resort' ? 4.5 : k === 1 && rng.chance(.36) ? 3.7 : .42
        const setBack = style === 'villa' ? rng.range(7, 10) : style === 'tower' ? 6.8 : style === 'dock' ? 8 : rng.range(5.25, 6.7)
        const w = style === 'villa' ? rng.range(12, 18) : block.w*.5 - setBack - rng.range(2.6,4.5)
        const d = step - gap
        const x = front - face*(setBack + w/2)
        const z = top + 5.3 + (k + .5)*step
        const storeys = style === 'villa' ? rng.int(1,2) : style === 'tower' ? rng.int(7,24) : style === 'resort' ? rng.int(5,13) : style === 'brick' ? rng.int(2,6) : style === 'dock' ? 2 : rng.int(3,5)
        const b: Building = {
          id:this.buildings.length, x, z, w, d, style, face, storeys, block,
          h:4.4 + 3.26 * (storeys - 1),
          seed:rng.int(0,1000000), sign:rng.int(0,STORE_NAMES.length-1),
          wall: rng.pick(stucco), trim: rng.pick(deco), awning: rng.pick(awnings),
        }
        if (style === 'brick') b.wall = rng.pick([0xd09b7b,0xb96a55,0x976f5d,0xb58361,0xd8c5a6])
        if (style === 'tower') {
          b.wall = rng.pick([0xe3dad2,0xb3bec5,0xf8f2e7,0x8999a5])
          b.trim = rng.pick([0x637682,0x374a54,0xab9f89])
        }
        if (i===0 && j===5 && face===-1) {
          b.sign = [2,0,23,13][k]
          b.wall = [0xe8c9de,0xf7ebe0,0xffe2c8,0xd5e6ec][k]
          b.trim = [0xedeedb,0x41a095,0xf8978a,0x677788][k]
          b.awning = [0x31536a,0xd14b37,0xb63437,0x166872][k]
        }
        // Reserve the Mirage Drive corner lot, without consuming a different random stream.
        if(i===0&&j===4&&face===-1&&k===count-1)continue
        if(i===2&&j===5&&face===-1&&k===1)continue
        block.buildings.push(b)
        this.buildings.push(b)
        if(b.id===orlaId)installOrla(this,b)
        else installBuilding(this,b)
      }
    }
    for (const sign of [-1, 1]) {
      const n = max(2,Math.round(block.w/20))
      for (let k=0; k<n; k++) {
        const x = mix(left,right,(k+.5)/n)
        if (abs(x-block.x)>3) this.tree(x, (sign===1?bottom:top) - sign * 1.6, rng, rng.chance(.34) ? 'canopy':'palm')
      }
    }
  }

  roofAt(p:Point,height:number){
    if(height<4)return
    let deck:Solid|undefined
    for(const s of this.grid.at(p))if(s.deck&&height+.28>=s.top&&s.top>(deck?.top??0)&&inside(p,s))deck=s
    return deck
  }
  ground(p: Point, height=(p as {y?:number}).y) {
    // Ground-level callers have no height. Only high actors and their foot
    // probes can stand on the upper floor above the same lobby coordinates.
    if(height!==undefined&&height>suiteY-2){
      if(height>roofY-1.8&&inside(p,roof))return roofY
      if(inside(p,suite))return suiteY
    }
    if(height!==undefined&&height>=4){
      const deck=this.roofAt(p,height)
      if(deck)return deck.top
    }
    const apron=airfieldFloor(p)
    if(apron!==undefined)return apron
    if (onPier(p)) return pierY(p.x)
    if (openWater(p)) return SEA
    if (p.x < -32) return postFloor(p)??sandHeight(p.x)
    if (inCanal(p)) return onBridge(p) ? 0 : SEA
    if(inLobby(p))return lobbyY
    if(inYard(p))return yard.tile+.009
    if(onTrack(p))return .193
    return this.roads.roadAt(p) ? 0 : CURB
  }
  surface(p: Point) {
    if(airfieldFloor(p)!==undefined)return 'concrete'
    if (onPier(p)) return 'pier'
    if (openWater(p)) return 'water'
    if (this.roads.roadAt(p)) return 'asphalt'
    if (p.x < -32) return postFloor(p)===undefined?'sand':'pier'
    if (inside(p,court)||inYard(p)||onTrack(p)) return 'concrete'
    if (p.x < -13 && abs(p.x-BEACHPATH) > 1.7 || this.parks.some(b => inside(p,b,-4))) return 'grass'
    return 'concrete'
  }
  isFree(p: Point, r: number, floor?:number) {
    return !this.grid.query(p.x,p.z,r*2,r*2,this.nearby).some(s=>
      (floor===undefined||s.top>floor+.05)&&
      (s.bottom===undefined||s.bottom<(floor??this.ground(p))+1.82)&&circleVsSolid(p,r,s))
  }
  trace(a: Point, b: Point, y: number, radius = 0, wallsOnly = false) {
    let t = 1
    const objs = this.grid.query((a.x+b.x)*.5,(a.z+b.z)*.5,abs(b.x-a.x)+radius*2,abs(b.z-a.z)+radius*2,this.nearby)
    for (const s of objs) if (s.top >= y && (!s.bottom || s.bottom <= y) && (!wallsOnly || s.type === 'wall')) {
      t = min(t,traceBox(a,b,s,radius))
    }
    return t
  }
  bound(p: Point) {
    p.x = clamp(p.x, WEST_SHORE - 105, EAST_SHORE + 100)
    p.z = clamp(p.z, NORTH_SHORE - 100, SOUTH_SHORE + 100)
  }
}
