import type { StageConfig, Piece } from '../config/stage.ts'
import type { SurfaceId } from '../config/surfaces.ts'
import { clamp } from './util.ts'
import { cos, sin } from './dmath.ts'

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
