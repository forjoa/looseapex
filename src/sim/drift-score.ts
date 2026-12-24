import { scoring as S, type ArenaConfig } from '../config/arena.ts'
import { STEP } from './simulation.ts'
import { clamp } from './util.ts'
import type { Vehicle } from './vehicle.ts'

export type ScoreEvent = { type: 'zone'; bonus: number } | { type: 'dropped'; multiplier: number }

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
  /** 0..1 of the live zone. */
  fill = 0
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
  }

  /** After hitting something hard, or going back to the start. */
  drop(): ScoreEvent | null {
    const { multiplier } = this
    this.chain = this.grace = 0
    this.sliding = false
    return multiplier > 1 ? { type: 'dropped', multiplier } : null
  }

  step(v: Vehicle): ScoreEvent | null {
    const angle = Math.abs(v.arcade.slip)
    const speed = Math.sqrt(v.forwardSpeed * v.forwardSpeed + v.sideSpeed * v.sideSpeed)
    this.sliding = v.grounded >= 2 && v.forwardSpeed > 1 && angle > S.minAngle && speed > S.minSpeed
    const { zone } = this
    const [dx, dz] = [v.position.x - zone.x, v.position.z - zone.z]
    this.inside = dx * dx + dz * dz < this.arena.zoneRadius * this.arena.zoneRadius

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
    this.fill += STEP / S.zoneSeconds
    if (this.fill < 1) return null
    this.fill = 0
    this.cleared++
    const bonus = S.zoneBonus * this.multiplier
    this.points += bonus
    return { type: 'zone', bonus }
  }
}
