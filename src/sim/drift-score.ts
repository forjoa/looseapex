import { scoring as S, type ArenaConfig } from '../config/arena.ts'
import { STEP } from './simulation.ts'
import { clamp } from './util.ts'
import { atan2 } from './dmath.ts'
import type { Vehicle } from './vehicle.ts'

export type ScoreEvent = { type: 'zone'; bonus: number; clean: boolean } | { type: 'dropped'; multiplier: number }

/** Points for going sideways. Runs inside the simulation step, so replays score the same. */
export class DriftScore {
  points = 0
  /** Seconds slid in the current chain. */
  chain = 0
  /** Seconds left to pick the slide up again. */
  grace = 0
  sliding = false
  /** Zones cleared so far; the live one is this, wrapped round the list. */
  cleared = 0
  /** 0..1 of the live ring. */
  fill = 0
  /** Where on the ring the drawing began, rad, and which way round it went last: for the picture. */
  from = 0
  turning = 1
  /** Nothing has interrupted the circle being drawn. */
  private clean = true
  private angle: number | null = null
  inside = false
  private arena: ArenaConfig

  constructor(arena: ArenaConfig) {
    this.arena = arena
  }

  get multiplier() {
    return Math.min(S.maxMultiplier, 1 + Math.floor(this.chain / S.step))
  }
  get zone() {
    const { zones, x, z } = this.arena
    const [dx, dz] = zones[this.cleared % zones.length]
    return { x: x + dx, z: z + dz }
  }

  reset() {
    this.points = this.chain = this.grace = this.cleared = this.fill = 0
    this.sliding = this.inside = false
    this.clean = true
    this.angle = null
  }

  /** After hitting something hard, or going back to the start. */
  drop(): ScoreEvent | null {
    const { multiplier } = this
    this.chain = this.grace = 0
    this.sliding = false
    this.clean = false
    return multiplier > 1 ? { type: 'dropped', multiplier } : null
  }

  step(v: Vehicle): ScoreEvent | null {
    const angle = Math.abs(v.slip)
    const speed = Math.sqrt(v.forwardSpeed * v.forwardSpeed + v.sideSpeed * v.sideSpeed)
    this.sliding = v.grounded >= 2 && v.forwardSpeed > 1 && angle > S.minAngle && speed > S.minSpeed
    const { zone } = this
    const [dx, dz] = [v.position.x - zone.x, v.position.z - zone.z]
    const away = Math.sqrt(dx * dx + dz * dz)
    this.inside = away < this.arena.zoneRadius
    // How far round the barrel this step went, whichever way.
    const now = atan2(dx, dz)
    let turned = this.angle === null || !this.inside ? 0 : now - this.angle
    if (turned > Math.PI) turned -= 2 * Math.PI
    if (turned < -Math.PI) turned += 2 * Math.PI
    this.angle = now

    if (!this.sliding) {
      this.grace = Math.max(0, this.grace - STEP)
      return this.grace === 0 && this.chain > 0 ? this.drop() : null
    }
    this.chain += STEP
    this.grace = S.grace
    const wide = clamp(angle / S.fullAngle, 0, 1.2)
    const fast = clamp(speed / S.fullSpeed, 0, 1.5)
    this.points += S.rate * wide * fast * this.multiplier * (this.inside ? S.zoneBoost : 1) * STEP
    if (!this.inside) return null
    if (this.fill === 0) {
      this.from = now
      this.clean = true
    }
    if (turned) this.turning = Math.sign(turned)
    this.fill += Math.max((Math.abs(turned) * Math.min(1, away / S.zoneNear)) / (2 * Math.PI * S.zoneTurns), STEP / S.zoneSeconds)
    if (this.fill < 1) return null
    this.fill = 0
    this.angle = null
    this.cleared++
    const { clean } = this
    const bonus = S.zoneBonus * this.multiplier * (clean ? S.cleanCircle : 1)
    this.points += bonus
    return { type: 'zone', bonus, clean }
  }
}
