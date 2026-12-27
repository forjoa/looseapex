import { lift } from '../render/highway-land.ts'
import type { RaceEvent } from '../sim/race.ts'
import type { Run } from '../sim/run.ts'
import { clamp } from '../sim/util.ts'

export type MomentKind = 'launch' | 'drift' | 'jump' | 'pass' | 'crash' | 'finish'
/** Something worth a shot of its own. Ticks from the restart. */
export interface Moment {
  kind: MomentKind
  from: number
  to: number
  /** The heart of it. */
  peak: number
  /** How much it is worth seeing slowly. 0: it is not. */
  score: number
  /** Where the other car was: +1 left. */
  side?: number
}
export interface Point { x: number; y: number; z: number }

const STRIDE = 7
/** A car does not cover this much in a tick, metres: it was put back on the road. */
const LEAP = 4
/** Seconds times 60: shorter than this is a hop and not a jump. */
const AIR = 15

/** Where the car was at every tick, as it is drawn, and what happened on the way. Knows the future: that is what makes a camera ready. */
export class Track {
  readonly moments: Moment[] = []
  /** Ticks at which the car was suddenly somewhere else. */
  readonly leaps: number[] = []
  length = 0
  private data = new Float32Array(STRIDE * 4096)
  /** Bit 1: somebody close on the left. Bit 2: on the right. */
  private busy = new Uint8Array(4096)
  private air = 0
  private slide = { from: 0, sum: 0, best: 0, peak: 0 }

  /** Once after every tick, the restart included. */
  note(run: Run) {
    const i = this.length++
    if (i >= this.busy.length) {
      const [data, busy] = [new Float32Array(this.data.length * 2), new Uint8Array(this.busy.length * 2)]
      data.set(this.data)
      busy.set(this.busy)
      this.data = data
      this.busy = busy
    }
    const v = run.vehicle
    const p = v.body.translation()
    const { x: fx, z: fz } = v.forward
    const [s, lateral] = run.terrain ? [0, 0] : [run.spot.s, run.spot.lateral]
    this.data.set([p.x, p.y + (run.terrain ? 0 : lift(s)), p.z, Math.atan2(fx, fz), Math.hypot(v.forwardSpeed, v.sideSpeed), s, lateral], i * STRIDE)
    if (i && Math.hypot(p.x - this.data[(i - 1) * STRIDE], p.z - this.data[(i - 1) * STRIDE + 2]) > LEAP && this.leaps.at(-1) !== i) this.leaps.push(i)
    if (!run.terrain) {
      for (const c of run.traffic.cars) {
        const aside = c.lateral - lateral
        if (Math.abs(c.s - s) < 6 + c.length / 2 && Math.abs(aside) < 6) this.busy[i] |= aside > 0 ? 1 : 2
      }
      return
    }
    if (run.phase !== 'racing') return
    if (v.grounded === 0) this.air++
    else {
      if (this.air >= AIR && !this.leaps.some((l) => l > i - this.air - 5)) this.add('jump', i - this.air - 12, i + 25, i - (this.air >> 1), this.air / 15)
      this.air = 0
    }
    const { slide } = this
    const speed = this.data[i * STRIDE + 4]
    if (v.drifting && speed > 6) {
      if (!slide.sum) slide.from = i
      const worth = Math.min(1, Math.abs(v.slip)) * speed
      slide.sum += worth
      if (worth > slide.best) [slide.best, slide.peak] = [worth, i]
    } else if (slide.sum) this.settle(i)
  }

  private settle(i: number) {
    const { slide } = this
    if (i - slide.from > 30) this.add('drift', Math.max(slide.from - 15, slide.peak - 75), Math.min(i + 15, slide.peak + 75), slide.peak, (slide.sum / 60) * 0.12 + slide.best * 0.06)
    this.slide = { from: 0, sum: 0, best: 0, peak: 0 }
  }

  hear(e: RaceEvent) {
    const i = this.length
    if (e.type === 'respawn') this.leaps.push(i)
    else if (e.type === 'pass' && e.how !== 'close') this.add('pass', i - 60, i + 45, i, e.how === 'threaded' ? 3 : 2.5, e.side)
    else if (e.type === 'crash') this.add('crash', i - 70, i + 60, i, 0)
    else if (e.type === 'finish') this.add('finish', i - 80, i + 60, i, 0)
  }

  add(kind: MomentKind, from: number, to: number, peak: number, score: number, side?: number) {
    this.moments.push({ kind, from: Math.max(0, from), to, peak, score, side })
  }
  /** Nothing more to come: whatever was going on counts too. */
  end() {
    if (this.slide.sum) this.settle(this.length - 1)
  }

  /** The stretch without a leap that this tick belongs to. */
  private bounds(t: number): [number, number] {
    let [lo, hi] = [0, this.length - 1]
    for (const l of this.leaps) {
      if (l <= t) lo = l
      else {
        hi = l - 1
        break
      }
    }
    return [lo, hi]
  }
  private read(t: number, k: number) {
    const i = clamp(Math.floor(t), 0, Math.max(0, this.length - 2))
    const [a, b] = [this.data[i * STRIDE + k], this.data[(i + 1) * STRIDE + k]]
    return a + (b - a) * clamp(t - i, 0, 1)
  }

  /** Between two ticks, exactly as the car is drawn. */
  at(t: number, out: Point = { x: 0, y: 0, z: 0 }): Point {
    const [lo, hi] = this.bounds(t)
    const c = clamp(t, lo, hi)
    out.x = this.read(c, 0)
    out.y = this.read(c, 1)
    out.z = this.read(c, 2)
    return out
  }
  /** The same without its bumps: the mean of `w` ticks before and after. */
  smooth(t: number, w: number, [lo, hi] = this.bounds(t)): Point {
    t = clamp(t, lo, hi)
    // Less to either side near an end, and the same on both: else it would run ahead or fall back.
    const r = Math.min(w, Math.max(0, t - lo), Math.max(0, hi - t))
    let [x, y, z] = [0, 0, 0]
    for (let k = -4; k <= 4; k++) {
      const c = clamp(t + (k / 4) * r, lo, hi)
      x += this.read(c, 0)
      y += this.read(c, 1)
      z += this.read(c, 2)
    }
    return { x: x / 9, y: y / 9, z: z / 9 }
  }
  /** Where it is going, radians about +Y. Standing still: where it points. */
  heading(t: number, w = 24) {
    // Never past a leap: what comes after it is another shot.
    const all = this.bounds(t)
    const [a, b] = [this.smooth(t - w / 2, w / 2, all), this.smooth(t + w / 2, w / 2, all)]
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    const far = Math.hypot(dx, dz)
    const yaw = this.read(clamp(t, ...all), 3)
    if (far < 0.05) return yaw
    // Rolling back it still faces forward: a camera that turned round with it would jump to the other side.
    const onward = clamp(((dx * Math.sin(yaw) + dz * Math.cos(yaw)) / far) * 2, 0, 1)
    const k = clamp((far - 0.05) / 1.5, 0, 1) * onward
    return Math.atan2(Math.sin(yaw) * (1 - k) + (dx / far) * k, Math.cos(yaw) * (1 - k) + (dz / far) * k)
  }
  speed(t: number) {
    return this.read(t, 4)
  }
  /** Metres along the highway, and to the left of its middle. */
  along(t: number) {
    return this.read(t, 5)
  }
  lateral(t: number) {
    return this.read(t, 6)
  }
  crowded(t: number, side: number) {
    return !!(this.busy[clamp(Math.round(t), 0, this.length - 1)] & (side > 0 ? 1 : 2))
  }
}
