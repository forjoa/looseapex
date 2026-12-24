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
const key = (stage: Named) => `${PREFIX}${stage.id}:${stage.version}`

/** Storage is about 5 MB and a ghost takes a quarter: only the newest few days keep theirs. */
function prune(keep: string) {
  const days = Object.keys(localStorage).filter((k) => k.startsWith(`${PREFIX}day-`) && k !== keep).sort()
  for (const k of days.slice(0, -4)) localStorage.removeItem(k)
}

export function saveGhost(stage: Named, g: Ghost): boolean {
  try {
    const bytes = new Uint8Array(g.frames.buffer, g.frames.byteOffset, g.frames.byteLength)
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    prune(key(stage))
    localStorage.setItem(key(stage), JSON.stringify({ ticks: g.ticks, splits: g.splits, frames: btoa(s), trace: g.trace }))
    return true
  } catch {
    // Private mode or a full quota: the ghost still works for this session.
    return false
  }
}

export function loadGhost(stage: Named): Ghost | null {
  try {
    const raw = localStorage.getItem(key(stage))
    if (!raw) return null
    const { ticks, splits, frames, trace } = JSON.parse(raw)
    const bytes = Uint8Array.from(atob(frames), (c) => c.charCodeAt(0))
    const g: Ghost = { ticks, splits, frames: new Float32Array(bytes.buffer), ...(trace && { trace }) }
    return Number.isFinite(ticks) && Array.isArray(splits) && g.frames.length >= FRAME ? g : null
  } catch {
    return null
  }
}
