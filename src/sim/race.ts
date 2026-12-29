import type RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../config/car.ts'
import { keyOf } from '../config/cars.ts'
import { game } from '../config/game.ts'
import type { StageConfig } from '../config/stage.ts'
import { neutral, type Controls } from '../input/controls.ts'
import { Recorder, type Ghost } from './ghost.ts'
import { DriftScore, type ScoreEvent } from './drift-score.ts'
import type { Rapier } from './ground.ts'
import type { HighwayEvent } from './highway.ts'
import { addPropColliders, placeProps, type Props } from './props.ts'
import { Simulation, STEP } from './simulation.ts'
import { Terrain } from './terrain.ts'
import { BY_HAND, pack, RESPAWN, SHIFT_DOWN, SHIFT_UP, TraceRecorder, unpack, type Trace } from './trace.ts'
import { cos, hypot, sin } from './dmath.ts'

export type RacePhase = 'waiting' | 'countdown' | 'racing' | 'finished'

export type RaceEvent =
  | { type: 'reset' }
  | { type: 'beat'; left: number }
  | { type: 'go' }
  /** delta: ticks against the best run at this gate, null without one. */
  | { type: 'gate'; index: number; total: number; ticks: number; delta: number | null }
  /** Across the line at speed: the clock runs from here. */
  | { type: 'lap' }
  | { type: 'missed' }
  /** Back at the line without having driven all of the lap. */
  | { type: 'void' }
  | { type: 'respawn' }
  | ScoreEvent
  | HighwayEvent
  /** score: only in arenas, where `ticks` is just the length of the session. */
  | { type: 'finish'; score?: number; ticks: number; best: boolean; delta: number | null; rival: number | null; penalties: number }

const TICKS = Math.round(1 / STEP)
const BEAT = Math.round(game.countdownBeat * TICKS)

/** Longer than anyone needs to reach the line, ticks. Links and the server allow no more. */
export const MAX_RUN_UP = 50 * TICKS

/** The rules: countdown, clock, ordered gates, respawn with penalty, best-run ghost. */
export class Race {
  readonly terrain: Terrain
  readonly props: Props
  readonly sim: Simulation
  /** Points, in arenas only. */
  readonly drift: DriftScore | null
  /** Session length in ticks, in arenas only. */
  readonly limit: number
  /** Driving for its own sake: nothing is timed, counted or kept. */
  readonly cruise: boolean
  private lastSpeed = 0
  phase: RacePhase = 'waiting'
  /** Clock in physics ticks, penalties included. */
  clock = 0
  penalties = 0
  /** Next gate to pass; gate 0 is the start line. */
  next = 1
  best: Ghost | null = null
  /** Someone else's run to beat, from a link. */
  rival: Ghost | null = null
  splits: number[] = []
  /** Fractional road sample the car is at, for progress and help. */
  roadIndex = 0
  wrongWay = false
  onEvent: (e: RaceEvent) => void = () => {}

  /** Inputs of the last finished run, best or not. */
  last: Trace | null = null
  private car: string
  private countdown = 0
  private recorder = new Recorder()
  private trace = new TraceRecorder()
  private sides: number[] = []
  /** On the way to the line, before the clock runs. Ticks, or -1 once it does. */
  private runUp = -1
  private stuck = 0
  /** Ticks under water. */
  private wet = 0
  private warned = false

  constructor(rapier: Rapier, stage: StageConfig, car: CarConfig, world?: Pick<Race, 'terrain' | 'props'>) {
    this.car = keyOf(car)
    this.cruise = !!stage.cruise
    this.terrain = world?.terrain ?? new Terrain(stage)
    this.drift = stage.arena ? new DriftScore(stage.arena) : null
    this.limit = stage.arena ? stage.arena.seconds * TICKS : 0
    this.props = world?.props ?? placeProps(this.terrain, stage)
    this.sim = new Simulation(rapier, {
      start: this.terrain.start,
      surfaceAt: (x, z) => this.terrain.surfaceAt(x, z),
      heightAt: (x, z) => this.terrain.heightAt(x, z),
      addColliders: (r: Rapier, w: RAPIER.World) => {
        this.terrain.addColliders(r, w)
        addPropColliders(r, w, this.terrain, this.props)
      },
    }, car)
    this.sim.place(this.terrain.start)
    this.resetRun()
  }

  get vehicle() {
    return this.sim.vehicle
  }

  get gates() {
    return this.terrain.road.gates
  }

  /** The run the splits are measured against: a rival still ahead of us, else our own best. */
  get target(): Ghost | null {
    return this.rival && (!this.best || !this.beats(this.best, this.rival)) ? this.rival : this.best
  }

  /** Less time wins on a stage, more points win in an arena. */
  private beats(a: { ticks: number; score?: number }, b: Ghost) {
    return this.drift ? (a.score ?? 0) > (b.score ?? 0) : a.ticks < b.ticks
  }

  /** Back to the line, countdown already running. */
  restart() {
    this.sim.place(this.terrain.start)
    this.resetRun()
    if (this.cruise) {
      this.phase = 'racing'
      this.onEvent({ type: 'reset' })
      return
    }
    this.phase = 'countdown'
    this.countdown = BEAT * game.countdownBeats
    this.onEvent({ type: 'reset' })
    this.onEvent({ type: 'beat', left: game.countdownBeats })
  }

  /** Back to the last gate passed, for a price. */
  respawn() {
    if (this.phase !== 'racing') return
    this.trace.event(RESPAWN)
    this.putBack()
  }

  /** From now until the finish the driver changes gear. */
  byHands() {
    if (this.phase !== 'racing' || this.vehicle.manual) return
    this.trace.event(BY_HAND)
    this.vehicle.byHands()
  }
  shift(by: 1 | -1) {
    if (this.phase !== 'racing' || !this.vehicle.shift(by)) return
    this.trace.event(by > 0 ? SHIFT_UP : SHIFT_DOWN)
  }

  /** The run up to now, or all of it once it is over. null before there is one. */
  soFar(): Trace | null {
    return this.trace.empty ? null : this.trace.finish(game.physics, this.car, this.clock)
  }

  /** Where the clock has not started there is nothing to pay. */
  get rolling() {
    return this.runUp >= 0
  }

  private putBack() {
    const { manual } = this.vehicle
    if (this.rolling) {
      // On a cruise, back on the road right here.
      this.sim.place(this.cruise ? this.terrain.poseAt(this.roadIndex) : this.terrain.start)
      if (manual) this.vehicle.byHands()
      this.afterPlace()
      this.onEvent({ type: 'reset' })
      return
    }
    this.sim.place(this.terrain.poseAt(this.gates[this.next - 1] + (this.next === 1 && !this.terrain.road.lap ? -7 : 1)))
    if (manual) this.vehicle.byHands()
    const penalty = game.respawnPenalty * TICKS
    this.recorder.push(this.vehicle, penalty)
    this.clock += penalty
    this.penalties++
    this.afterPlace()
    this.onEvent({ type: 'respawn' })
  }

  step(controls: Controls) {
    if (this.phase === 'waiting') {
      this.sim.step({ ...neutral(), handbrake: true })
      return
    }
    if (this.phase === 'countdown') {
      this.sim.step({ ...neutral(), handbrake: true })
      this.countdown--
      if (this.countdown === 0) {
        this.phase = 'racing'
        this.onEvent({ type: 'go' })
      } else if (this.countdown % BEAT === 0) this.onEvent({ type: 'beat', left: this.countdown / BEAT })
      return
    }
    if (this.phase === 'finished') {
      // Roll out on the brakes behind the result.
      const moving = this.vehicle.forwardSpeed > 1.5
      this.sim.step({ ...neutral(), steer: moving ? controls.steer : 0, digital: controls.digital, brake: moving ? 0.45 : 0, handbrake: !moving })
      return
    }

    if (this.cruise) {
      // Kept as inputs only, for whoever wants a clip of it.
      const code = pack(controls)
      this.trace.push(code)
      this.sim.step(unpack(code))
      this.track()
      this.checkStuck()
      return
    }
    if (!this.rolling) this.recorder.push(this.vehicle)
    const code = pack(controls)
    this.trace.push(code)
    this.sim.step(unpack(code))
    if (this.rolling) return this.approach()
    this.clock++
    this.track()
    if (this.drift) this.scoreStep(this.drift)
    else this.checkGates()
    if (this.phase === 'racing') this.checkStuck()
  }

  /** The run-up to a flying lap. */
  private approach() {
    this.track()
    this.checkStuck()
    const { ahead, lateral } = this.gateSide(this.gates[0])
    const before = this.sides[0]
    this.sides[0] = ahead
    if (before < 0 && ahead >= 0 && Math.abs(lateral) < this.terrain.gateHalf(this.gates[0])) {
      this.runUp = -1
      this.sides = this.gates.map((g) => this.gateSide(g).ahead)
      this.onEvent({ type: 'lap' })
    } else if (++this.runUp > MAX_RUN_UP) {
      // Nobody is driving. Wait for whoever comes back.
      this.sim.place(this.terrain.start)
      this.resetRun()
      this.onEvent({ type: 'reset' })
    }
  }

  private scoreStep(drift: DriftScore) {
    const v = this.vehicle
    const speed = v.velocity.length()
    // Losing 4 m/s in one tick is not a slide, it is a barrel.
    const e = this.lastSpeed - speed > 4 ? drift.drop() : drift.step(v)
    this.lastSpeed = speed
    if (e) this.onEvent(e)
    if (this.clock < this.limit) return
    this.phase = 'finished'
    this.recorder.push(v)
    const score = Math.floor(drift.points)
    const against = (g: Ghost | null) => (g ? score - (g.score ?? 0) : null)
    const [delta, rival] = [against(this.best), against(this.rival)]
    this.last = this.trace.finish(game.physics, this.car, this.clock)
    const best = !this.best || this.beats({ ticks: this.clock, score }, this.best)
    if (best) this.best = { ...this.recorder.finish(this.clock, [], this.last), score }
    this.onEvent({ type: 'finish', ticks: this.clock, score, best, delta, rival, penalties: this.penalties })
  }

  private resetRun() {
    this.drift?.reset()
    this.phase = 'waiting'
    this.clock = 0
    this.penalties = 0
    this.next = 1
    this.runUp = this.terrain.road.lap ? 0 : -1
    this.splits = []
    this.recorder.reset()
    this.trace.reset()
    this.afterPlace()
  }

  private afterPlace() {
    this.lastSpeed = 0
    this.drift?.drop()
    this.stuck = 0
    this.wet = 0
    this.warned = false
    this.wrongWay = false
    this.sides = this.gates.map((g) => this.gateSide(g).ahead)
    this.track()
  }

  private track() {
    const p = this.vehicle.body.translation()
    const hit = this.terrain.locate(p.x, p.z)
    if (!hit || this.drift) return
    this.roadIndex = this.inLap(hit.index, this.next > this.gates.length / 2)
    const { yaw } = this.terrain.road
    const v = this.vehicle.velocity
    const along = v.x * sin(yaw[Math.round(hit.index)]) + v.z * cos(yaw[Math.round(hit.index)])
    this.wrongWay = along < -5
  }

  /** Run-up, line and way out share the same ground: which of them is meant depends on how far the lap is. */
  inLap(index: number, late: boolean) {
    const { lap, count, from } = this.terrain.road
    if (!lap) return index
    const round = (index - from) / lap
    if (!this.rolling && late) return round < 0.1 && index + lap < count ? index + lap : index
    return round > 0.5 && (this.rolling || round > 0.9) && index >= lap ? index - lap : index
  }

  /** Position of the car relative to a gate: ahead > 0 once past it. */
  private gateSide(g: number) {
    const { road } = this.terrain
    const p = this.vehicle.body.translation()
    const dx = p.x - road.x[g]
    const dz = p.z - road.z[g]
    const s = sin(road.yaw[g])
    const c = cos(road.yaw[g])
    return { ahead: dx * s + dz * c, lateral: dx * c - dz * s }
  }

  private checkGates() {
    const { gates } = this
    for (let i = 1; i < gates.length; i++) {
      const { ahead, lateral } = this.gateSide(gates[i])
      const crossed = this.sides[i] < 0 && ahead >= 0
      this.sides[i] = ahead
      if (!crossed) continue
      const inside = Math.abs(lateral) < this.terrain.gateHalf(gates[i])
      if (i === this.next && inside) {
        this.pass(i)
        return
      }
      if (this.terrain.circuit) {
        // Other parts of a circuit may lie right behind this one: only the next corner can be cut.
        if (i === gates.length - 1 && inside && this.next > 1) this.onEvent({ type: 'void' })
        else if (i === this.next && Math.abs(lateral) < 40 && !this.warned) {
          this.warned = true
          this.onEvent({ type: 'missed' })
        }
        continue
      }
      const nearby = Math.abs(lateral) < 60
      if (nearby && i >= this.next && !this.warned) {
        this.warned = true
        this.onEvent({ type: 'missed' })
      }
    }
  }

  private pass(i: number) {
    const last = this.gates.length - 1
    const against = (g: Ghost | null, t = i === last ? g?.ticks : g?.splits[i - 1]) => (t === undefined ? null : this.clock - t)
    this.next++
    this.warned = false
    if (i < last) {
      this.splits.push(this.clock)
      this.onEvent({ type: 'gate', index: i, total: last, ticks: this.clock, delta: against(this.target) })
      return
    }
    this.phase = 'finished'
    this.recorder.push(this.vehicle)
    const delta = against(this.best)
    this.last = this.trace.finish(game.physics, this.car, this.clock)
    const best = !this.best || this.clock < this.best.ticks
    if (best && this.clock < game.maxGhost * TICKS) this.best = this.recorder.finish(this.clock, this.splits, this.last)
    this.onEvent({ type: 'finish', ticks: this.clock, best, delta, rival: against(this.rival), penalties: this.penalties })
  }

  private checkStuck() {
    const v = this.vehicle
    const p = v.body.translation()
    const q = v.body.rotation()
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z)
    const upset = upY < 0.35 && hypot(v.velocity.x, v.velocity.y, v.velocity.z) < 4
    const fallen = p.y < this.terrain.heightAt(p.x, p.z) - 3
    this.stuck = upset ? this.stuck + STEP : 0
    const { sea } = this.terrain
    if (sea && p.y < sea.level - 0.4) {
      // Water stops a car quickly. It goes under for a moment, then it is over.
      this.wet++
      v.body.setLinvel({ x: v.velocity.x * 0.93, y: Math.max(v.velocity.y, -9) * 0.95, z: v.velocity.z * 0.93 }, true)
    } else this.wet = 0
    if (fallen || this.wet > 50 || this.stuck > game.autoRespawn) this.putBack()
  }
}
