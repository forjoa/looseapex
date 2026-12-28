import type { Controls } from './controls.ts'

/** The part of a Gamepad this needs, so that it runs without one. */
export interface Device {
  readonly id: string
  readonly mapping?: string
  readonly axes: readonly number[]
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[]
}

/** A pedal, paddle or button. Axes go from where they rest to where they are pushed: either way, or half an axis. */
export type Source = { axis: number; from: number; to: number } | { button: number }

export interface WheelMap {
  steer: { axis: number; left: number; right: number }
  gas: Source
  brake: Source
  handbrake?: Source
  respawn?: Source
  /** Paddles: next road, next car. */
  place?: Source
  car?: Source
  /** Share of the turn shown in the setup that already gives full lock. */
  lock: number
  /** Share of it around the middle that does nothing. */
  dead: number
  /** 1 is a straight line; higher is calmer around the middle. */
  curve: number
  /** Steering gain on top of lock/curve. 1 keeps the old feel; higher turns more for the same hands. */
  sens?: number
  /** Pedal gain: higher reaches full gas/brake sooner. 1 keeps the old feel. */
  pedal?: number
  /** Some wheels report steering backwards. */
  invert?: boolean
  rumble: boolean
}
export type WheelAction = 'any' | 'respawn' | 'place' | 'car'

export const STEPS = ['gas', 'brake', 'left', 'right', 'handbrake', 'respawn', 'place', 'car'] as const
export type Step = (typeof STEPS)[number]
/** The ones a wheel may not have a button for. */
export const optional = (s: Step) => STEPS.indexOf(s) > 3

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Names of wheels and their makers. Anything else a browser has no standard layout for may be one too. */
const NAMES = /wheel|volante|lenkrad|volant|racing|turbo ?cup|fr-?tec|driving force|logitech g(25|27|29|923|920)|thrustmaster|fanatec|simucube|moza|simagic|cammus|pxn|ferrari|\bt(80|128|150|248|300|500)\b/i
export const looksLikeWheel = (d: Device) => NAMES.test(d.id) || (d.mapping !== 'standard' && d.axes.length >= 3)

/** What the system calls it, without the numbers. */
export const nameOf = (id: string) =>
  id.replace(/\s*\((?:[^()]*\b)?(?:vendor|standard gamepad)\b[^()]*\)/gi, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').trim().slice(0, 40) || 'controller'

/** Reads a wheel through its map. */
export class Wheel {
  /** Raw turn before mapping, -1..1, for the setup preview. */
  raw = 0
  private awake = new Set<number>()
  private held = new Set<WheelAction>()

  /** 0 let go .. 1 pushed all the way. */
  private level(d: Device, s: Source | undefined): number {
    if (!s) return 0
    if ('button' in s) {
      const b = d.buttons[s.button]
      // Triggers count as pressed long before the end: how far they are is in the value.
      return b ? b.value || Number(b.pressed) : 0
    }
    const v = d.axes[s.axis]
    if (v === undefined) return 0
    // Until a pedal moves for the first time browsers say 0, which would be half gas.
    if (!this.awake.has(s.axis)) {
      if (v === 0 && Math.abs(s.from) > 0.15) return 0
      this.awake.add(s.axis)
    }
    const k = clamp((v - s.from) / (s.to - s.from), 0, 1)
    // Pedals never come back to quite the same place, nor reach it.
    return clamp((k - 0.04) / 0.92, 0, 1)
  }

  read(d: Device, m: WheelMap, onAction: (a: WheelAction) => void = () => {}): Controls {
    const { left, right, axis } = m.steer
    const turn = ((d.axes[axis] ?? 0) - (left + right) / 2) / ((left - right) / 2)
    this.raw = clamp(turn, -1, 1)
    const past = clamp(((Math.abs(turn) / m.lock - m.dead) / (1 - m.dead)) * (m.sens ?? 1), 0, 1)
    const handbrake = this.level(d, m.handbrake) > 0.5
    for (const [a, down] of [
      ['any', handbrake],
      ['respawn', this.level(d, m.respawn) > 0.5],
      ['place', this.level(d, m.place) > 0.5],
      ['car', this.level(d, m.car) > 0.5],
    ] as const) {
      if (down && !this.held.has(a)) onAction(a)
      if (down) this.held.add(a)
      else this.held.delete(a)
    }
    const pedal = (v: number) => clamp(v ** (1 / (m.pedal ?? 1)), 0, 1)
    return { steer: (m.invert ? -1 : 1) * Math.sign(turn) * past ** m.curve, throttle: pedal(this.level(d, m.gas)), brake: pedal(this.level(d, m.brake)), handbrake, digital: false }
  }
}

interface Track { zero: boolean; base: number; min: number; max: number; last: number; still: number }

/**
 * Asks for one control at a time and watches what moves. Pedals and buttons are pushed and let
 * go, which shows both ends of them whatever the driver calls rest; the wheel is turned and held.
 */
export class Calibration {
  private at = 0
  private axes: Track[] = []
  private pushed = new Set<number>()
  /** Buttons down when the step began: they have to come up first. */
  private stale = new Set<number>()
  /** What it said a moment ago. */
  private before: Pick<Device, 'axes' | 'buttons'> | null = null
  private found: Partial<WheelMap> & { left?: { axis: number; value: number } } = {}

  get step(): Step | null {
    return STEPS[this.at] ?? null
  }
  get index() {
    return this.at
  }

  /** The finished map, once nothing is left to ask. */
  get map(): WheelMap | null {
    const { steer, gas, brake, left: _, ...rest } = this.found
    if (this.step || !steer || !gas || !brake) return null
    return { ...rest, steer, gas, brake, lock: 1, dead: 0.02, curve: 1.2, rumble: true }
  }

  skip() {
    if (!this.step || !optional(this.step)) return
    this.at++
    if (this.before) this.watch(this.before)
  }

  /** Call every frame. dt in seconds. True when a step was just completed. */
  feed(d: Device, dt: number): boolean {
    const { step } = this
    if (!step) return false
    const first = !this.before
    this.before = { axes: [...d.axes], buttons: d.buttons.map(({ pressed, value }) => ({ pressed, value })) }
    if (first) {
      this.watch(d)
      return false
    }
    const done = step === 'left' || step === 'right' ? this.turned(d, step, dt) : this.pressed(d, step, dt)
    if (done) {
      this.at++
      this.watch(d)
    }
    return done
  }

  /** From here on, what moves is the answer. */
  private watch(d: Pick<Device, 'axes' | 'buttons'>) {
    this.axes = d.axes.map((v) => ({ zero: v === 0, base: v, min: v, max: v, last: v, still: 0 }))
    this.pushed.clear()
    this.stale = new Set(d.buttons.flatMap((b, i) => (b.pressed ? [i] : [])))
  }

  private track(d: Device, dt: number, pedals: boolean) {
    for (const [i, t] of this.axes.entries()) {
      const v = d.axes[i] ?? 0
      // The first word from a pedal that had said nothing: it was never at 0.
      if (pedals && t.base === 0 && t.min === 0 && t.max === 0 && Math.abs(v) > 0.5) t.base = t.min = t.max = v
      t.still = Math.abs(v - t.last) < 0.015 ? t.still + dt : 0
      t.last = v
      t.min = Math.min(t.min, v)
      t.max = Math.max(t.max, v)
    }
  }

  private turned(d: Device, step: 'left' | 'right', dt: number) {
    this.track(d, dt, false)
    const taken = this.pedals()
    const first = this.found.left
    for (const [axis, t] of this.axes.entries()) {
      if (taken.has(axis) || t.still < 0.7) continue
      if (step === 'left' && Math.abs(t.last - t.base) > 0.25) {
        this.found.left = { axis, value: t.last }
        return true
      }
      if (step === 'right' && first?.axis === axis && Math.abs(t.last - first.value) > 0.5) {
        this.found.steer = { axis, left: first.value, right: t.last }
        return true
      }
    }
    return false
  }

  private pressed(d: Device, step: Exclude<Step, 'left' | 'right'>, dt: number) {
    // An axis tells how far. Many pedals press a button as well, so axes get the first look.
    this.track(d, dt, true)
    for (const [axis, t] of this.axes.entries()) {
      if (this.found.steer?.axis === axis || t.still < 0.25) continue
      // Out and back: it now rests at one end of where it has been.
      const [down, up] = [t.last - t.min, t.max - t.last]
      const far = down > up ? t.min : t.max
      if (Math.abs(far - t.last) < 0.4 || (Math.abs(t.last - t.base) > 0.3 && !(t.zero && Math.abs(t.last) < 0.1))) continue
      const source = { axis, from: t.last, to: far }
      if (this.known(source)) {
        t.min = t.max = t.base = t.last
        continue
      }
      this.found[step] = source
      return true
    }
    for (const [i, b] of d.buttons.entries()) {
      if (b.pressed) {
        if (!this.stale.has(i)) this.pushed.add(i)
        continue
      }
      this.stale.delete(i)
      if (!this.pushed.delete(i) || this.known({ button: i })) continue
      // Its axis is still on the way back.
      if (this.axes.some((t, axis) => this.found.steer?.axis !== axis && t.max - t.min > 0.4 && t.still < 0.25)) {
        this.pushed.add(i)
        continue
      }
      this.found[step] = { button: i }
      return true
    }
    return false
  }

  private sources() {
    const { gas, brake, handbrake, respawn, place, car } = this.found
    return [gas, brake, handbrake, respawn, place, car].filter((s) => !!s)
  }
  private pedals() {
    return new Set(this.sources().flatMap((s) => ('axis' in s ? [s.axis] : [])))
  }
  /** Both pedals may share an axis, one each way. */
  private known(s: Source) {
    return this.sources().some((o) => ('button' in s ? 'button' in o && o.button === s.button : 'axis' in o && o.axis === s.axis && Math.sign(o.to - o.from) === Math.sign(s.to - s.from)))
  }
}

const KEY = 'looseapex:wheels'
export function loadWheels(): Record<string, WheelMap> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, WheelMap>
    return Object.fromEntries(Object.entries(all).filter(([, m]) => m?.steer && m.gas && m.brake && m.steer.left !== m.steer.right && m.lock > 0))
  } catch {
    return {}
  }
}
export function saveWheels(all: Record<string, WheelMap>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // Private mode: the wheel is set up for this visit only.
  }
}
