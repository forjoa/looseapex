import type { CarConfig } from './car.ts'
import type { StageConfig } from './stage.ts'
import { table } from '../sim/util.ts'

/** Goes up when the same driving is worth something else, or meets something else. Older boards stay as they are. */
export const RULES = 6

/** What turns a stage into a road without an end: lanes, traffic and one life. */
export const theHighway: StageConfig = {
  id: 'the highway',
  name: 'the highway',
  version: RULES,
  seed: 41,
  startAt: 0,
  finishBeforeEnd: 0,
  mood: 'dusk',
  sections: [],
  endless: true,
}

export const LANES = 4
export const LANE = 3.7
/** Sideways position of a lane's middle, metres left of the centre. Lane 0 is the fast one. */
export const laneAt = (lane: number) => ((LANES - 1) / 2 - lane) * LANE
/** Where the barriers stand: a narrow shoulder on the left, a wide one on the right. */
export const WALL_LEFT = 8.9
export const WALL_RIGHT = -10.6

export type Kind = 'hatch' | 'sedan' | 'suv' | 'sports' | 'van' | 'pickup' | 'bus' | 'lorry'
/** Width and length, metres, and how many of a hundred there are. */
export const kinds: Record<Kind, { width: number; length: number; share: number }> = {
  hatch: { width: 1.76, length: 4.0, share: 22 },
  sedan: { width: 1.82, length: 4.6, share: 27 },
  suv: { width: 1.92, length: 4.7, share: 16 },
  sports: { width: 1.9, length: 4.4, share: 5 },
  van: { width: 2.02, length: 5.5, share: 10 },
  pickup: { width: 1.96, length: 5.3, share: 8 },
  bus: { width: 2.5, length: 11.8, share: 4 },
  lorry: { width: 2.5, length: 14.2, share: 8 },
}

export const traffic = {
  /** Cruising speed per lane, m/s, fast lane first. */
  speeds: [35.5, 31.5, 28, 24.5],
  /** Cars exist this far ahead of the player and this far behind, metres. */
  ahead: 640,
  behind: 70,
  /** Whoever is faster than the player comes from this far back, with room to brake. */
  back: 170,
  /** Metres between cars in one lane: at the start, and once it is as bad as it gets. */
  spacing: [140, 46],
  /** Chance per second that a car near the player wants another lane, likewise. */
  restless: [0.02, 0.085],
  /** Metres of road until it is as bad as it gets. */
  worst: 12000,
  /** The rush hour is that many metres ahead of an ordinary run. */
  rush: 2500,
  /** Seconds of indicator before a car moves, and how fast it moves, m/s. */
  warning: 1.1,
  sidle: 1.75,
  /**
   * The one who changes lane in front of you and never looked. Seconds of driving between
   * two of them, from and to, and how many seconds away from the player it happens.
   */
  careless: { every: [28, 75], away: [1.9, 3] },
} as const

export const rush = {
  /** Rolling start, m/s. */
  start: 27,
  /** Full lock asks for this much pull to the side at speed, m/s^2: more than there is, so that half a thumb is still a lane change. */
  pull: { car: 26, bike: 22.5 },
  /** Metres between flanks. Closer than `close` counts, closer than `razor` counts a lot. */
  close: 1.25,
  razor: 0.5,
  points: { close: 100, razor: 250, threaded: 300 },
  /** Two passes, one on each side, within this many seconds are a thread through the needle. */
  thread: 0.9,
  /** For that, passing in the next lane is close enough, metres. */
  needle: 2.1,
  /** Passes for each step of the multiplier, and the most steps. */
  step: 2,
  most: 12,
  /** Seconds until the multiplier starts to crumble, then seconds per lost step. */
  hold: 4,
  crumble: 1.1,
  /** Boost: what a pass is worth, seconds a full tank lasts, push in m/s^2, speed it fades at. */
  fill: { close: 0.1, razor: 0.2, threaded: 0.25 },
  tank: 3.2,
  push: 9.5,
  boostTop: 92,
  /** Points per metre above this speed, m/s. */
  paying: 25,
  /** Harder than this into a barrier, m/s sideways, and the run is over: it takes a long, fast dive across every lane. */
  wall: 12.5,
  /** Softer than this into a car, m/s, is a nudge. */
  nudge: 4,
  /** The hard shoulder is for breakdowns. From this far off the centre, metres, the car is on it. */
  shoulder: 7.1,
  /**
   * Seconds on it, in one go, until the police turn up, and seconds off it until they leave.
   * From then on it pays nothing and costs your speed in km/h, in points a second, once
   * more for every second it goes on, up to `most` times.
   */
  police: { after: 60, leave: 2, least: 60, most: 10 },
  /** Metres that make a rush hour count for the streak. */
  counts: 1000,
  /** Runs longer than this cannot be driven again by the server, ticks. */
  longest: 60 * 900,
  medals: { bronze: 3_000, silver: 15_000, gold: 60_000, legend: 200_000 },
} as const
export type Medal = keyof typeof rush.medals
export const medalFor = (score: number): Medal | null =>
  (Object.entries(rush.medals).filter(([, need]) => score >= need).at(-1)?.[0] as Medal) ?? null

/** Any car, geared and glued for a motorway: about 225 km/h without boost, whatever it is. */
export function onHighway(cfg: CarConfig): CarConfig {
  const { drivetrain: d, tyres, body } = cfg
  const push = (d.power / body.mass) * 0.35 + 250
  const top = 60 + (d.power / body.mass - 140) * 0.03
  const power = push * body.mass
  const base = cfg.wheels.frontZ - cfg.wheels.rearZ
  const pull = cfg.leans ? rush.pull.bike : rush.pull.car
  // Less lock the faster it goes, so that a tap is always about the same nudge.
  const lock = [0, 10, 16, 24, 32, 40, 50, 60, 75, 95].map((v) => [v, Math.min(table(cfg.steering.lock, v), (base * pull) / Math.max(v * v, 1) + 0.006)] as const)
  return {
    ...cfg,
    // Sharp tyres: they bite at once, and dodging is a matter of tenths.
    tyres: { ...tyres, gripFront: Math.max(tyres.gripFront, 1.02) * 1.65, gripRear: Math.max(tyres.gripRear, 1.06) * 1.78, peak: 0.45 },
    steering: { ...cfg.steering, lock: lock as unknown as CarConfig['steering']['lock'], rateIn: 7, rateOut: 14, rateSpeedLoss: 0, keyCurve: 1.4 },
    // Glued down already: none of what helps a car round a corner on a road.
    help: { ...cfg.help, calm: 3.5, steady: 0, corner: 0, plough: 1, ploughFrom: 1, ploughOver: 0.5, ploughFree: 0 },
    suspension: { ...cfg.suspension, rollInfluence: Math.min(cfg.suspension.rollInfluence, 0.4) },
    drivetrain: { ...d, power, maxForce: d.maxForce * 1.15, drag: power / (top * top * top), gears: [17, 28, 40, 52, 66, 96] },
  }
}
