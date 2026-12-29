import type { LandConfig } from '../config/stage.ts'
import { cos, sin } from './dmath.ts'
import type { Prop } from './props.ts'
import type { Terrain } from './terrain.ts'

export type Kind = 'torii' | 'lantern' | 'mirror' | 'teahouse' | 'vending' | 'lamp'
  | 'container' | 'stack' | 'crane' | 'mast' | 'barrier' | 'shed' | 'ship'
  | 'house' | 'cathedral' | 'head' | 'bush' | 'araucaria' | 'bunting' | 'kiosk' | 'sign'
/** Something that stands in one place in the world and no other. */
export interface Thing extends Prop {
  kind: Kind
  /** Nothing grows closer than this, metres. */
  room: number
  text?: readonly [string, string]
}
type Box = readonly [x: number, y: number, z: number, halfX: number, halfY: number, halfZ: number]

/** What a car can hit of each. The rest it drives past, under or never gets to. */
// Nothing thin stands just behind a rail: a car over the rail would be caught between the two.
export const solids: Partial<Record<Kind, readonly Box[]>> = {
  torii: [[7.6, 2.5, 0, 0.35, 3, 0.35], [-7.6, 2.5, 0, 0.35, 3, 0.35]],
  lantern: [[0, 0.9, 0, 0.35, 1, 0.35]],
  teahouse: [[0, 1.6, 0, 5, 2, 3.4]],
  vending: [[0, 0.9, 0, 1.15, 1, 0.45]],
  lamp: [[0, 1.5, 0, 0.12, 2, 0.12]],
  container: [[0, 1.3, 0, 1.22, 1.6, 6.1]],
  stack: [[0, 2.6, 0, 1.22, 3, 6.1]],
  mast: [[0, 2, 0, 0.6, 2.5, 0.6]],
  barrier: [[0, 0.5, 0, 0.3, 0.7, 3]],
  shed: [[0, 4, 0, 14, 5, 9]],
  house: [[0, 2.5, 0, 4.4, 4, 4]],
  cathedral: [[0, 6, 0, 8, 7, 10]],
  head: [[0, 1.4, 0, 1.5, 1.8, 1.5]],
  araucaria: [[0, 1.8, 0, 0.3, 2.2, 0.3]],
  kiosk: [[0, 1.5, 0, 2.6, 2, 2.6]],
  sign: [[0, 1.5, 0, 0.12, 2, 0.12]],
}

/** Decided once from the seed, like everything else that can be hit: the server puts the same things in the same places. */
export function placeThings(t: Terrain, land: LandConfig, r: () => number): Thing[] {
  const { road } = t
  const things: Thing[] = []
  /** `out` metres beyond the edge of the road, looking at it. */
  const beside = (kind: Kind, i: number, side: number, out: number, room: number, more: Partial<Thing> = {}) => {
    i = Math.max(0, Math.min(road.count - 1, Math.round(i)))
    const d = side * (road.half[i] + out)
    const x = road.x[i] + cos(road.yaw[i]) * d
    const z = road.z[i] - sin(road.yaw[i]) * d
    // Another leg of the road may pass here.
    if (t.sample(t.edge, x, z) < Math.min(out, 25) - 1) return false
    if (t.lake && Math.sqrt((x - t.lake.x) * (x - t.lake.x) + (z - t.lake.z) * (z - t.lake.z)) < t.lake.radius + room * 0.6) return false
    things.push({ kind, x, y: t.heightAt(x, z), z, yaw: road.yaw[i] - (side * Math.PI) / 2, scale: 1, tone: r(), room, ...more })
    return true
  }
  const over = (kind: Kind, i: number) => things.push({ kind, x: road.x[i], y: road.y[i], z: road.z[i], yaw: road.yaw[i], scale: 1, tone: r(), room: 11 })
  /** A rail begins or ends here, and a post beside it would make a trap of the two. */
  const railed = (i: number) => Array.from({ length: 25 }, (_, n) => road.curvature[Math.max(0, Math.min(road.count - 1, i + n - 12))]).some((k) => Math.abs(k) > 1 / 95)
  const at = (share: number) => Math.round(share * (road.count - 1))

  if (land.kind === 'port') return placePort(t, r)

  for (const [share, side, ...text] of land.signs ?? []) {
    const i = at(share)
    // Facing whoever arrives, not the road.
    beside('sign', i, side, 3.4, 5, { yaw: road.yaw[i] + Math.PI, text })
  }
  if (land.kind === 'japan') {
    for (const share of land.torii ?? []) {
      const i = at(share)
      over('torii', i)
      for (const n of [5, 9, 13, 17]) for (const side of [1, -1]) beside('lantern', i + n, side, 2.4, 3)
    }
    beside('teahouse', 34, 1, 10, 14)
    beside('vending', 43, 1, 4.2, 3)
    beside('vending', 45, 1, 4.2, 3)
    beside('vending', road.count - 40, -1, 4, 4)
    // A round mirror where the road goes back on itself.
    for (let i = road.from + 10; i < road.count - 10; i++) {
      const k = road.curvature[i]
      if (Math.abs(k) < 1 / 26) continue
      let j = i
      while (Math.abs(road.curvature[j]) > 1 / 26) j++
      beside('mirror', (i + j) / 2, -Math.sign(k), 2.3, 3)
      beside('lamp', (i + j) / 2 + 5, -Math.sign(k), 7.5, 3)
      i = j
    }
    for (let i = 20, n = 0; i < road.count - 10; i += land.lamps ?? 40, n++) if (!railed(i)) beside('lamp', i, n % 2 ? 1 : -1, 2.6, 3)
  }
  if (land.kind === 'xalapa') {
    const [from, to] = land.town!.map(at)
    // The cathedral has one tower. The other one was never built.
    beside('cathedral', 38, 1, 19, 20)
    beside('kiosk', 56, -1, 11, 7)
    for (const i of [47, 65]) beside('araucaria', i, -1, 6, 5)
    beside('head', 30, -1, 5.5, 5)
    for (const side of [1, -1])
      for (let i = from + 4; i < to; i += 5) {
        const plaza = side === 1 ? i > 26 && i < 51 : i > 26 && i < 70
        // On the inside of a corner a house would stand in the view.
        const bend = Math.max(...[-6, -2, 2, 6].map((n) => Math.abs(road.curvature[Math.max(0, i + n)])))
        if (plaza || bend > 1 / 70 || r() < 0.06) continue
        const out = 7 + r() * 0.8
        const [x, z] = [road.x[i] + cos(road.yaw[i]) * side * (road.half[i] + out), road.z[i] - sin(road.yaw[i]) * side * (road.half[i] + out)]
        if (things.every((p) => p.kind !== 'house' || (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) > 80)) beside('house', i, side, out, 9)
      }
    for (let i = from + 24; i < to - 8; i += 13) if (Math.abs(road.curvature[i]) < 1 / 200) over('bunting', i)
    for (let i = from + 14, n = 0; i < to + 80; i += 18, n++) if (!railed(i)) beside('lamp', i, n % 2 ? 1 : -1, 2, 2)
    // Coffee grows in rows, in the shade.
    for (let i = at(0.7); i < at(0.97); i += 2)
      for (const side of [1, -1]) for (const row of [6.5, 9.5, 12.5, 15.5, 18.5]) if (r() < 0.93) beside('bush', i, side, row, 1.2, { scale: 0.85 + r() * 0.4 })
  }
  return things
}

/** Walls of steel round the yard, a few boxes inside it, and what a port has behind them. */
function placePort(t: Terrain, r: () => number): Thing[] {
  const { arena, road } = t
  const { x: cx, z: cz, radius, zones } = arena!
  const things: Thing[] = []
  const put = (kind: Kind, x: number, z: number, yaw: number, more: Partial<Thing> = {}) => void things.push({ kind, x, y: Math.max(t.heightAt(x, z), 0), z, yaw, scale: 1, tone: r(), room: 0, ...more })
  const LONG = 12.6
  const ring = radius + 3
  const n = Math.floor((2 * Math.PI * ring) / LONG)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI
    const [x, z] = [cx + sin(a) * ring, cz + cos(a) * ring]
    // The way in.
    if (z < cz && Math.abs(x) < 11) continue
    // Towards the water there is only a low wall, so that one sees it.
    if (sin(a) > 0.55) for (const e of [-1, 1]) put('barrier', x + cos(a) * e * 3.15, z - sin(a) * e * 3.15, a + Math.PI / 2)
    else put(r() < 0.72 ? 'stack' : 'container', x, z, a + Math.PI / 2)
  }
  // Along the way in, both sides, from behind the start.
  for (let z = road.z[0] - 6; z < cz - radius + 4; z += LONG) for (const side of [1, -1]) put(r() < 0.5 ? 'stack' : 'container', side * 10.5, z, 0)
  for (const x of [-8, 0, 8]) put('barrier', x, road.z[0] - 14, Math.PI / 2)
  // Boxes in the yard, between the zones, never in one, and never straight ahead of whoever arrives.
  for (const [x, z, yaw, two] of [[22, 2, 0.5, 1], [-22, 4, -0.4, 0], [20, 50, 1.2, 0], [-20, 52, 1.9, 1], [25, -57, 2.4, 0], [-26, -58, 0.7, 1]] as const) {
    if (zones.every(([a, b]) => (a - x) * (a - x) + (b - z) * (b - z) > 17 * 17)) put(two ? 'stack' : 'container', cx + x, cz + z, yaw)
  }
  for (const a of [0.35, 1.35, 2.35, 3.95, 5.0, 5.9]) put('mast', cx + sin(a) * (radius + 9), cz + cos(a) * (radius + 9), a + Math.PI)
  for (const z of [-48, 6, 58]) put('crane', cx + radius + 22, cz + z, 0)
  put('ship', cx + radius + 72, cz + 10, 0, { y: t.sea!.level })
  for (const z of [-30, 24]) put('shed', cx - radius - 24, cz + z, Math.PI / 2)
  return things
}
