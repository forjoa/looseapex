import type { CarConfig } from '../config/car.ts'
import { game } from '../config/game.ts'
import type { StageConfig } from '../config/stage.ts'
import { neutral } from '../input/controls.ts'
import type { Ghost } from './ghost.ts'
import type { Rapier } from './ground.ts'
import { newRun, type Run } from './run.ts'
import { BY_HAND, isEvent, RESPAWN, SHIFT_UP, unpack, type Trace } from './trace.ts'

/** A trace, driven again in a world of its own, one tick at a time. */
export class Rerun {
  readonly run: Run
  /** Ticks since the restart, countdown included. */
  tick = 0
  private trace: Trace
  private at = 0
  private left = 0

  constructor(rapier: Rapier, stage: StageConfig, car: CarConfig, trace: Trace, like?: Run) {
    this.trace = trace
    this.run = newRun(rapier, stage, car, like)
  }

  /** Apart from the constructor, so that whoever wants to hear of it can listen first. */
  start() {
    if (this.run.terrain) this.run.restart()
    else this.run.restart(this.trace.runs[0])
  }

  /** False when there is nothing left of the trace. A run that is over may roll on: call `step` for that. */
  step(): boolean {
    const { run, trace } = this
    if (run.phase === 'countdown') {
      run.step(neutral())
      this.tick++
      return true
    }
    if (run.phase === 'finished') return false
    while (this.left === 0) {
      if (this.at >= trace.runs.length) return false
      const code = trace.runs[this.at]
      if (code === RESPAWN) run.respawn()
      else if (code === BY_HAND) run.byHands()
      else if (isEvent(code)) run.shift(code === SHIFT_UP ? 1 : -1)
      else this.left = trace.runs[this.at + 1]
      this.at += 2
    }
    this.left--
    run.step(unpack(trace.runs[this.at - 2]))
    this.tick++
    return true
  }

  /** Behind the result. */
  rollOut() {
    this.run.step(neutral())
  }

  free() {
    this.run.sim.world.free()
  }
}

/**
 * Drives a trace in a second, invisible world and hands back the ghost. Works in slices so
 * it can run between frames. The clock comes from the simulation, not from the link: a
 * trace that does not finish in the time it claims is refused.
 */
export class Replay {
  ghost: Ghost | null = null
  done = false
  private rerun: Rerun
  private trace: Trace

  constructor(rapier: Rapier, stage: StageConfig, car: CarConfig, trace: Trace, like?: Run) {
    this.trace = trace
    this.rerun = new Rerun(rapier, stage, car, trace, like)
    if (trace.physics !== game.physics) this.finish()
    else this.rerun.start()
  }

  /** Simulate for about this many milliseconds. */
  advance(ms: number) {
    const until = performance.now() + ms
    while (!this.done) {
      for (let i = 0; i < 20 && !this.done; i++) if (!this.rerun.step()) this.finish()
      if (performance.now() >= until) return
    }
  }

  private finish() {
    const { trace, rerun: { run } } = this
    this.done = true
    if (run.phase === 'finished' && run.clock === trace.ticks) this.ghost = run.best
    this.rerun.free()
  }
}
