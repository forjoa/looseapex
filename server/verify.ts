import RAPIER from '@dimforge/rapier3d-compat'
import { carById } from '../src/config/cars.ts'
import { game } from '../src/config/game.ts'
import type { StageConfig } from '../src/config/stage.ts'
import { allStages } from '../src/config/stages.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { dailyStage, isDay, today } from '../src/sim/daily.ts'
import { rushStage } from '../src/sim/rush.ts'
import { Replay } from '../src/sim/replay.ts'
import { decodeTrace } from '../src/sim/trace.ts'

/** Boards that last a day, by the start of their name. */
const daily: Record<string, (day: string) => StageConfig> = { day: dailyStage, rush: rushStage }
const dayOf = (board: string) => board.match(/^(day|rush)-(.{10}):/)

/** The stage behind a board name, or null. */
export function stageOf(board: string): StageConfig | null {
  for (const fixed of allStages) if (board === boardOf(fixed)) return fixed
  const [, kind, day] = dayOf(board) ?? []
  if (!kind || !isDay(day) || day > today()) return null
  const stage = daily[kind](day)
  return board === boardOf(stage) ? stage : null
}

/** A day's board takes runs that day and the next: someone is always mid-run at midnight. */
export const isOpen = (board: string, now = Date.now()) => (dayOf(board)?.[2] ?? '9') >= today(now - 86_400_000)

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
