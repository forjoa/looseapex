import type { Vehicle } from './vehicle.ts'

/** position xyz, rotation xyzw, steering. One frame per clock tick, stored exactly. */
export const FRAME = 8

export interface Ghost {
  /** Finishing time in physics ticks, penalties included. */
  ticks: number
  /** Clock at each checkpoint, ticks. */
  splits: number[]
  frames: Float32Array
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

  finish(ticks: number, splits: number[]): Ghost {
    return { ticks, splits: [...splits], frames: this.data.slice(0, this.count * FRAME) }
  }
}

const key = (stage: { name: string; version: number }) => `looseapex:ghost:${stage.name}:${stage.version}`

export function saveGhost(stage: { name: string; version: number }, g: Ghost): boolean {
  try {
    const bytes = new Uint8Array(g.frames.buffer, g.frames.byteOffset, g.frames.byteLength)
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    localStorage.setItem(key(stage), JSON.stringify({ ticks: g.ticks, splits: g.splits, frames: btoa(s) }))
    return true
  } catch {
    // Private mode or a full quota: the ghost still works for this session.
    return false
  }
}

export function loadGhost(stage: { name: string; version: number }): Ghost | null {
  try {
    const raw = localStorage.getItem(key(stage))
    if (!raw) return null
    const { ticks, splits, frames } = JSON.parse(raw)
    const bytes = Uint8Array.from(atob(frames), (c) => c.charCodeAt(0))
    const g = { ticks, splits, frames: new Float32Array(bytes.buffer) }
    return Number.isFinite(ticks) && Array.isArray(splits) && g.frames.length >= FRAME ? g : null
  } catch {
    return null
  }
}
