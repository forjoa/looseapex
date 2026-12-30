/**
 * What one tyre can do. Side force grows with the slip angle up to `peak`, then settles at
 * `slide`: a tyre past its best still holds, so a slide can be held and caught. Everything about
 * how the cars corner, let go and come back is in here; nothing in it knows where the road goes.
 */

/** How many peaks past the best angle a tyre is only sliding. */
const FADE = 1.3

/** Share of the grip used at this slip angle (rad, positive), 0..about 1. */
export function sideShare(angle: number, peak: number, slide: number): number {
  const s = angle / peak
  if (s < 1) return 1 - (1 - s) * (1 - s) * (1 - s)
  // Over the top gently: another peak and a bit until it is only sliding.
  const over = Math.min(1, (s - 1) / FADE)
  return 1 + (slide - 1) * over * over * (3 - 2 * over)
}

export interface TyreAsk {
  /** Speed of the contact patch along the wheel and across it, to its left, m/s. */
  along: number
  across: number
  /** Slip angle, rad, positive. */
  angle: number
  /** N the ground can hold in any direction. */
  limit: number
  /** Times that limit across the wheel: a tyre that rolls holds better sideways than it pulls. */
  side: number
  /** Drive wanted, N, and brake wanted, N, positive. */
  drive: number
  brake: number
  /** The handbrake holds this one still. */
  locked: boolean
  /** N that would stop the patch dead within this step: friction never pushes something backwards. */
  stop: number
  /** Slip angle of the most grip, and the share left beyond it. */
  peak: number
  slide: number
}

/** Force along and across the wheel, N. Written into `out` so a step makes no garbage. */
export function tyre(t: TyreAsk, out: { along: number; across: number; used: number }) {
  if (t.locked) {
    // A dragged tyre pushes against the way it is going and nowhere else. That is all a handbrake turn is.
    const speed = Math.sqrt(t.along * t.along + t.across * t.across)
    const f = speed > 1e-6 ? Math.min(t.limit * t.slide, speed * t.stop) / speed : 0
    out.along = -t.along * f
    out.across = -t.across * f
    out.used = 1
    return
  }
  const hold = Math.min(t.limit * t.side * sideShare(t.angle, t.peak, t.slide), Math.abs(t.across) * t.stop)
  let across = -Math.sign(t.across) * hold
  let along = t.drive - Math.sign(t.along) * Math.min(t.brake, Math.abs(t.along) * t.stop)
  // One budget for both directions: power takes side grip away, and that is how the gas steers.
  const wide = across / t.side
  const asked = Math.sqrt(along * along + wide * wide)
  out.used = t.limit > 0 ? asked / t.limit : 0
  if (asked > t.limit) {
    along *= t.limit / asked
    across *= t.limit / asked
  }
  out.along = along
  out.across = across
}
