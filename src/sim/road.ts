import type { CircuitConfig, StageConfig, Piece } from '../config/stage.ts'
import type { SurfaceId } from '../config/surfaces.ts'
import { clamp } from './util.ts'
import { atan2, cos, hypot, sin } from './dmath.ts'

export const ROAD_STEP = 2

/** The centreline sampled every ROAD_STEP metres. */
export interface Road {
  count: number
  x: Float32Array
  y: Float32Array
  z: Float32Array
  /** Heading about +Y; 0 looks along +Z, positive turns left. */
  yaw: Float32Array
  curvature: Float32Array
  /** Cross slope: height lost per metre towards the left. */
  bank: Float32Array
  half: Float32Array
  surface: SurfaceId[]
  /** Sample indices of the start line, each checkpoint in order, and the finish. */
  gates: number[]
  /** The stretch that is really there: on a loop, the run-up and the way out lie on top of it. */
  from: number
  to: number
  /** Samples in one lap, 0 on a road with two ends. */
  lap: number
  /** Which gates end a sector. Elsewhere, all of them count. */
  sectors: number[]
}

/** Moving average; keeps the integral, so corner angles and climbs stay as written. */
function smooth(src: number[], metres: number): number[] {
  const r = Math.max(1, Math.round(metres / ROAD_STEP / 2))
  return src.map((_, i) => {
    let sum = 0
    for (let k = -r; k <= r; k++) sum += src[clamp(i + k, 0, src.length - 1)]
    return sum / (2 * r + 1)
  })
}

export function buildRoad(stage: StageConfig): Road {
  if (stage.circuit) return buildCircuit(stage, stage.circuit)
  let curvature: number[] = []
  let grade: number[] = []
  let half: number[] = []
  const surface: SurfaceId[] = []
  const gates: number[] = []

  for (const section of stage.sections) {
    for (const p of section.pieces as readonly Piece[]) {
      const length = 'straight' in p ? p.straight : (Math.abs(p.turn) * Math.PI * p.radius) / 180
      const k = 'straight' in p ? 0 : Math.sign(p.turn) / p.radius
      if (p.gate) gates.push(curvature.length)
      const n = Math.round(length / ROAD_STEP)
      for (let i = 0; i < n; i++) {
        curvature.push(k)
        grade.push(p.grade / 100)
        half.push((p.width ?? section.width) / 2)
        surface.push(section.surface)
      }
    }
  }
  // Easing into corners: no real road (or steering wheel) jumps from straight to full radius.
  curvature = smooth(smooth(curvature, 12), 8)
  grade = smooth(grade, 8)
  half = smooth(half, 24)

  const count = curvature.length
  const road: Road = {
    count,
    x: new Float32Array(count),
    y: new Float32Array(count),
    z: new Float32Array(count),
    yaw: new Float32Array(count),
    curvature: Float32Array.from(curvature),
    bank: Float32Array.from(smooth(curvature.map((k) => clamp(k * 1.6, -0.06, 0.06)), 16)),
    half: Float32Array.from(half),
    surface,
    gates: [],
    from: 0,
    to: count,
    lap: 0,
    sectors: [],
  }
  let [x, y, z, yaw] = [0, 0, 0, 0]
  for (let i = 0; i < count; i++) {
    road.x[i] = x
    road.y[i] = y
    road.z[i] = z
    road.yaw[i] = yaw
    const mid = yaw + (curvature[i] * ROAD_STEP) / 2
    x += sin(mid) * ROAD_STEP
    z += cos(mid) * ROAD_STEP
    y += grade[i] * ROAD_STEP
    yaw += curvature[i] * ROAD_STEP
  }
  road.gates = [
    Math.round(stage.startAt / ROAD_STEP),
    ...gates,
    count - 1 - Math.round(stage.finishBeforeEnd / ROAD_STEP),
  ]
  if (stage.arena) road.gates.length = 1
  return road
}

/** Metres of road behind the car at the start, and past the line for rolling out. */
const BEHIND = 30
const OUT = 200

/** Points every few centimetres along the line, with their distance. */
function draw(c: CircuitConfig) {
  const { line } = c
  const m = line.length / 3
  const loop = c.runUp !== undefined
  const point = (i: number, k: number): number => {
    if (loop) return line[((i + m) % m) * 3 + k] / 10
    // One more point past each end, so that the curve reaches the last ones.
    if (i < 0) return 2 * point(0, k) - point(1, k)
    return i >= m ? 2 * point(m - 1, k) - point(m - 2, k) : line[i * 3 + k] / 10
  }
  const FINE = 64
  const p: [number[], number[], number[]] = [[], [], []]
  const far: number[] = []
  let total = 0
  for (let i = 0; i < (loop ? m : m - 1); i++)
    for (let n = 0; n < FINE; n++) {
      const t = n / FINE
      const w = [((1 - t) * (1 - t) * (1 - t)) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, (t * t * t) / 6]
      for (let k = 0; k < 3; k++) p[k].push(w[0] * point(i - 1, k) + w[1] * point(i, k) + w[2] * point(i + 1, k) + w[3] * point(i + 2, k))
      const j = p[0].length - 1
      if (j) total += hypot(p[0][j] - p[0][j - 1], p[1][j] - p[1][j - 1])
      far.push(total)
    }
  if (loop) {
    const j = p[0].length - 1
    total += hypot(p[0][0] - p[0][j], p[1][0] - p[1][j])
    for (const a of p) a.push(a[0])
    far.push(total)
  }
  return { p, far, total }
}

function buildCircuit(stage: StageConfig, c: CircuitConfig): Road {
  const { p, far, total } = draw(c)
  const loop = c.runUp !== undefined
  const lap = Math.round(total / ROAD_STEP)
  // Once round at even steps.
  const xyz: [number[], number[], number[]] = [[], [], []]
  for (let i = 0, j = 0; i < lap; i++) {
    const s = (i * total) / lap
    while (far[j + 1] < s) j++
    const t = (s - far[j]) / (far[j + 1] - far[j])
    for (let k = 0; k < 3; k++) xyz[k].push(p[k][j] + (p[k][j + 1] - p[k][j]) * t)
  }
  const lead = loop ? Math.round((c.runUp! + BEHIND) / ROAD_STEP) : 0
  const count = lap + lead + (loop ? Math.round(OUT / ROAD_STEP) : 0)
  const on = (i: number) => (loop ? (i - lead + lap) % lap : clamp(i, 0, lap - 1))
  const of = (a: number[]) => Float32Array.from({ length: count }, (_, i) => a[on(i)])
  const [x, z, y] = [of(xyz[0]), of(xyz[1]), of(xyz[2])]
  const turned = (i: number) => {
    const [a, b] = [on(loop ? i - 1 + lap : i - 1), on(i + 1)]
    return atan2(xyz[0][b] - xyz[0][a], xyz[1][b] - xyz[1][a])
  }
  const yaw = new Float32Array(count)
  const bend: number[] = []
  let heading = turned(0)
  for (let i = 0; i < count; i++) {
    let by = turned(i) - heading
    while (by > Math.PI) by -= 2 * Math.PI
    while (by < -Math.PI) by += 2 * Math.PI
    heading += by
    yaw[i] = heading
    if (i) bend.push(by / ROAD_STEP)
  }
  bend.push(bend[count - 2])
  const curvature = smooth(bend, 8)
  /** Metres from the line. */
  const metres = (i: number) => on(i) * ROAD_STEP
  const last = <T>(list: readonly (readonly [number, T])[], i: number, or: T) => list.reduce((v, [from, to]) => (metres(i) >= from ? to : v), or)
  const every = <T>(f: (i: number) => T) => Array.from({ length: count }, (_, i) => f(i))
  const bank = curvature.map((k, i) => {
    const steep = c.banks?.find(([from, to]) => metres(i) >= from && metres(i) < to)
    return steep ? Math.sign(k) * steep[2] : clamp(k * 1.6, -0.06, 0.06)
  })
  const start = loop ? lead : Math.round(stage.startAt / ROAD_STEP)
  const finish = loop ? lead + lap : count - 1 - Math.round(stage.finishBeforeEnd / ROAD_STEP)
  const ends = c.sectors.map((s) => (loop ? lead : 0) + Math.round(s / ROAD_STEP))
  const between = [...ends]
  // A gate at the apex of every corner: whoever cuts it has not driven the lap.
  for (let i = start + 10; i < finish - 10; i++) {
    const side = Math.sign(curvature[i])
    let [tight, apex] = [0, i]
    for (; i < finish - 10 && Math.sign(curvature[i]) === side; i++) if (Math.abs(curvature[i]) > tight) [tight, apex] = [Math.abs(curvature[i]), i]
    if (tight > 1 / 110 && between.every((g) => Math.abs(g - apex) > 12)) between.push(apex)
  }
  between.sort((a, b) => a - b)
  return {
    count, x, y, z, yaw,
    curvature: Float32Array.from(curvature),
    bank: Float32Array.from(smooth(bank, 16)),
    half: Float32Array.from(smooth(every((i) => last(c.widths ?? [], i, c.width) / 2), 24)),
    surface: every((i) => last<SurfaceId>(c.surfaces, i, 'asphalt')),
    gates: [start, ...between, finish],
    from: loop ? lead : 0,
    to: loop ? lead + lap : count,
    lap: loop ? lap : 0,
    sectors: [...ends, finish].map((s) => 1 + (s === finish ? between.length : between.indexOf(s))),
  }
}
