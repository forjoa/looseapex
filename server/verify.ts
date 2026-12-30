import RAPIER from '@dimforge/rapier3d-compat'
import { carById } from '../src/config/cars.ts'
import { game } from '../src/config/game.ts'
import { endOf, startOf, type Everyday } from '../src/config/periods.ts'
import type { StageConfig } from '../src/config/stage.ts'
import { allStages } from '../src/config/stages.ts'
import { boardOf, isTuned } from '../src/sim/board-id.ts'
import { dailyStage, isDay, today } from '../src/sim/daily.ts'
import { dareStage } from '../src/sim/dare.ts'
import { rushStage } from '../src/sim/rush.ts'
import { Meter, type Earnings } from '../src/sim/meter.ts'
import { Replay, Rerun } from '../src/sim/replay.ts'
import { decodeTrace, type Trace } from '../src/sim/trace.ts'

/** Boards that last a few days, by the start of their name. */
const passing: Record<string, { kind: Everyday; stage: (day: string) => StageConfig }> = { day: { kind: 'daily', stage: dailyStage }, rush: { kind: 'rush', stage: rushStage }, dare: { kind: 'dare', stage: dareStage } }
const parts = (board: string) => board.match(/^(day|rush|dare)-(.{10}):/)
/** The first day after a board, or null for one that is always there. */
export function lastOf(board: string) {
  const [, what, day] = parts(board) ?? []
  return what && isDay(day) ? endOf(passing[what].kind, day) : null
}

/** The stage behind a board name, or null. */
export function stageOf(board: string): StageConfig | null {
  if (isTuned(board)) {
    // The highway is the same for every car, and so is the challenge.
    const plain = board.slice(0, -1)
    const stage = isTuned(plain) ? null : stageOf(plain)
    return stage?.endless || stage?.only ? null : stage
  }
  for (const fixed of allStages) if (board === boardOf(fixed)) return fixed
  const [, what, day] = parts(board) ?? []
  if (!what || !isDay(day) || day > today()) return null
  const { kind, stage: make } = passing[what]
  if (startOf(kind, day) !== day) return null
  const stage = make(day)
  return board === boardOf(stage) ? stage : null
}

/** It takes runs for one day more: someone is always mid-run at midnight. */
export const isOpen = (board: string, now = Date.now()) => (lastOf(board) ?? '9') >= today(now)

export type Verdict = { ok: true; car: string; ticks: number; score: number | null } | { ok: false; why: 'version' | 'invalid' }

/** The open class on its own boards, the standard car on the highway, and on the challenge nothing but the car of the day. */
const allowed = (stage: StageConfig, car: string, tuned: boolean) => !!carById(car)?.open === tuned && (!stage.only || car === stage.only) && (!stage.endless || !carById(car)?.tune)

/** Drives the inputs again and believes only what comes out. */
export async function verify(stage: StageConfig, text: string, tuned = false): Promise<Verdict> {
  const trace = await decodeTrace(text)
  const car = carById(trace?.car ?? null)
  if (!trace || !car || !allowed(stage, trace.car, tuned)) return { ok: false, why: 'invalid' }
  if (trace.physics !== game.physics) return { ok: false, why: 'version' }
  await RAPIER.init()
  const replay = new Replay(RAPIER, stage, car, trace)
  while (!replay.done) replay.advance(100)
  if (!replay.ghost) return { ok: false, why: 'invalid' }
  return { ok: true, car: trace.car, ticks: replay.ghost.ticks, score: replay.ghost.score ?? null }
}

export type Appraisal = { ok: true; car: string; ticks: number; score: number | null; earnings: Earnings } | { ok: false; why: 'version' | 'invalid' }

/** Drives it again with a meter on: what the run is worth, whatever anybody says it is. */
export async function appraise(stage: StageConfig, trace: Trace, tuned = false): Promise<Appraisal> {
  const car = carById(trace.car)
  if (!car || !allowed(stage, trace.car, tuned)) return { ok: false, why: 'invalid' }
  if (trace.physics !== game.physics) return { ok: false, why: 'version' }
  await RAPIER.init()
  const rerun = new Rerun(RAPIER, stage, car, trace)
  try {
    const { run } = rerun
    const meter = new Meter(run, stage)
    run.onEvent = (e) => meter.on(e)
    rerun.start()
    while (rerun.step()) meter.step()
    if (run.phase !== 'finished' || run.clock !== trace.ticks || !meter.done) return { ok: false, why: 'invalid' }
    const score = run.terrain ? (run.drift ? Math.floor(run.drift.points) : null) : Math.floor(run.points)
    return { ok: true, car: trace.car, ticks: run.clock, score, earnings: meter.done }
  } finally {
    rerun.free()
  }
}
