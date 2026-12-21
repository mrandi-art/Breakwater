export interface Point { x: number; z: number }
export interface Pos extends Point { y: number }
export interface Pose extends Point { h: number }
export type Rect = { x: number; z: number; w: number; d: number }

export const PI = Math.PI
export const TAU = PI * 2
export const DEG = PI / 180
export const { sin, cos, abs, min, max, sqrt, hypot, floor, ceil, round, sign } = Math
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const approach = (a: number, b: number, step: number) => a + clamp(b - a, -step, step)
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const damp = (a: number, b: number, rate: number, dt: number) => mix(a, b, 1 - Math.exp(-rate * dt))
export const sq = (n: number) => n * n
export const distSq = (a: Point, b: Point) => sq(a.x - b.x) + sq(a.z - b.z)
export const dist = (a: Point, b: Point) => sqrt(distSq(a, b))
export const mod = (n: number, m: number) => (n % m + m) % m
export const angle = (a: number) => mod(a + PI, TAU) - PI
export const mixAngle = (a: number, b: number, t: number) => a + angle(b - a) * t
export const dampAngle = (a: number, b: number, rate: number, dt: number) => a + damp(0, angle(b - a), rate, dt)
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export const dot = (a: Point, b: Point) => a.x * b.x + a.z * b.z
export const forward = (h: number) => ({ x: sin(h), z: -cos(h) })
export const right = (h: number) => ({ x: cos(h), z: sin(h) })
export const translate = (p: Point, h: number, f: number, r = 0): Point => ({
  x: p.x + sin(h) * f + cos(h) * r,
  z: p.z - cos(h) * f + sin(h) * r,
})
export const along = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) })
export function project(a: Point, b: Point, p: Point) {
  const dx = b.x - a.x, dz = b.z - a.z
  return clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))
}
export function nearestOn(a: Point, b: Point, p: Point) { return along(a, b, project(a, b, p)) }
export function inside(p: Point, rect: Rect, pad = 0) {
  return abs(p.x - rect.x) <= rect.w * .5 + pad && abs(p.z - rect.z) <= rect.d * .5 + pad
}

/** Reproducible, private streams so adding a prop never changes a traffic decision. */
export class Random {
  constructor(public state: number) {}
  next() {
    let x = this.state = (this.state + 0x6D2B79F5) | 0
    x = Math.imul(x ^ x >>> 15, x | 1)
    x ^= x + Math.imul(x ^ x >>> 7, x | 61)
    return ((x ^ x >>> 14) >>> 0) / 4294967296
  }
  range(a: number, b: number) { return mix(a, b, this.next()) }
  int(a: number, b: number) { return floor(this.range(a, b + 1)) }
  pick<T>(array: readonly T[]): T { return array[floor(this.next() * array.length)] }
  chance(p: number) { return this.next() < p }
  fork() { return new Random(this.int(1, 2147483646)) }
}
