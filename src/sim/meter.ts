import { surfaces } from '../config/surfaces.ts'
import { buildOf, spentOn } from '../config/cars.ts'
import { economy as E, workshop, type Reason } from '../config/economy.ts'
import type { StageConfig } from '../config/stage.ts'
import type { RaceEvent } from './race.ts'
import { ROAD_STEP } from './road.ts'
import type { Run } from './run.ts'
import { clamp } from './util.ts'

/** Whole points per reason. What is not there is nothing. */
export type Earnings = Partial<Record<Reason, number>>
export const sumOf = (e: Earnings) => Object.values(e).reduce((a, b) => a + b, 0)

/** The fastest anybody goes on a road here, m/s. */
const TOP = 58

/**
 * Seconds the road would take somebody who is always at the limit of the grip: the yardstick for
 * pace, worked out from the road itself, so that every day's new one has it too.
 */
export function idealTime(run: Run) {
  if (!run.terrain || run.drift || run.cruise) return 0
  const { road } = run.terrain
  const [from, to] = [run.gates[0], run.gates[run.gates.length - 1]]
  const n = to - from
  const v = new Float64Array(n + 1)
  for (let i = 0; i <= n; i++) {
    const g = surfaces[road.surface[from + i]].grip * 9.81
    v[i] = Math.min(TOP, Math.sqrt((g * 0.85) / Math.max(Math.abs(road.curvature[from + i]), 1e-4)))
  }
  // Nobody gets to a speed at once, or rid of it.
  if (!run.rolling) v[0] = 4
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * 5 * ROAD_STEP))
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * 7 * ROAD_STEP))
  let t = 0
  for (let i = 1; i <= n; i++) t += (2 * ROAD_STEP) / (v[i] + v[i - 1])
  return t
}

/**
 * Counts what a run is worth while it is driven. It only ever reads the simulation, and only with
 * arithmetic that is the same everywhere, so the server gets the same number from the same inputs.
 * Points are only real once the run is finished: `done` is null until then.
 */
export class Meter {
  /** Finished and paid out: whole points by reason. */
  done: Earnings | null = null
  private run: Run
  private extra: number
  private ideal: number
  private drift = 0
  private pass = 0
  /** The furthest road sample so far. */
  private far = 0
  private speed = 0
  private hit = false

  constructor(run: Run, stage: Pick<StageConfig, 'id'>) {
    this.run = run
    this.extra = /^(day|rush|dare)-/.test(stage.id) ? E.daily : 1
    const { points, engine, tyres } = buildOf(run.vehicle.cfg)
    this.extra *= 1 - workshop.pays.point * Math.max(0, spentOn(points) - workshop.free) - (engine ? workshop.pays.engine : 0) - (tyres ? workshop.pays.tyres : 0)
    this.ideal = idealTime(run)
    this.reset()
  }

  private reset() {
    this.done = null
    this.drift = this.pass = this.speed = 0
    this.hit = false
    this.far = this.run.terrain && !this.run.drift ? this.run.gates[0] : 0
  }

  /** What there is so far, for the corner of the screen. */
  get sofar() {
    if (this.done) return sumOf(this.done)
    return Math.min(E.most, Math.floor((this.drift + this.pass + this.bowl) * this.extra))
  }

  private get bowl() {
    const { drift } = this.run
    return drift ? drift.points * E.drift.arena * (E.drift.idle + (1 - E.drift.idle) * Math.min(1, drift.cleared / E.drift.zones)) : 0
  }

  /** Every event of the run, in the order they come. */
  on(e: RaceEvent) {
    if (e.type === 'reset' || e.type === 'lap') this.reset()
    else if (e.type === 'respawn') this.speed = 0
    else if (e.type === 'pass') this.pass += E.pass[e.how] * Math.sqrt(e.multiplier)
    else if (e.type === 'finish') this.finish()
  }

  /** After every tick. */
  step() {
    const { run } = this
    if (run.phase !== 'racing' || !run.terrain || run.cruise || run.drift || run.rolling) return
    const v = run.vehicle
    const speed = Math.sqrt(v.forwardSpeed * v.forwardSpeed + v.sideSpeed * v.sideSpeed)
    if (this.speed - speed > E.hit) this.hit = true
    this.speed = speed
    const fresh = run.roadIndex - this.far
    if (fresh <= 0) return
    this.far = run.roadIndex
    const angle = Math.abs(v.slip)
    if (angle < E.drift.from || v.grounded < 2 || v.forwardSpeed < 1 || speed < E.drift.speed) return
    // A shortcut is not a slide: no more road than the car can have covered.
    this.drift += Math.min(fresh * ROAD_STEP, speed / 30) * E.drift.metre * clamp(angle / E.drift.full, 0, 1.2)
  }

  private finish() {
    const { run } = this
    const drift = this.drift + this.bowl
    let pace = 0
    if (run.terrain && this.ideal) {
      const km = ((run.gates[run.gates.length - 1] - run.gates[0]) * ROAD_STEP) / 1000
      const good = this.ideal / (run.clock / 60)
      pace = km * E.pace.km * clamp((good - E.pace.slow) / (E.pace.fast - E.pace.slow), E.pace.least, 1.2)
    }
    const clean = this.hit || run.penalties ? 0 : pace * E.clean
    const all = { drift, pass: this.pass, pace, clean }
    const sum = (drift + this.pass + pace + clean) * this.extra
    const share = this.extra * (sum > E.most ? E.most / sum : 1)
    this.done = {}
    for (const [why, n] of Object.entries(all)) if (Math.floor(n * share) > 0) this.done[why as keyof typeof all] = Math.floor(n * share)
  }
}
