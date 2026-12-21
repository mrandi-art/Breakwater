import { abs, clamp, floor, hypot, max, min, mix } from '../core/math'
import type { Point, Pos, Rect } from '../core/math'

/** Static XZ grid. Objects that straddle cells are returned once per query. */
export class Grid<T extends Rect> {
  private cells = new Map<number, T[]>()
  private seen = new Set<T>()
  constructor(readonly step = 36) {}
  private visit(x: number, z: number, w: number, d: number, fn: (key: number) => void) {
    const x0 = floor((x - w * .5) / this.step), x1 = floor((x + w * .5) / this.step)
    const z0 = floor((z - d * .5) / this.step), z1 = floor((z + d * .5) / this.step)
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) fn(iz * 65536 + ix)
  }
  add(obj: T) {
    this.visit(obj.x, obj.z, obj.w, obj.d, key => {
      let cell = this.cells.get(key)
      if (!cell) this.cells.set(key, cell = [])
      cell.push(obj)
    })
  }
  remove(obj:T){
    this.visit(obj.x,obj.z,obj.w,obj.d,key=>{
      const cell=this.cells.get(key)
      if(!cell)return
      const i=cell.indexOf(obj)
      if(i>=0)cell.splice(i,1)
      if(!cell.length)this.cells.delete(key)
    })
  }
  at(p: Point): readonly T[] { return this.cells.get(floor(p.z / this.step) * 65536 + floor(p.x / this.step)) ?? [] }
  query(x: number, z: number, w: number, d: number, result: T[] = []) {
    this.seen.clear()
    result.length = 0
    this.visit(x, z, w, d, key => {
      const cell = this.cells.get(key)
      if (!cell) return
      for (const obj of cell) {
        if (!this.seen.has(obj) && abs(obj.x - x) <= (w + obj.w) * .5 && abs(obj.z - z) <= (d + obj.d) * .5) {
          this.seen.add(obj)
          result.push(obj)
        }
      }
    })
    return result
  }
}

export interface Solid extends Rect {
  top: number
  bottom?: number
  round?: boolean
  riser?: boolean
  /** Flat, load-bearing roof at top. Not every wall has a walkable cap. */
  deck?: boolean
  type: 'wall' | 'tree' | 'bollard' | 'rail' | 'prop'
}
export interface Hit { nx: number; nz: number; depth: number }
export function circleVsSolid(p: Point, radius: number, s: Solid): Hit | null {
  const dx = p.x - s.x, dz = p.z - s.z
  const hw = s.w * .5, hd = s.d * .5
  if (abs(dx) > radius + hw || abs(dz) > radius + hd) return null
  if (s.round) {
    const d = hypot(dx, dz)
    if (d >= radius + hw) return null
    return { nx: d ? dx / d : 1, nz: d ? dz / d : 0, depth: radius + hw - d }
  }
  const sx = dx - clamp(dx, -hw, hw), sz = dz - clamp(dz, -hd, hd)
  const d = hypot(sx, sz)
  if (d >= radius) return null
  if (d > 1e-6) return { nx: sx / d, nz: sz / d, depth: radius - d }
  if (hw - abs(dx) < hd - abs(dz)) return { nx: dx < 0 ? -1 : 1, nz: 0, depth: hw - abs(dx) + radius }
  return { nx: 0, nz: dz < 0 ? -1 : 1, depth: hd - abs(dz) + radius }
}

/** Return first intersection fraction on a finite segment, or 1 if clear. */
export function traceBox(a: Point, b: Point, s: Rect, pad = 0) {
  const hw = s.w * .5 + pad, hd = s.d * .5 + pad
  const dx = b.x - a.x, dz = b.z - a.z
  const x = a.x - s.x, z = a.z - s.z
  if (abs(dx) < 1e-8 && abs(x) > hw || abs(dz) < 1e-8 && abs(z) > hd) return 1
  const tx0 = (-hw - x) / (dx || 1e-12), tx1 = (hw - x) / (dx || 1e-12)
  const tz0 = (-hd - z) / (dz || 1e-12), tz1 = (hd - z) / (dz || 1e-12)
  const entry = max(0, min(tx0, tx1), min(tz0, tz1))
  const exit = min(1, max(tx0, tx1), max(tz0, tz1))
  return entry <= exit ? entry : 1
}

// Restrict a camera segment to the height of an overhead obstacle before
// testing the footprint. Keep standing and walking clearance underneath.
export function traceOverhang(a:Pos,b:Pos,roof:Rect&{low:number;high:number},r:number){
  const low=roof.low-r,high=roof.high+r
  if(max(a.y,b.y)<low||min(a.y,b.y)>high)return 1
  const t=a.y<low?(low-a.y)/(b.y-a.y):a.y>high?(high-a.y)/(b.y-a.y):0
  const start={x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)}
  const k=mix(t,1,traceBox(start,b,roof,r)),y=mix(a.y,b.y,k)
  return y>=low-.0001&&y<=high+.0001?k:1
}
