import type { CarConfig } from '../config/car.ts'
import { game } from '../config/game.ts'
import type { StageConfig } from '../config/stage.ts'
import { neutral } from '../input/controls.ts'
import type { Ghost } from './ghost.ts'
import type { Rapier } from './ground.ts'
import { newRun, type Run } from './run.ts'
import { BY_HAND, isEvent, RESPAWN, SHIFT_UP, unpack, type Trace } from './trace.ts'

/**
 * Drives a trace in a second, invisible world and hands back the ghost. Works in slices so
 * it can run between frames. The clock comes from the simulation, not from the link: a
 * trace that does not finish in the time it claims is refused.
 */
export class Replay {
  ghost: Ghost | null = null
  done = false
  private race: Run
  private trace: Trace
  private at = 0
  private left = 0

  constructor(rapier: Rapier, stage: StageConfig, car: CarConfig, trace: Trace, like?: Run) {
    this.trace = trace
    this.race = newRun(rapier, stage, car, like)
    if (trace.physics !== game.physics) this.finish()
    else if (this.race.terrain) this.race.restart()
    else this.race.restart(trace.runs[0])
  }

  /** Simulate for about this many milliseconds. */
  advance(ms: number) {
    const until = performance.now() + ms
    while (!this.done) {
      for (let i = 0; i < 20 && !this.done; i++) this.tick()
      if (performance.now() >= until) return
    }
  }

  private tick() {
    const { race, trace } = this
    if (race.phase === 'countdown') return race.step(neutral())
    if (race.phase === 'finished') return this.finish()
    while (this.left === 0) {
      if (this.at >= trace.runs.length) return this.finish()
      const code = trace.runs[this.at]
      if (code === RESPAWN) race.respawn()
      else if (code === BY_HAND) race.byHands()
      else if (isEvent(code)) race.shift(code === SHIFT_UP ? 1 : -1)
      else this.left = trace.runs[this.at + 1]
      this.at += 2
    }
    this.left--
    race.step(unpack(trace.runs[this.at - 2]))
  }

  private finish() {
    const { race, trace } = this
    this.done = true
    if (race.phase === 'finished' && race.clock === trace.ticks) this.ghost = race.best
    race.sim.world.free()
  }
}
