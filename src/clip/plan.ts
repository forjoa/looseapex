import type { CarConfig } from '../config/car.ts'
import { physicsProblem } from './refuse.ts'
import type { StageConfig } from '../config/stage.ts'
import type { Rapier } from '../sim/ground.ts'
import { Rerun } from '../sim/replay.ts'
import type { Run } from '../sim/run.ts'
import type { Trace } from '../sim/trace.ts'
import { Track } from './track.ts'

const TICKS = 60
/** The longest clip of a road with an end, card included, and of one without, seconds. */
export const LONGEST = 60
export const ENDLESS = 30
/** After the finish: the car alone, and then with the card, seconds. */
export const TAIL = 0.7
export const CARD = 1.8
/** How long the car is followed after the finish, ticks. */
const ROLL = 300
/** Points are noted this often, ticks. */
const NOTE = 6

export type Pick = 'best' | 'last'
/** Which ticks of a run go into its clip, counted from the restart. */
export interface Part {
  from: number
  to: number
  /** Said to the player as it is. */
  what: string
  /** There were others to choose from. */
  choice: boolean
}

/** What a run was, found out by driving it once with nobody watching. */
export interface Scout {
  ticks: number
  /** The clock started here. */
  go: number
  /** Points every NOTE ticks, on the highway. */
  points: number[]
  finished: boolean
  /** Where it went, for the cameras. Goes on for a while after the finish, as the car does. */
  track: Track
}

/** Drives the whole run without a picture. `beat` is awaited now and then, and may throw to stop it. */
export async function scout(rapier: Rapier, stage: StageConfig, car: CarConfig, trace: Trace, like: Run, beat: (ticks: number) => Promise<void>): Promise<Scout> {
  const rerun = new Rerun(rapier, stage, car, trace, like)
  const { run } = rerun
  try {
    let go = 0
    const track = new Track()
    run.onEvent = (e) => {
      if (e.type === 'go' || e.type === 'lap') go = rerun.tick
      track.hear(e)
    }
    rerun.start()
    track.note(run)
    const points: number[] = []
    let until = performance.now() + 12
    const step = () => {
      if (!rerun.step()) return false
      track.note(run)
      return true
    }
    do {
      if (!run.terrain && rerun.tick % NOTE === 0) points[rerun.tick / NOTE] = run.points
      if (rerun.tick % 32 === 0 && performance.now() > until) {
        await beat(rerun.tick)
        until = performance.now() + 12
      }
    } while (step())
    // The clock at the end is the proof that this is the same run.
    if (run.clock !== trace.ticks) throw new Error(physicsProblem)
    const finished = run.phase === 'finished'
    track.end()
    if (go) track.add('launch', go - TICKS / 2, go + 2 * TICKS, go, 0)
    if (finished) for (let i = 0; i < ROLL; i++) {
      rerun.rollOut()
      track.note(run)
    }
    return { ticks: rerun.tick, go, points, finished, track }
  } finally {
    rerun.free()
  }
}

/** The stretch of `length` ticks that earned the most. Of equals, the later one: it ends closer to the end. */
export function richest(points: readonly number[], length: number) {
  const n = Math.round(length / NOTE)
  let best = 0
  for (let i = 0; i + n < points.length; i++) if (points[i + n] - points[i] >= points[best + n] - points[best]) best = i
  return best * NOTE
}

/** A road with an end is shown from start to finish, or as much of its end as fits. One without shows half a minute. `extra`: seconds that slow motion adds. */
export function partOf(s: Omit<Scout, 'track'>, kind: 'stage' | 'highway' | 'cruise', pick: Pick, extra = 0): Part {
  // Half a second of standing still, so that the start is one.
  const start = Math.max(0, s.go - TICKS / 2)
  const length = Math.round((kind === 'stage' ? LONGEST - (s.finished ? TAIL : 0) - CARD - extra : ENDLESS) * TICKS)
  if (s.ticks - start <= length) return { from: start, to: s.ticks, what: kind === 'cruise' ? 'your drive so far' : s.finished ? 'the whole run' : 'the run so far', choice: false }
  const seconds = Math.round(length / TICKS)
  if (kind === 'highway' && pick === 'best') {
    const from = Math.max(start, Math.min(richest(s.points, length), s.ticks - length))
    return { from, to: from + length, what: `the ${seconds} seconds that scored the most`, choice: true }
  }
  return { from: s.ticks - length, to: s.ticks, what: `the last ${seconds} seconds`, choice: kind === 'highway' }
}
