/**
 * Everything that decides what driving is worth, in one place. Points are earned by the meter in
 * sim/meter.ts, in the browser and again on the server, so a change here is a change on both: raise
 * RATES with it, and runs driven on the old numbers are turned away from the leagues instead of
 * being paid differently in two places.
 */
export const RATES = 1

/** What a point was earned with. The order is the order they are listed in. */
export const EARNED = ['drift', 'pass', 'pace', 'clean', 'welcome'] as const
export type Reason = (typeof EARNED)[number]

export const economy = {
  /** Sideways: an angle (rad) that begins to count, one that pays in full, and the speed (m/s) it takes. */
  drift: {
    from: 0.17, full: 0.7, speed: 6,
    /** Points per metre slid at the full angle. On a road only new road pays: circles on the spot are worth nothing. */
    metre: 0.45,
    /**
     * In the bowl, points per point on its own board, which already knows about angle, speed and
     * chains. A circle can be held there without touching anything, so most of it is paid for
     * cleared zones: `idle` is the share without one, and `zones` of them pay in full.
     */
    arena: 0.006, idle: 0.12, zones: 4,
  },
  /** Near misses on the highway, times the root of the multiplier: a long chain pays, but never runs away. */
  pass: { close: 3, razor: 7, threaded: 8 },
  /** A finished run, per kilometre, times how good the pace was: hardly anything at `slow` of the ideal time, all of it at `fast`. */
  pace: { km: 45, slow: 0.4, fast: 0.85, least: 0.08 },
  /** Share of the pace on top when nothing was hit and nobody had to be put back. */
  clean: 0.5,
  /** Losing this much speed in one tick, m/s, is hitting something. */
  hit: 3,
  /** The roads of the day pay a little more: everyone is on them. */
  daily: 1.25,
  /** The most one run can be worth, whatever happens in it. */
  most: 5000,
  /** For what was done before there were points, once: per highway goal, per day driven, and at most. */
  welcome: { goal: 40, day: 25, most: 1500 },
} as const

/** What can be bought, one day. The shop is not open: this is the shape it will have. */
export type ItemType = 'car' | 'paint' | 'upgrade'
export interface Item {
  /** Never reused: it is what a wallet remembers. */
  id: string
  type: ItemType
  name: string
  /** Whole points. */
  price: number
  /** The car a paint or an upgrade belongs to. Without one it fits all of them. */
  car?: string
  /** Another item that has to be owned first: the second step of an upgrade needs the first. */
  after?: string
}
export const catalogue: readonly Item[] = []
