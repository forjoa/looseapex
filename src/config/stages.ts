import { theBowl } from './arena.ts'
import { theArdennes, theOldWood, theProvingGround, theQuarry } from './circuits.ts'
import { theCoast } from './coast.ts'
import { theHighway } from './highway.ts'
import { theDocks } from './docks.ts'
import { theForest } from './forest.ts'
import { theHills } from './hills.ts'
import { theMesa } from './mesa.ts'
import { theSerpent } from './serpent.ts'
import { thePass, type StageConfig } from './stage.ts'
import { theTouge } from './touge.ts'
import { inWeather, weathers, type Weather } from './weather.ts'
import { xalapa } from './xalapa.ts'

/** The stages that are always there, by the name they have in links. */
export const stages = { pass: thePass, serpent: theSerpent, coast: theCoast, forest: theForest, mesa: theMesa, bowl: theBowl, hills: theHills, proving: theProvingGround, ardennes: theArdennes, wood: theOldWood, quarry: theQuarry, touge: theTouge, docks: theDocks, xalapa, highway: theHighway } as const satisfies Record<string, StageConfig>
/** Where the weather can change. The mesa and the bowl have ground of their own. */
export const changeable: readonly string[] = ['pass', 'coast', 'forest'] satisfies (keyof typeof stages)[]
export const stageIn = (name: StageName, weather: Weather): StageConfig => inWeather(stages[name], changeable.includes(name) ? weather : 'dry')
/** Laps instead of roads, in the order they are offered. */
export const circuits = ['hills', 'proving', 'ardennes', 'wood', 'quarry'] as const satisfies (keyof typeof stages)[]
export const isCircuit = (name: string): name is (typeof circuits)[number] => (circuits as readonly string[]).includes(name)
/** Every stage that has a board all year round. */
export const allStages: readonly StageConfig[] = Object.keys(stages).flatMap((name) => (changeable.includes(name) ? weathers : (['dry'] as const)).map((w) => stageIn(name as StageName, w)))

/** Where the driver may choose the hour. Same road, same board: only the light changes. */
export const nightly: readonly string[] = ['touge', 'docks'] satisfies (keyof typeof stages)[]
export type StageName = keyof typeof stages
export const isStage = (name: string | null): name is StageName => name !== null && Object.hasOwn(stages, name)
