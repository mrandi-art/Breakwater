import { abs, along, bearing, clamp, dist, distSq, max, nearestOn, PI, project, translate } from '../core/math'
import type { Point, Rect } from '../core/math'
import {onPier} from './pier'
import { Grid } from './spatial'

// Grid for two islands, with links only at causeways. Each section is also a pair of directed lanes.
export const AVES = [0, 90, 188, 296, 393, 591, 696, 804, 916, 1020]
export const STS = [-532, -418, -313, -215, -90, 37, 161, 270, 376, 484, 601]
export const EAST = 5
export const BRIDGES = [1, 5, 9]
const avenueNames = ['Mirage Drive','Cypress Avenue','Tamarind Road','Vista Boulevard','Skipper Quay','Southbank','Helix Avenue','Luma Street','Foundry Road','Crown Parkway']
const streetNames = ['Point Road','North Causeway','Lido Street','Sunrise Boulevard','Museum Way','Sol Causeway','Lantern Street','King Street','Dean Road','Channel Pass','Port Road']
export const HALF = 8
// Metres from the centre of a signalised intersection. The transverse
// stripes straddle the curb line. Leave a clear strip before the stop bar.
export const crossing = {
  center: HALF, width: 1.72, bar: HALF + 1.12, thickness: .30,
  queue: HALF + 4, clearance: .31, exit: 19,
} as const
export const LANE = 2.55
export const PARK = 6.35
export const START = { x: LANE, z: 120, h: 0 }
export interface Junction extends Point {
  id: number
  i: number
  j: number
  roads: Road[]
  signal: boolean
}
export interface Road extends Rect {
  id: number
  a: Junction
  b: Junction
  h: number
  len: number
  name: string
  bridge: boolean
  vertical: boolean
}
export interface StreetPosition extends Point { road: Road; t: number; distance: number }

export function other(r: Road, from: Junction) { return r.a === from ? r.b : r.a }
export function lanePose(r: Road, reverse: boolean, s: number, side = LANE) {
  const h = reverse ? r.h + PI : r.h
  return { ...translate(reverse ? r.b : r.a, h, s, side), h }
}
export function signal(j: Junction, vertical: boolean, time: number) {
  if (!j.signal) return 'green'
  const phase = (time + j.i * 3 + j.j * 5 + (vertical ? 0 : 12)) % 24
  return phase < 9.5 ? 'green' : phase < 11 ? 'amber' : 'red'
}

export class StreetGraph {
  roads: Road[] = []
  nodes: Junction[] = []
  grid = new Grid<Road>(64)
  constructor() {
    for (let i = 0; i < AVES.length; i++) for (let j = 0; j < STS.length; j++) {
      const cross = i > 0 && i < AVES.length - 1 && j > 0 && j < STS.length - 1 && (i !== EAST - 1 && i !== EAST || BRIDGES.includes(j))
      const signal = j === 5 || cross && (i === 2 || i === 7 || BRIDGES.includes(j) || (i + j) % 3 === 0)
      const node: Junction = { id: this.nodes.length, i, j, x: AVES[i], z: STS[j], roads: [], signal }
      this.nodes.push(node)
      if (i && (i !== EAST || BRIDGES.includes(j))) this.link(this.get(i - 1, j), node, streetNames[j], i === EAST)
      if (j) this.link(this.get(i, j - 1), node, avenueNames[i], false)
    }
  }
  get(i: number, j: number) { return this.nodes[i * STS.length + j] }
  private link(a: Junction, b: Junction, name: string, bridge: boolean) {
    const road: Road = {
      id: this.roads.length, a, b, h: bearing(a, b), name, len: dist(a, b),
      w: abs(a.x - b.x) + 2 * HALF, d: abs(a.z - b.z) + 2 * HALF,
      x: (a.x + b.x) * .5, z: (a.z + b.z) * .5, bridge, vertical: a.x === b.x,
    }
    a.roads.push(road)
    b.roads.push(road)
    this.roads.push(road)
    this.grid.add(road)
  }
  nearest(p: Point): StreetPosition {
    let distance = Infinity, road = this.roads[0]
    for (const r of this.roads) {
      const dx = max(0, abs(r.x - p.x) - r.w * .5 + HALF)
      const dz = max(0, abs(r.z - p.z) - r.d * .5 + HALF)
      const d = dx * dx + dz * dz
      if (d < distance) { distance = d; road = r }
    }
    const t = project(road.a, road.b, p)
    return { ...along(road.a, road.b, t), distance: Math.sqrt(distance), road, t }
  }
  roadAt(p: Point, extra = 0) {
    for (const r of this.grid.at(p)) if (abs(r.x - p.x) < r.w * .5 + extra && abs(r.z - p.z) < r.d * .5 + extra) return r
  }
  /** Dijkstra with two temporary nodes at the points projected onto their streets. */
  path(from: Point, to: Point): Point[] {
    const s = this.nearest(from), t = this.nearest(to)
    const points: Point[] = [{ x: from.x, z: from.z }, {x:s.x,z:s.z}]
    if (s.road !== t.road) {
      const score = new Float64Array(this.nodes.length).fill(Infinity)
      const parent = new Int32Array(this.nodes.length).fill(-1)
      const open = new Set([s.road.a, s.road.b])
      for (const n of open) score[n.id] = dist(n, s)
      let best = Infinity, end = -1
      while (open.size) {
        let top: Junction | undefined
        for (const n of open) if (!top || score[n.id] < score[top.id]) top = n
        if (!top || score[top.id] >= best) break
        open.delete(top)
        if (top === t.road.a || top === t.road.b) {
          const result = score[top.id] + dist(top, t)
          if (result < best) { best = result; end = top.id }
        }
        for (const r of top.roads) {
          const n = other(r, top), cost = score[top.id] + r.len
          if (cost >= score[n.id]) continue
          score[n.id] = cost
          parent[n.id] = top.id
          open.add(n)
        }
      }
      const ps: Point[] = []
      while (end >= 0) {
        const n = this.nodes[end]
        ps.push({x:n.x,z:n.z})
        end = parent[end]
      }
      points.push(...ps.reverse())
    }
    points.push({x:t.x,z:t.z}, {x:to.x,z:to.z})
    return points.filter((p, i) => i === points.length - 1 || distSq(p, points[i + 1]) > .025)
  }
}
export function pathLength(points: Point[]) {
  let length = 0
  for (let i = 1; i < points.length; i++) length += dist(points[i - 1], points[i])
  return length
}
export function pathPoint(points: Point[], metres: number) {
  for (let i = 1; i < points.length; i++) {
    const span = dist(points[i-1], points[i])
    if (metres < span) return along(points[i-1], points[i], clamp(metres / span))
    metres -= span
  }
  return points[points.length - 1]
}
export function remainingRoute(points: Point[], p: Point) {
  if (points.length < 2) return { distance: points.length ? dist(p, points[0]) : Infinity, points }
  let nearest = Infinity, index = 1, q = points[0]
  for (let i = 1; i < points.length; i++) {
    const hit = nearestOn(points[i-1], points[i], p)
    if (distSq(p, hit) < nearest) { nearest = distSq(p, hit); index = i; q = hit }
  }
  return {distance: Math.sqrt(nearest), points: [q,...points.slice(index)]}
}
export const WEST_SHORE = -79
export const NORTH_SHORE = STS[0] - 43
export const SOUTH_SHORE = STS.at(-1)! + 48
export const CHANNEL_W = AVES[EAST - 1] + 24
export const CHANNEL_E = AVES[EAST] - 24
export const EAST_SHORE = AVES.at(-1)! + 42
export function inCanal(p: Point) { return p.x > CHANNEL_W && p.x < CHANNEL_E }
export function onBridge(p: Point, margin = 0) {
  return inCanal(p) && BRIDGES.some(j => abs(p.z - STS[j]) < HALF + 2 + margin)
}
export function openWater(p: Point) {
  return (p.x < WEST_SHORE && !onPier(p)) || p.x > EAST_SHORE || p.z < NORTH_SHORE || p.z > SOUTH_SHORE || inCanal(p) && !onBridge(p)
}
export function district(p: Point) {
  if (onPier(p)) return 'Lido Pier'
  if (p.x < -26) return 'Pearl Beach'
  if (inCanal(p)) return 'The Cut'
  if (p.x < CHANNEL_W) {
    if (p.z < -313) return 'North Point'
    if (p.z > 376) return 'Mariner’s End'
    if (p.x < 91) return 'Playa Sol'
    return p.x < 270 ? 'The Palms' : 'Skipper Quay'
  }
  if (p.z > 270) return 'Port Flores'
  if (p.z < -215) return 'Highland'
  return p.x > 884 ? 'Foundry' : 'Downtown'
}
