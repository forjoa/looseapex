import { RULES, theHighway } from '../config/highway.ts'
import type { StageConfig } from '../config/stage.ts'
import { hash } from './daily.ts'
import { rng } from './util.ts'

/** Decides the roads: it must not change, or today becomes another day. */
const GENERATOR = 1

/**
 * Rush hour: one highway a day, the same bends and the same cars for everyone. It starts
 * somewhere else every day: in the city at night, in the desert at noon.
 */
export function rushStage(day: string): StageConfig {
  const seed = hash(`rush/${GENERATOR}/${day}`)
  const r = rng(seed)
  return {
    ...theHighway,
    id: `rush-${day}`,
    name: 'rush hour',
    version: RULES,
    seed: seed % 100_000,
    // 200 m into a kilometre: far enough from the tunnels that end every third one.
    startAt: Math.floor(r() * 18) * 1000 + 200,
    cars: 1 + Math.floor(r() * 0x3ffe),
  }
}
