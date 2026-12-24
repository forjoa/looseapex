import type RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../config/car.ts'
import { game } from '../config/game.ts'
import type { StageConfig } from '../config/stage.ts'
import { neutral, type Controls } from '../input/controls.ts'
import { Recorder, type Ghost } from './ghost.ts'
import type { Rapier } from './ground.ts'
import { addPropColliders, placeProps, type Props } from './props.ts'
import { Simulation, STEP } from './simulation.ts'
import { Terrain } from './terrain.ts'

export type RacePhase = 'waiting' | 'countdown' | 'racing' | 'finished'

export type RaceEvent =
  | { type: 'reset' }
  | { type: 'beat'; left: number }
  | { type: 'go' }
  /** delta: ticks against the best run at this gate, null without one. */
  | { type: 'gate'; index: number; total: number; ticks: number; delta: number | null }
  | { type: 'missed' }
  | { type: 'respawn' }
  | { type: 'finish'; ticks: number; best: boolean; delta: number | null; penalties: number }

const TICKS = Math.round(1 / STEP)
const BEAT = Math.round(game.countdownBeat * TICKS)

/** The rules: countdown, clock, ordered gates, respawn with penalty, best-run ghost. */
export class Race {
  readonly terrain: Terrain
  readonly props: Props
  readonly sim: Simulation
  phase: RacePhase = 'waiting'
  /** Clock in physics ticks, penalties included. */
  clock = 0
  penalties = 0
  /** Next gate to pass; gate 0 is the start line. */
  next = 1
  best: Ghost | null = null
  splits: number[] = []
  /** Fractional road sample the car is at, for progress and help. */
  roadIndex = 0
  wrongWay = false
  onEvent: (e: RaceEvent) => void = () => {}

  private countdown = 0
  private recorder = new Recorder()
  private sides: number[] = []
  private stuck = 0
  private warned = false

  constructor(rapier: Rapier, stage: StageConfig, car: CarConfig) {
    this.terrain = new Terrain(stage)
    this.props = placeProps(this.terrain, stage)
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

  /** Back to the line, countdown already running. */
  restart() {
    this.sim.place(this.terrain.start)
    this.resetRun()
    this.phase = 'countdown'
    this.countdown = BEAT * game.countdownBeats
    this.onEvent({ type: 'reset' })
    this.onEvent({ type: 'beat', left: game.countdownBeats })
  }

  /** Back to the last gate passed, for a price. */
  respawn() {
    if (this.phase !== 'racing') return
    this.sim.place(this.terrain.poseAt(this.gates[this.next - 1] + (this.next === 1 ? -3 : 1)))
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

    this.recorder.push(this.vehicle)
    this.sim.step(controls)
    this.clock++
    this.track()
    this.checkGates()
    if (this.phase === 'racing') this.checkStuck()
  }

  private resetRun() {
    this.phase = 'waiting'
    this.clock = 0
    this.penalties = 0
    this.next = 1
    this.splits = []
    this.recorder.reset()
    this.afterPlace()
  }

  private afterPlace() {
    this.stuck = 0
    this.warned = false
    this.wrongWay = false
    this.sides = this.gates.map((g) => this.gateSide(g).ahead)
    this.track()
  }

  private track() {
    const p = this.vehicle.body.translation()
    const hit = this.terrain.locate(p.x, p.z)
    if (!hit) return
    this.roadIndex = hit.index
    const { yaw } = this.terrain.road
    const v = this.vehicle.velocity
    const along = v.x * Math.sin(yaw[Math.round(hit.index)]) + v.z * Math.cos(yaw[Math.round(hit.index)])
    this.wrongWay = along < -5
  }

  /** Position of the car relative to a gate: ahead > 0 once past it. */
  private gateSide(g: number) {
    const { road } = this.terrain
    const p = this.vehicle.body.translation()
    const dx = p.x - road.x[g]
    const dz = p.z - road.z[g]
    const s = Math.sin(road.yaw[g])
    const c = Math.cos(road.yaw[g])
    return { ahead: dx * s + dz * c, lateral: dx * c - dz * s }
  }

  private checkGates() {
    const { gates } = this
    for (let i = 1; i < gates.length; i++) {
      const { ahead, lateral } = this.gateSide(gates[i])
      const crossed = this.sides[i] < 0 && ahead >= 0
      this.sides[i] = ahead
      if (!crossed) continue
      const inside = Math.abs(lateral) < this.terrain.road.half[gates[i]] + game.gateMargin
      if (i === this.next && inside) {
        this.pass(i)
        return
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
    const reference = i === last ? this.best?.ticks : this.best?.splits[i - 1]
    const delta = reference === undefined ? null : this.clock - reference
    this.next++
    this.warned = false
    if (i < last) {
      this.splits.push(this.clock)
      this.onEvent({ type: 'gate', index: i, total: last, ticks: this.clock, delta })
      return
    }
    this.phase = 'finished'
    this.recorder.push(this.vehicle)
    const best = !this.best || this.clock < this.best.ticks
    if (best && this.clock < game.maxGhost * TICKS) this.best = this.recorder.finish(this.clock, this.splits)
    this.onEvent({ type: 'finish', ticks: this.clock, best, delta, penalties: this.penalties })
  }

  private checkStuck() {
    const v = this.vehicle
    const p = v.body.translation()
    const q = v.body.rotation()
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z)
    const upset = upY < 0.35 && Math.hypot(v.velocity.x, v.velocity.y, v.velocity.z) < 4
    const fallen = p.y < this.terrain.heightAt(p.x, p.z) - 3
    this.stuck = upset ? this.stuck + STEP : 0
    if (fallen || this.stuck > game.autoRespawn) this.respawn()
  }
}
