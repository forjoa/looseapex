import { theBowl } from './arena.ts'
import { theCoast } from './coast.ts'
import { theHighway } from './highway.ts'
import { theForest } from './forest.ts'
import { theMesa } from './mesa.ts'
import { thePass, type StageConfig } from './stage.ts'
import { inWeather, weathers, type Weather } from './weather.ts'

/** The stages that are always there, by the name they have in links. */
export const stages = { pass: thePass, coast: theCoast, forest: theForest, mesa: theMesa, bowl: theBowl, highway: theHighway } as const satisfies Record<string, StageConfig>
/** Where the weather can change. The mesa and the bowl have ground of their own. */
export const changeable: readonly string[] = ['pass', 'coast', 'forest'] satisfies (keyof typeof stages)[]
export const stageIn = (name: StageName, weather: Weather): StageConfig => inWeather(stages[name], changeable.includes(name) ? weather : 'dry')
/** Every stage that has a board all year round. */
export const allStages: readonly StageConfig[] = Object.keys(stages).flatMap((name) => (changeable.includes(name) ? weathers : (['dry'] as const)).map((w) => stageIn(name as StageName, w)))

export type StageName = keyof typeof stages
export const isStage = (name: string | null): name is StageName => name !== null && Object.hasOwn(stages, name)
