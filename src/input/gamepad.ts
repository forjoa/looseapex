import type { Controls } from './controls.ts'

const DEAD = 0.12
const EDGE = { 0: 'any', 1: 'any', 2: 'switch', 3: 'respawn', 4: 'car', 8: 'settings', 9: 'restart', 11: 'camera', 12: 'weather' } as const
export type PadAction = (typeof EDGE)[keyof typeof EDGE]

/** Standard mapping: left stick or d-pad steers, triggers drive, A or RB is the handbrake. */
export class GamepadInput {
  connected = false
  private held = new Set<number>()
  private onAction: (a: PadAction) => void
  private rumbleUntil = 0

  constructor(onAction: (a: PadAction) => void) {
    this.onAction = onAction
  }

  private pad(): Gamepad | null {
    for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.buttons.length >= 8) return p
    return null
  }

  read(): Controls | null {
    const p = this.pad()
    this.connected = !!p
    if (!p) return null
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
      handbrake: !!(p.buttons[0]?.pressed || p.buttons[5]?.pressed),
      digital: past === 0 && steer !== 0,
    }
  }

  rumble(strength: number, ms: number) {
    const now = performance.now()
    if (strength < 0.05 || (now < this.rumbleUntil && strength < 0.5)) return
    this.rumbleUntil = now + ms
    const p = this.pad()
    p?.vibrationActuator
      ?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.7) })
      .catch(() => {})
  }
}
