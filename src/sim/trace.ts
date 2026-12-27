import type { Controls } from '../input/controls.ts'

/**
 * A run as the driver's inputs, tick by tick. The simulation is deterministic, so inputs
 * are the run: replaying them gives the same car, the same clock and the same finish on
 * any device. That makes a run small enough to travel inside a link.
 */
export interface Trace {
  /** Physics version it was driven on. Another version would drive it into a wall. */
  physics: number
  car: string
  /** Finishing clock, ticks. A replay that ends elsewhere is not this run. */
  ticks: number
  /** Pairs of input code and how many ticks it was held. */
  runs: number[]
}

/** Things that happen between two ticks, and take none of their own. */
export const RESPAWN = 0x8000
export const SHIFT_UP = 0x8001
export const SHIFT_DOWN = 0x8002
/** From here on the driver changes gear. */
export const BY_HAND = 0x8003
export const isEvent = (code: number) => code >= RESPAWN

/** Controls as 14 bits. Everything the car is driven with goes through here first. */
export const pack = (c: Controls): number =>
  (Math.round(Math.min(1, Math.max(-1, c.steer)) * 31) + 31) |
  (Math.round(Math.min(1, Math.max(0, c.throttle)) * 7) << 6) |
  (Math.round(Math.min(1, Math.max(0, c.brake)) * 7) << 9) |
  (c.handbrake ? 1 << 12 : 0) |
  (c.digital ? 1 << 13 : 0)

export const unpack = (code: number): Controls => ({
  steer: ((code & 63) - 31) / 31,
  throttle: ((code >> 6) & 7) / 7,
  brake: ((code >> 9) & 7) / 7,
  handbrake: !!(code & (1 << 12)),
  digital: !!(code & (1 << 13)),
})

export class TraceRecorder {
  private runs: number[] = []

  reset() {
    this.runs = []
  }
  get empty() {
    return !this.runs.length
  }
  push(code: number) {
    const n = this.runs.length
    if (n && this.runs[n - 2] === code) this.runs[n - 1]++
    else this.runs.push(code, 1)
  }
  event(code: number) {
    this.runs.push(code, 0)
  }
  finish(physics: number, car: string, ticks: number): Trace {
    return { physics, car, ticks, runs: [...this.runs] }
  }
}

const FORMAT = 1

/** Layout: format, physics, car name, ticks, table of distinct codes, then (code index, length) pairs. */
export async function encodeTrace(t: Trace): Promise<string> {
  const out: number[] = [FORMAT]
  const varint = (n: number) => {
    for (; n > 127; n = Math.floor(n / 128)) out.push((n % 128) | 128)
    out.push(n)
  }
  varint(t.physics)
  varint(t.car.length)
  for (const c of t.car) out.push(c.charCodeAt(0) & 127)
  varint(t.ticks)
  const uses = new Map<number, number>()
  for (let i = 0; i < t.runs.length; i += 2) uses.set(t.runs[i], (uses.get(t.runs[i]) ?? 0) + 1)
  // Most used first, so nearly every index is one byte.
  const codes = [...uses].sort((a, b) => b[1] - a[1]).map(([c]) => c)
  varint(codes.length)
  codes.forEach(varint)
  const index = new Map(codes.map((c, i) => [c, i]))
  varint(t.runs.length / 2)
  for (let i = 0; i < t.runs.length; i += 2) {
    varint(index.get(t.runs[i])!)
    varint(t.runs[i + 1])
  }
  const bytes = await squeeze(Uint8Array.from(out), new CompressionStream('deflate-raw'))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Links come from strangers: anything malformed or oversized is null, never an exception. */
export async function decodeTrace(text: string): Promise<Trace | null> {
  try {
    if (text.length > 60_000 || !/^[\w-]+$/.test(text)) return null
    const packed = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    const b = await squeeze(packed, new DecompressionStream('deflate-raw'), 200_000)
    let at = 0
    const varint = () => {
      let [n, scale] = [0, 1]
      for (;;) {
        if (at >= b.length || scale > 2 ** 35) throw new Error('truncated')
        const v = b[at++]
        n += (v & 127) * scale
        if (v < 128) return n
        scale *= 128
      }
    }
    if (varint() !== FORMAT) return null
    const physics = varint()
    const letters = varint()
    if (letters > 20) return null
    const car = String.fromCharCode(...Array.from({ length: letters }, varint))
    const ticks = varint()
    const table = varint()
    if (table > 60_000) return null
    const codes = Array.from({ length: table }, varint)
    const pairs = varint()
    if (pairs > 60_000 || ticks > 60 * 900) return null
    const runs: number[] = []
    let total = 0
    for (let i = 0; i < pairs; i++) {
      const code = codes[varint()]
      const held = varint()
      total += held
      if (code === undefined || code > BY_HAND || isEvent(code) !== (held === 0) || total > ticks + 60 * 60) return null
      runs.push(code, held)
    }
    return { physics, car, ticks, runs }
  } catch {
    return null
  }
}

async function squeeze(data: Uint8Array<ArrayBuffer>, via: CompressionStream | DecompressionStream, limit = Infinity) {
  const reader = new Blob([data]).stream().pipeThrough(via).getReader()
  const parts: number[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return Uint8Array.from(parts)
    if (parts.length + value.length > limit) throw new Error('too big')
    for (const v of value) parts.push(v)
  }
}
