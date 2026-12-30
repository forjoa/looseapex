import type { StageConfig } from './stage.ts'
import { straight } from './stage.ts'

/** What turns a stage into an arena: an open bowl with a clock running down and no route. */
export interface ArenaConfig {
  /** Middle of the bowl; the approach road runs along +Z into it. */
  x: number
  z: number
  radius: number
  /** Asphalt disc in the middle; snow on one side of the rest, dirt on the other. */
  asphalt: number
  /** Seconds on the clock. */
  seconds: number
  /** One zone is live at a time, in this order, over and over. Relative to the middle. */
  zones: readonly (readonly [x: number, z: number])[]
  zoneRadius: number
  /** Solid barrel stack in the middle of every zone: something to slide around. */
  barrel: number
}

export const theBowl: StageConfig = {
  id: 'the bowl',
  name: 'the bowl',
  version: 4,
  seed: 23,
  startAt: 34,
  finishBeforeEnd: 4,
  mood: 'golden',
  sections: [{ surface: 'asphalt', width: 12, pieces: [straight(70, 0)] }],
  arena: {
    x: 0, z: 152, radius: 88, asphalt: 25, seconds: 60,
    zones: [[0, 0], [42, 24], [-42, 26], [-38, -34], [40, -32], [0, 56]],
    zoneRadius: 15, barrel: 1.3,
  },
}

/** Drift scoring. One point is roughly one degree-metre of sideways travel. */
export const scoring = {
  /** Slides count from this angle (rad) and speed (m/s) up. */
  minAngle: 0.17,
  minSpeed: 3.5,
  /** Angle and speed that earn the full rate; beyond them only a little more. */
  fullAngle: 0.7,
  fullSpeed: 13,
  /** Points per second at the full rate, before multipliers. */
  rate: 100,
  /** Seconds of sliding for each extra multiplier step, and the most steps. */
  step: 1.6,
  maxMultiplier: 6,
  /** Seconds without a slide before the chain is gone. Long enough to change direction. */
  grace: 1.3,
  /** Inside the live ring everything counts this many times. */
  zoneBoost: 2.6,
  /**
   * The ring fills with the circle you draw round the barrel: this many turns of sliding close it,
   * and what is drawn stays drawn. Sliding through without going round fills it too, in this many
   * seconds: slower, but never for nothing.
   */
  zoneTurns: 1,
  zoneSeconds: 8,
  /** Nearer to the barrel than this, metres, a turn counts as if it were this wide. */
  zoneNear: 5,
  zoneBonus: 3000,
  /** Times the bonus for a circle drawn in one slide, without letting go. */
  cleanCircle: 2,
} as const
