import { targets } from '../config/dares.ts'
import { startOf, turnOf } from '../config/periods.ts'
import { stageIn, type StageName } from '../config/stages.ts'
import type { StageConfig } from '../config/stage.ts'
import type { Weather } from '../config/weather.ts'
import { hash } from './daily.ts'
import { rng } from './util.ts'

/** Decides which comes when: it must not change, or the one that is on becomes another. */
const GENERATOR = 1
const roads = Object.keys(targets)

/** The roads in another order every time round: each comes up once before any comes back. */
function order(round: number) {
  const r = rng(hash(`dare/${GENERATOR}/round/${round}`))
  const list = [...roads]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** The featured challenge: one road, one car, one mark to reach, the same for everyone in the world, for three days. */
export function dareStage(on: string): StageConfig {
  const day = startOf('dare', on)
  const n = turnOf('dare', day)
  const round = Math.floor(n / roads.length)
  const list = order(round)
  // Never the same road twice running, not even where one round ends and the next begins. The last one stays last.
  if (order(round - 1).at(-1) === list[0]) [list[0], list[1]] = [list[1], list[0]]
  const road = list[n - round * roads.length]
  const [name, sky] = road.split(' ') as [StageName, Weather]
  const cars = Object.keys(targets[road])
  const only = cars[Math.floor(rng(hash(`dare/${GENERATOR}/car/${day}`))() * cars.length)]
  const stage = stageIn(name, sky)
  return { ...stage, id: `dare-${day}`, title: stage.title ?? stage.name, card: name, only, target: targets[road][only] }
}

/** Ticks to stay under, or points to reach. */
export const meets = (stage: Pick<StageConfig, 'target' | 'arena'>, run: { ticks: number; score?: number }) =>
  stage.target !== undefined && (stage.arena ? (run.score ?? 0) >= stage.target : run.ticks <= stage.target)
