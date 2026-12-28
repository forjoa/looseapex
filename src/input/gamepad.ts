import type { Controls } from './controls.ts'
import { Calibration, loadWheels, saveWheels, Wheel, type WheelMap } from './wheel.ts'

const DEAD = 0.12
const EDGE = { 0: 'any', 1: 'any', 2: 'switch', 3: 'respawn', 4: 'car', 5: 'up', 8: 'settings', 9: 'restart', 11: 'camera', 12: 'weather' } as const
export type PadAction = (typeof EDGE)[keyof typeof EDGE] | 'place'

/**
 * Standard mapping: left stick or d-pad steers, triggers drive, A or RB is the handbrake.
 * A device that has been set up as a steering wheel is read through its own map instead.
 */
export class GamepadInput {
  connected = false
  /** RB and LB change gear, and the handbrake is only on A. */
  manual = false
  /** Of the device that drives: what it calls itself, and the map if it is a wheel. */
  id: string | null = null
  map: WheelMap | null = null
  /** While this is set the device answers questions instead of driving. */
  calibration: Calibration | null = null
  /** What it says right now, for the meters in the setup. */
  now: Controls | null = null
  /** Raw wheel turn before mapping, for the setup preview. */
  get raw() { return this.wheel.raw }
  private maps = loadWheels()
  private wheel = new Wheel()
  private last = 0
  private held = new Set<number>()
  private onAction: (a: PadAction) => void
  private rumbleUntil = 0

  constructor(onAction: (a: PadAction) => void) {
    this.onAction = onAction
  }

  private pad(): Gamepad | null {
    let any: Gamepad | null = null
    let loose: Gamepad | null = null
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p?.connected) continue
      if (this.maps[p.id]) return p
      if (p.buttons.length >= 8) any ??= p
      else if (p.axes.length) loose ??= p
    }
    // Few buttons and no map: it can be set up, but until then nothing it says makes sense.
    return any ?? loose
  }

  calibrate() {
    this.calibration = new Calibration()
    this.last = performance.now()
  }
  /** Remember the tuning. */
  keep() {
    saveWheels(this.maps)
  }
  forget() {
    if (this.id) delete this.maps[this.id]
    this.map = this.calibration = null
    this.keep()
  }

  read(): Controls | null {
    const p = this.pad()
    this.connected = !!p
    if (p?.id !== this.id) {
      this.id = p?.id ?? null
      this.wheel = new Wheel()
      this.calibration = null
    }
    this.map = p ? (this.maps[p.id] ?? null) : null
    this.now = null
    if (!p) return null
    if (this.calibration) {
      const t = performance.now()
      this.calibration.feed(p, Math.min(0.1, (t - this.last) / 1000))
      this.last = t
      const { map } = this.calibration
      if (map) {
        this.maps[p.id] = this.map = map
        this.wheel = new Wheel()
        this.calibration = null
        this.keep()
      }
      return null
    }
    if (this.map) return (this.now = this.wheel.read(p, this.map, this.onAction))
    if (p.buttons.length < 8) return null
    for (const [k, action] of Object.entries(EDGE)) {
      const i = Number(k)
      const down = !!p.buttons[i]?.pressed
      if (down && !this.held.has(i)) this.onAction(action)
      if (down) this.held.add(i)
      else this.held.delete(i)
    }
    const x = p.axes[0] ?? 0
    const past = Math.max(0, (Math.abs(x) - DEAD) / (1 - DEAD))
    // A soft centre: small stick movements are small corrections.
    let steer = -Math.sign(x) * past ** 1.5
    if (p.buttons[14]?.pressed) steer = 1
    if (p.buttons[15]?.pressed) steer = -1
    const trigger = (i: number) => {
      const v = p.buttons[i]?.value ?? 0
      return v < 0.06 ? 0 : v
    }
    return {
      steer,
      throttle: trigger(7),
      brake: trigger(6),
      handbrake: !!(p.buttons[0]?.pressed || (p.buttons[5]?.pressed && !this.manual)),
      digital: past === 0 && steer !== 0,
    }
  }

  rumble(strength: number, ms: number) {
    if (this.map && !this.map.rumble) return
    const now = performance.now()
    if (strength < 0.05 || (now < this.rumbleUntil && strength < 0.5)) return
    this.rumbleUntil = now + ms
    const p = this.pad()
    p?.vibrationActuator
      ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.7) })
      ?.catch(() => {})
  }
}
