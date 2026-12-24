import type { Trace } from './trace.ts'
import type { Vehicle } from './vehicle.ts'

/** position xyz, rotation xyzw, steering. One frame per clock tick, stored exactly. */
export const FRAME = 8

export interface Ghost {
  /** Finishing time in physics ticks, penalties included. */
  ticks: number
  /** Clock at each checkpoint, ticks. */
  splits: number[]
  frames: Float32Array
  /** Points, for runs in an arena. */
  score?: number
  /** The inputs behind it, for sharing. Runs saved before v1.1 have none. */
  trace?: Trace
}

/**
 * Records the car once per tick of the *clock*, not of the simulation. A respawn penalty
 * therefore becomes frames of standing still, and playback is always "where was my best
 * run when its clock read the same as mine".
 */
export class Recorder {
  private data = new Float32Array(FRAME * 60 * 120)
  private count = 0

  reset() {
    this.count = 0
  }

  push(v: Vehicle, times = 1) {
    if ((this.count + times) * FRAME > this.data.length) {
      const bigger = new Float32Array(Math.max(this.data.length * 2, (this.count + times) * FRAME))
      bigger.set(this.data)
      this.data = bigger
    }
    const p = v.body.translation()
    const q = v.body.rotation()
    for (let i = 0; i < times; i++) this.data.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.wheels[0].steer], this.count++ * FRAME)
  }

  finish(ticks: number, splits: number[], trace: Trace): Ghost {
    return { ticks, splits: [...splits], frames: this.data.slice(0, this.count * FRAME), trace }
  }
}

type Named = { id: string; version: number }
const PREFIX = 'looseapex:ghost:'
/** Every car has its own board. The crossover's keys are the ones from before there were others. */
const key = (stage: Named, car: string) => `${PREFIX}${stage.id}:${stage.version}${car === 'crossover' ? '' : `:${car}`}`

/** Storage is about 5 MB and a ghost takes a quarter: only the newest few days keep theirs. */
function prune(keep: string) {
  for (const kind of ['day-', 'rush-']) {
    const days = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX + kind) && k !== keep).sort()
    for (const k of days.slice(0, -4)) localStorage.removeItem(k)
  }
}

export function saveGhost(stage: Named, car: string, g: Ghost): boolean {
  try {
    const bytes = new Uint8Array(g.frames.buffer, g.frames.byteOffset, g.frames.byteLength)
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    prune(key(stage, car))
    localStorage.setItem(key(stage, car), JSON.stringify({ ticks: g.ticks, splits: g.splits, frames: btoa(s), trace: g.trace, score: g.score }))
    return true
  } catch {
    // Private mode or a full quota: the ghost still works for this session.
    return false
  }
}

/** Just the result, without unpacking a quarter of a megabyte of ghost. */
export function bestRun(stage: Named, car: string): { ticks: number; score?: number } | null {
  try {
    const raw = localStorage.getItem(key(stage, car))
    const ticks = raw?.slice(0, 40).match(/^\{"ticks":(\d+)/)
    const score = raw?.slice(-40).match(/"score":(\d+)\}$/)
    return ticks ? { ticks: Number(ticks[1]), ...(score && { score: Number(score[1]) }) } : null
  } catch {
    return null
  }
}

export function loadGhost(stage: Named, car: string): Ghost | null {
  try {
    const raw = localStorage.getItem(key(stage, car))
    if (!raw) return null
    const { ticks, splits, frames, trace, score } = JSON.parse(raw)
    const bytes = Uint8Array.from(atob(frames), (c) => c.charCodeAt(0))
    const g: Ghost = { ticks, splits, frames: new Float32Array(bytes.buffer), ...(trace && { trace }), ...(score !== undefined && { score }) }
    return Number.isFinite(ticks) && Array.isArray(splits) && g.frames.length >= FRAME ? g : null
  } catch {
    return null
  }
}
