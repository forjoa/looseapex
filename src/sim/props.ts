import type RAPIER from '@dimforge/rapier3d-compat'
import type { StageConfig } from '../config/stage.ts'
import { GROUP_CAR, GROUP_PROP, groups, type Rapier } from './ground.ts'
import type { Terrain } from './terrain.ts'
import { CELL } from './terrain.ts'
import { rng, smoothstep } from './util.ts'
import { placeThings, solids, type Thing } from './things.ts'
import { atan2, cos, hypot, sin } from './dmath.ts'

export interface Prop {
  x: number
  y: number
  z: number
  yaw: number
  scale: number
  /** Per-prop random for tint and shape, 0..1. */
  tone: number
}
export interface Tree extends Prop { frost: number }
export interface Rail extends Prop { pitch: number; length: number }
export interface Chevron extends Prop { left: boolean }
export interface GateProp { x: number; y: number; z: number; yaw: number; half: number; kind: 'start' | 'check' | 'finish'; leftY: number; rightY: number }

export interface Props {
  trees: Tree[]
  rocks: (Prop & { snowy: boolean })[]
  rails: Rail[]
  chevrons: Chevron[]
  poles: Prop[]
  huts: Prop[]
  gates: GateProp[]
  barrels: Prop[]
  things: Thing[]
}

/** Decide where everything stands. Deterministic: same seed, same mountain. */
export function placeProps(t: Terrain, stage: StageConfig): Props {
  const r = rng(stage.seed * 7919)
  const { road } = t
  const props: Props = { trees: [], rocks: [], rails: [], chevrons: [], poles: [], huts: [], gates: [], barrels: [], things: [] }

  // Gates first: nothing may stand in them.
  road.gates.forEach((g, i) => {
    if (stage.cruise) return
    // A circuit has a banner over the line and nothing else in the way.
    if (t.circuit && i > 0 && (road.lap || i < road.gates.length - 1)) return
    const p = t.poseAt(g)
    const half = t.gateHalf(g) + (t.circuit ? 2 : 0)
    const lx = p.x + cos(p.yaw) * half
    const lz = p.z - sin(p.yaw) * half
    const rx = p.x - cos(p.yaw) * half
    const rz = p.z + sin(p.yaw) * half
    props.gates.push({
      ...p, half,
      kind: i === 0 ? 'start' : i === road.gates.length - 1 ? 'finish' : 'check',
      leftY: t.heightAt(lx, lz), rightY: t.heightAt(rx, rz),
    })
  })

  if (stage.arena)
    for (const [dx, dz] of stage.arena.zones) {
      const [x, z] = [stage.arena.x + dx, stage.arena.z + dz]
      props.barrels.push({ x, y: t.heightAt(x, z), z, yaw: 0, scale: stage.arena.barrel, tone: r() })
    }

  // Beside-the-road point: side +1 is left.
  const beside = (i: number, side: number, out: number) => {
    const d = side * (road.half[i] + out)
    const x = road.x[i] + cos(road.yaw[i]) * d
    const z = road.z[i] - sin(road.yaw[i]) * d
    return { x, z, y: t.heightAt(x, z) }
  }

  if (stage.land?.kind === 'port') {
    props.things = placeThings(t, stage.land, r)
    return props
  }
  if (stage.wild) return placeWild(t, props, r)
  if (t.circuit) return placeCircuit(t, props, r, t.circuit.trees)
  if (stage.woods) return placeWoods(t, props, r, stage.woods.room)

  /** Of a loop only the lap: its two ends lie on the same ground. */
  const last = road.lap ? road.to : road.count - 1
  // Rails on the outside of tight corners, chevrons behind them as the braking reference.
  // By the sea every right-hander has a wall on the water side. On the left ones, cutting is at your own risk.
  const walled = (k: number) => Math.abs(k) > 1 / 52 || (t.sea !== null && k < -1 / 260) || (stage.land?.kind === 'japan' && Math.abs(k) > 1 / 90)
  for (let i = road.from + 6; i < last - 7; i += 2) {
    const k = road.curvature[i]
    const outside = -Math.sign(k)
    if (walled(k)) {
      const a = beside(i, outside, 1.5)
      const b = beside(i + 2, outside, 1.5)
      const dx = b.x - a.x
      const dz = b.z - a.z
      const length = hypot(dx, dz)
      props.rails.push({
        x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2,
        yaw: atan2(dx, dz), pitch: -atan2(b.y - a.y, length), length, scale: 1, tone: r(),
      })
    }
    if (Math.abs(k) > (t.sea ? 1 / 140 : 1 / 70) && i % 8 === 6) {
      const p = beside(i, outside, 2.6)
      props.chevrons.push({ ...p, yaw: road.yaw[i], scale: 1, tone: r(), left: k > 0 })
    }
  }
  // Marker poles along both edges: they give speed something to be measured against.
  for (let i = road.from + 4; i < last - 3; i += road.surface[i] === 'snow' ? 8 : 12)
    for (const side of [1, -1]) if (!t.inTown(i)) props.poles.push({ ...beside(i, side, 0.9), yaw: road.yaw[i], scale: road.surface[i] === 'snow' ? 1.7 : 1, tone: r() })

  const clearOfGates = (x: number, z: number) => props.gates.every((g) => near(g, x, z) > (g.half + 4) * (g.half + 4))
  const slope = (x: number, z: number) => hypot(t.heightAt(x + 1.5, z) - t.heightAt(x - 1.5, z), t.heightAt(x, z + 1.5) - t.heightAt(x, z - 1.5)) / 3

  // A handful of shepherd huts by the lower road, or white houses facing the water.
  const shepherds = [[34, 1, 13], [88, -1, 15], [132, 1, 14], [318, -1, 14], [690, 1, 16]] as const
  if (stage.land) props.things = placeThings(t, stage.land, r)
  const spots = stage.land ? [] : t.sea ? t.sea.houses.map((s, n) => [Math.round(s * road.count), -1, 14 + (n % 3) * 5] as const) : shepherds
  for (const [i, side, out] of spots) {
    if (i >= road.count) continue
    const p = beside(i, side, out)
    // On other routes this spot can belong to another leg of the road.
    if (t.sample(t.edge, p.x, p.z) < 8) continue
    props.huts.push({ ...p, y: p.y - 0.4, yaw: road.yaw[i] + side * 0.25, scale: 1, tone: r() })
  }
  const clearOfHuts = (x: number, z: number) => props.huts.every((h) => near(h, x, z) > 81) && props.things.every((h) => near(h, x, z) > h.room * h.room) && (!t.lake || near(t.lake, x, z) > (t.lake.radius + 5) * (t.lake.radius + 5))

  const width = t.nx * CELL
  const depth = t.nz * CELL
  const verge: { x: number; z: number }[] = []
  const thick = stage.land?.trees ?? 1
  for (let n = 0; n < 9000 * thick; n++) {
    const x = t.x0 + r() * width
    const z = t.z0 + r() * depth
    const [a, b, tone] = [r(), r(), r()]
    if (!clearOfGates(x, z) || !clearOfHuts(x, z)) continue
    const edge = t.sample(t.edge, x, z)
    const snow = t.sample(t.snow, x, z)
    const forest = t.noise.fbm(x / 60 + 40, z / 60 + 11, 2)
    // Keep run-off space, more of it on the outside of corners where people arrive too fast.
    const hit = t.locate(x, z)
    let room = thick > 1 ? 5.5 : 7
    if (hit) {
      const k = t.at(road.curvature, hit.index)
      if (Math.abs(k) > 1 / 90 && Math.sign(hit.lateral) !== Math.sign(k)) room = 12
    }
    if (edge < room) continue
    const steep = slope(x, z)
    const y = t.heightAt(x, z)
    if (t.sea && y < t.sea.level + 3) continue
    if (a < 0.13 && steep < 1.2) {
      const scale = 0.5 + b * b * 2.4
      props.rocks.push({ x, y: y - scale * 0.25, z, yaw: tone * 6.28, scale, tone, snowy: snow > 0.55 })
    } else if (steep < 0.85 && forest + smoothstep(26, 8, edge) * 0.16 - snow * 0.22 > a * 0.75 - (thick > 1 ? 0.42 : 0.22)) {
      // Where a car can end up among them there is always a way out.
      if (thick > 1 && edge < 16) {
        if (verge.some((p) => near(p, x, z) < 30)) continue
        verge.push({ x, z })
      }
      props.trees.push({ x, y: y - 0.25, z, yaw: b * 6.28, scale: 0.75 + tone * 0.75, tone: b, frost: snow })
    }
  }
  return props
}

/** Open country: markers at the edges, boulders to steer round, cacti beyond. */
function placeWild(t: Terrain, props: Props, r: () => number): Props {
  const { road } = t
  const at = (i: number, d: number) => {
    const x = road.x[i] + cos(road.yaw[i]) * d
    const z = road.z[i] - sin(road.yaw[i]) * d
    return { x, z, y: t.heightAt(x, z) }
  }
  const clearOfGates = (x: number, z: number, room: number) => props.gates.every((g) => near(g, x, z) > room * room)
  const alone = (x: number, z: number, room: number) => props.rocks.every((p) => near(p, x, z) > room * room)
  for (let i = 4; i < road.count - 4; i += 12)
    for (const side of [1, -1]) props.poles.push({ ...at(i, side * (road.half[i] + 0.9)), yaw: road.yaw[i], scale: 1.7, tone: r() })
  for (let i = 6; i < road.count - 8; i++) {
    const k = road.curvature[i]
    if (Math.abs(k) > 1 / 85 && i % 10 === 6) props.chevrons.push({ ...at(i, -Math.sign(k) * (road.half[i] + 1.5)), yaw: road.yaw[i], scale: 1.3, tone: r(), left: k > 0 })
  }
  // The middle always goes through. Whoever wants the short way round has to look.
  for (let i = 40; i < road.count - 50; i += 9) {
    const [side, out, size, tone] = [r() < 0.5 ? 1 : -1, r(), r(), r()]
    const p = at(i, side * (5.5 + out * (road.half[i] - 5)))
    if (!clearOfGates(p.x, p.z, 26)) continue
    const scale = 0.7 + size * size * 1.3
    props.rocks.push({ ...p, y: p.y - scale * 0.2, yaw: tone * 6.28, scale, tone, snowy: false })
  }
  for (let n = 0; n < 5200; n++) {
    const x = t.x0 + r() * t.nx * CELL
    const z = t.z0 + r() * t.nz * CELL
    const [a, b, tone] = [r(), r(), r()]
    const edge = t.sample(t.edge, x, z)
    if (edge < 2.5 || !clearOfGates(x, z, 18)) continue
    const steep = hypot(t.heightAt(x + 1.5, z) - t.heightAt(x - 1.5, z), t.heightAt(x, z + 1.5) - t.heightAt(x, z - 1.5)) / 3
    const y = t.heightAt(x, z)
    if (a < 0.3 && steep < 1.1) {
      const scale = 0.5 + b * b * 2.6
      if (alone(x, z, 2)) props.rocks.push({ x, y: y - scale * 0.25, z, yaw: tone * 6.28, scale, tone, snowy: false })
    } else if (a > 0.5 && steep < 0.5) props.trees.push({ x, y: y - 0.2, z, yaw: b * 6.28, scale: 0.7 + tone * 0.7, tone: b, frost: 0 })
  }
  return props
}

/** Boards before the corners, a rail beyond the run-off, trees behind it. */
function placeCircuit(t: Terrain, props: Props, r: () => number, trees: number): Props {
  const { road } = t
  const at = (i: number, d: number) => {
    const x = road.x[i] + cos(road.yaw[i]) * d
    const z = road.z[i] - sin(road.yaw[i]) * d
    return { x, z, y: t.heightAt(x, z) }
  }
  // Deep in the woods nobody cleared a run-off.
  const deep = trees >= 2
  const RAIL = deep ? 7 : 14
  for (let i = road.from + 2; i < road.to - 4; i += 3)
    for (const side of [1, -1]) {
      // On the inside of a corner it would only stand in the view.
      const near = Math.max(...[-8, 0, 8].map((n) => road.curvature[Math.min(Math.max(i + n, 0), road.count - 1)] * side))
      if (near > 1 / 200) continue
      const [a, b] = [at(i, side * (road.half[i] + RAIL)), at(i + 3, side * (road.half[i + 3] + RAIL))]
      if (Math.min(t.sample(t.edge, a.x, a.z), t.sample(t.edge, b.x, b.z)) < RAIL - 1) continue
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const length = hypot(dx, dz)
      props.rails.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, yaw: atan2(dx, dz), pitch: -atan2(b.y - a.y, length), length, scale: 1, tone: r() })
    }
  for (let i = road.from + 60; i < road.to - 8; i++) {
    const k = road.curvature[i]
    if (Math.abs(k) < 1 / 60) continue
    const outside = -Math.sign(k)
    // Three, two, one: the same distances before every corner that needs brakes.
    for (const n of [1, 2, 3]) {
      const j = i - 8 - n * 14
      const p = at(j, outside * (road.half[j] + 3.5))
      if (Math.abs(road.curvature[j]) < 1 / 150 && t.sample(t.edge, p.x, p.z) > 3) props.poles.push({ ...p, yaw: road.yaw[j], scale: 0.9 + n * 0.45, tone: r() })
    }
    for (; i < road.to - 8 && Math.sign(road.curvature[i]) === -outside && Math.abs(road.curvature[i]) > 1 / 90; i++)
      if (i % 5 === 0) {
        const p = at(i, outside * (road.half[i] + RAIL - 1.5))
        if (t.sample(t.edge, p.x, p.z) > RAIL - 3) props.chevrons.push({ ...p, yaw: road.yaw[i], scale: 1, tone: r(), left: k > 0 })
      }
  }
  for (let i = road.from; deep && i < road.to; i++)
    for (const side of [1, -1]) {
      const [a, b, tone] = [r(), r(), r()]
      const p = at(i, side * (road.half[i] + RAIL + 2.5 + a * 13))
      if (t.sample(t.edge, p.x, p.z) > RAIL + 2) props.trees.push({ ...p, y: p.y - 0.3, yaw: b * 6.28, scale: 0.9 + tone * 0.7, tone: b, frost: 0 })
    }
  for (let n = 0; n < 9000 * trees; n++) {
    const x = t.x0 + r() * t.nx * CELL
    const z = t.z0 + r() * t.nz * CELL
    const [a, b, tone] = [r(), r(), r()]
    if (t.sample(t.edge, x, z) < RAIL + 4) continue
    const y = t.heightAt(x, z)
    const steep = hypot(t.heightAt(x + 1.5, z) - t.heightAt(x - 1.5, z), t.heightAt(x, z + 1.5) - t.heightAt(x, z - 1.5)) / 3
    if (a < 0.05 && steep < 1.2) {
      const scale = 0.5 + b * b * 2
      props.rocks.push({ x, y: y - scale * 0.25, z, yaw: tone * 6.28, scale, tone, snowy: false })
    } else if (steep < 0.85 && t.noise.fbm(x / 60 + 40, z / 60 + 11, 2) + trees * 0.22 > a * 0.75 - 0.1) props.trees.push({ x, y: y - 0.25, z, yaw: b * 6.28, scale: 0.8 + tone * 0.8, tone: b, frost: 0 })
  }
  return props
}

/** A wall of trees on both sides. Corners get a little more room where people arrive too fast. */
function placeWoods(t: Terrain, props: Props, r: () => number, room: number): Props {
  const { road } = t
  const white = t.weather === 'snow'
  const at = (i: number, d: number) => {
    const x = road.x[i] + cos(road.yaw[i]) * d
    const z = road.z[i] - sin(road.yaw[i]) * d
    return { x, z, y: t.heightAt(x, z) }
  }
  const clearOfGates = (x: number, z: number) => props.gates.every((g) => near(g, x, z) > (g.half + 1.5) * (g.half + 1.5))
  const last = road.lap ? road.to : road.count - 1
  for (let i = road.from + 4; i < last - 3; i += 12)
    for (const side of [1, -1]) props.poles.push({ ...at(i, side * (road.half[i] + 0.9)), yaw: road.yaw[i], scale: 1, tone: r() })
  for (let i = road.from + 6; i < last - 7; i++) {
    const k = road.curvature[i]
    if (Math.abs(k) > 1 / 50 && i % 7 === 6) props.chevrons.push({ ...at(i, -Math.sign(k) * (road.half[i] + 2)), yaw: road.yaw[i], scale: 1, tone: r(), left: k > 0 })
  }
  for (let i = road.from; i < road.to; i++)
    for (const side of [1, -1])
      for (let n = 0; n < 2; n++) {
        const [a, b, tone, kind] = [r(), r(), r(), r()]
        const k = road.curvature[i]
        const outside = Math.sign(k) !== side
        const gap = room + (outside ? Math.min(Math.abs(k) * 200, 6) : 0)
        const p = at(i, side * (road.half[i] + gap + a * (n ? 26 : 9)))
        // Another leg of the road may pass here.
        if (t.sample(t.edge, p.x, p.z) < gap - 0.4 || !clearOfGates(p.x, p.z)) continue
        if (kind < 0.06) {
          const scale = 0.5 + b * 0.9
          props.rocks.push({ ...p, y: p.y - scale * 0.3, yaw: tone * 6.28, scale, tone, snowy: white })
        } else props.trees.push({ ...p, y: p.y - 0.3, yaw: b * 6.28, scale: 0.75 + tone * 0.6, tone: b, frost: white ? 1 : 0 })
      }
  // What stands behind them, thinner: it only has to close the gaps.
  for (let n = 0; n < 7000; n++) {
    const x = t.x0 + r() * t.nx * CELL
    const z = t.z0 + r() * t.nz * CELL
    const [b, tone] = [r(), r()]
    if (t.sample(t.edge, x, z) < 25) continue
    props.trees.push({ x, y: t.heightAt(x, z) - 0.3, z, yaw: b * 6.28, scale: 0.9 + tone * 0.6, tone: b, frost: white ? 1 : 0 })
  }
  return props
}

/** Simple shapes only, and only where a car can plausibly get to. */
export function addPropColliders(rapier: Rapier, world: RAPIER.World, t: Terrain, props: Props) {
  const g = groups(GROUP_PROP, GROUP_CAR)
  const add = (d: RAPIER.ColliderDesc) => world.createCollider(d.setCollisionGroups(g))
  const reachable = (p: Prop) => t.sample(t.edge, p.x, p.z) < (t.woods ? 15 : 25.5)
  for (const p of props.trees)
    if (reachable(p)) add(rapier.ColliderDesc.cylinder(2, 0.28 * p.scale).setTranslation(p.x, p.y + 1.8, p.z).setFriction(0.1))
  for (const p of props.rocks)
    if (reachable(p)) add(rapier.ColliderDesc.ball(p.scale * 0.8).setTranslation(p.x, p.y + p.scale * 0.1, p.z).setFriction(0.2))
  for (const p of props.huts)
    add(rapier.ColliderDesc.cuboid(2.6, 2, 3.6).setTranslation(p.x, p.y + 1.6, p.z).setRotation(yawQuat(p.yaw)).setFriction(0.1))
  for (const p of props.barrels)
    add(rapier.ColliderDesc.cylinder(1.5, p.scale).setTranslation(p.x, p.y + 1, p.z).setFriction(0.05).setRestitution(0.2))
  for (const p of props.things)
    for (const [x, y, z, hx, hy, hz] of solids[p.kind] ?? []) {
      const [c, s] = [cos(p.yaw), sin(p.yaw)]
      add(rapier.ColliderDesc.cuboid(hx * p.scale, hy * p.scale, hz * p.scale)
        .setTranslation(p.x + (x * c + z * s) * p.scale, p.y + y * p.scale, p.z + (z * c - x * s) * p.scale)
        .setRotation(yawQuat(p.yaw)).setFriction(0.05).setRestitution(0.1))
    }
  // Rails are slippery on purpose: leaning on one costs speed, it does not grab the car.
  for (const p of props.rails)
    add(rapier.ColliderDesc.cuboid(0.12, 0.6, p.length / 2 + 0.15).setTranslation(p.x, p.y + 0.5, p.z).setRotation(yawQuat(p.yaw)).setFriction(0.02).setRestitution(0.05))
}

const near = (p: { x: number; z: number }, x: number, z: number) => (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z)
const yawQuat = (yaw: number) => ({ x: 0, y: sin(yaw / 2), z: 0, w: cos(yaw / 2) })
