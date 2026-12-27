import { WALL_LEFT, WALL_RIGHT } from '../config/highway.ts'
import { lift } from '../render/highway-land.ts'
import type { HighwayPath } from '../sim/highway-path.ts'
import type { Props } from '../sim/props.ts'
import type { Run } from '../sim/run.ts'
import type { Terrain } from '../sim/terrain.ts'
import type { Point, Track } from './track.ts'

/** What stands around the car, as far as somebody with a camera cares. */
export interface FilmSet {
  readonly highway: boolean
  /** Height of the ground there. `t`: about when, for a road that is only known around the car. */
  ground(x: number, z: number, t: number): number
  /** Can a camera be here, with this much air around it? */
  free(p: Point, t: number, room: number): boolean
  /** Is there nothing between the two? */
  sees(a: Point, b: Point): boolean
  /** Places to put a tripod for a car that comes by at tick `t`. */
  tripods(t: number): (Point & { side: number; off: number })[]
}

/** Metres between the places that are looked at along a line of sight. */
const STRIDE = 1.2
const CELL = 8
/** Upright and round: near enough for anything that can stand in the way. */
interface Thing { x: number; z: number; r: number; low: number; high: number }

class Country implements FilmSet {
  readonly highway = false
  private land: Terrain
  private track: Track
  private cells = new Map<number, Thing[]>()

  constructor(land: Terrain, props: Props, track: Track) {
    this.land = land
    this.track = track
    const put = (x: number, y: number, z: number, r: number, low: number, high: number) => {
      const thing = { x, z, r, low: y + low, high: y + high }
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const key = i * 65536 + j
        const list = this.cells.get(key)
        if (list) list.push(thing)
        else this.cells.set(key, [thing])
      }
    }
    // Crowns only. Between trunks one can see, and a trunk going by is half the fun.
    const [r, low, high] = land.wild ? [0.9, 0, 3.8] : land.sea ? [2.4, 3.8, 6] : land.woods || (land.circuit?.trees ?? 0) >= 2 ? [1.9, 3.4, 12.2] : [1.4, 0.9, 5.6]
    for (const p of props.trees) put(p.x, p.y, p.z, r * p.scale, low * p.scale, high * p.scale)
    for (const p of props.rocks) put(p.x, p.y, p.z, p.scale * 1.1, -1, p.scale * 0.85)
    for (const p of props.huts) put(p.x, p.y, p.z, 4.2, -1, 5.2)
    for (const p of props.barrels) put(p.x, p.y, p.z, p.scale, 0, p.scale * 2)
    for (const p of props.chevrons) put(p.x, p.y, p.z, 0.75 * p.scale, 0.9 * p.scale, 1.9 * p.scale)
    // The banner over the line hangs in the way of anything that flies.
    for (const g of props.gates) if (g.kind !== 'check') for (let k = -g.half; k <= g.half; k += 1) put(g.x + Math.cos(g.yaw) * k, Math.max(g.leftY, g.rightY), g.z - Math.sin(g.yaw) * k, 0.7, 4.3, 6)
    for (const p of props.rails) put(p.x, p.y, p.z, p.length / 2, 0.2, 0.95)
  }
  ground(x: number, z: number) {
    return Math.max(this.land.heightAt(x, z), this.land.sea?.level ?? -Infinity)
  }
  private hit(x: number, y: number, z: number, room = 0) {
    const list = this.cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL))
    return !!list?.some((t) => y > t.low - room && y < t.high + room && (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + room) ** 2)
  }
  free(p: Point, _t: number, room: number) {
    return p.y > this.ground(p.x, p.z) + 0.2 && !this.hit(p.x, p.y, p.z, room)
  }
  sees(a: Point, b: Point) {
    const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z]
    const n = Math.ceil(Math.hypot(dx, dy, dz) / STRIDE)
    for (let i = 1; i < n; i++) {
      const [x, y, z] = [a.x + (dx * i) / n, a.y + (dy * i) / n, a.z + (dz * i) / n]
      if (y < this.land.heightAt(x, z) || this.hit(x, y, z)) return false
    }
    return true
  }
  tripods(t: number) {
    const out: (Point & { side: number; off: number })[] = []
    const h = this.track.heading(t)
    const p = this.track.at(t)
    for (const side of [1, -1]) for (const off of [3.6, 5.5, 8.5, 12]) for (const on of [-7, 0, 8]) for (const up of [0.55, 1.5, 3]) {
      const x = p.x + Math.cos(h) * side * off + Math.sin(h) * on
      const z = p.z - Math.sin(h) * side * off + Math.cos(h) * on
      out.push({ x, y: this.ground(x, z) + up, z, side, off })
    }
    return out
  }
}

class Motorway implements FilmSet {
  readonly highway = true
  private path: HighwayPath
  private track: Track
  constructor(path: HighwayPath, track: Track) {
    this.path = path
    this.track = track
  }
  ground(_x: number, _z: number, t: number) {
    return lift(this.track.along(t))
  }
  /** Between the barriers: beyond them the road is only painted from one side. */
  free(p: Point, t: number) {
    const { lateral } = this.path.locate(p.x, p.z, this.track.along(t))
    return lateral < WALL_LEFT - 0.35 && lateral > WALL_RIGHT + 0.35
  }
  sees() {
    return true
  }
  /** Behind the steel on the right, or on top of the concrete on the left: nobody drives there. */
  tripods(t: number) {
    const s = this.track.along(t)
    const mine = this.track.lateral(t)
    return [[WALL_RIGHT + 0.45, 1], [WALL_RIGHT + 0.45, 2.6], [WALL_LEFT - 0.2, 1.35], [WALL_LEFT - 0.2, 2.8]].flatMap(([lateral, up]) => [0, 10].map((on) => {
      const p = this.path.at(s + on, lateral)
      return { x: p.x, y: lift(s + on) + up, z: p.z, side: Math.sign(lateral - mine), off: Math.abs(lateral - mine) }
    }))
  }
}

export const filmSet = (run: Run, track: Track): FilmSet => (run.terrain ? new Country(run.terrain, run.props, track) : new Motorway(run.path, track))
