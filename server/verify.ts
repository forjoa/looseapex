import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import { carById } from '../src/config/cars.ts'
import { game } from '../src/config/game.ts'
import { thePass, type StageConfig } from '../src/config/stage.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { dailyStage, isDay, today } from '../src/sim/daily.ts'
import { Replay } from '../src/sim/replay.ts'
import { decodeTrace } from '../src/sim/trace.ts'

/** The stage behind a board name, or null. */
export function stageOf(board: string): StageConfig | null {
  for (const fixed of [thePass, theBowl]) if (board === boardOf(fixed)) return fixed
  const day = board.slice(4, 14)
  if (!board.startsWith('day-') || !isDay(day) || day > today()) return null
  const stage = dailyStage(day)
  return board === boardOf(stage) ? stage : null
}

/** A day's board takes runs that day and the next: someone is always mid-run at midnight. */
export const isOpen = (board: string, now = Date.now()) =>
  !board.startsWith('day-') || board.slice(4, 14) >= today(now - 86_400_000)

export type Verdict = { ok: true; car: string; ticks: number; score: number | null } | { ok: false; why: 'version' | 'invalid' }

/** Drives the inputs again and believes only what comes out. */
export async function verify(stage: StageConfig, text: string): Promise<Verdict> {
  const trace = await decodeTrace(text)
  const car = carById(trace?.car ?? null)
  if (!trace || !car) return { ok: false, why: 'invalid' }
  if (trace.physics !== game.physics) return { ok: false, why: 'version' }
  await RAPIER.init()
  const replay = new Replay(RAPIER, stage, car, trace)
  while (!replay.done) replay.advance(100)
  if (!replay.ghost) return { ok: false, why: 'invalid' }
  return { ok: true, car: car.id, ticks: replay.ghost.ticks, score: replay.ghost.score ?? null }
}
