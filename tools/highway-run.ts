// How long bots last on the highway and what they score. Usage: [CAR=hatch] node tools/highway-run.ts [runs] [minutes]
import RAPIER from '@dimforge/rapier3d-compat'
import { carById } from '../src/config/cars.ts'
import { theHighway } from '../src/config/highway.ts'
import { Highway } from '../src/sim/highway.ts'
import { highwayBot } from './bot.ts'

await RAPIER.init()
const runs = Number(process.argv[2] ?? 6)
const limit = Number(process.argv[3] ?? 5) * 3600
const run = new Highway(RAPIER, theHighway, carById(process.env.CAR ?? 'crossover')!)
for (const [name, nerve, late] of [['expert', 0.9, 3], ['average', 0.5, 10], ['novice', 0.15, 22]] as const) {
  const t = performance.now()
  let ticks = 0
  for (let seed = 1; seed <= runs; seed++) {
    run.best = null
    run.restart(seed * 977)
    const bot = highwayBot(run, nerve, late, seed)
    const seen: Record<string, number> = {}
    let into = ''
    run.onEvent = (e) => {
      seen[e.type === 'pass' ? e.how : e.type] = (seen[e.type === 'pass' ? e.how : e.type] ?? 0) + 1
      if (e.type === 'crash') into = e.into ? `${e.into.kind}${e.into.to !== e.into.lane ? ' changing lanes' : ''} at ${Math.round((run.vehicle.forwardSpeed) * 3.6)}` : 'the barrier'
    }
    while (run.phase !== 'finished' && run.clock < limit) run.step(bot())
    ticks += run.clock
    console.log(`${name.padEnd(8)} ${(run.clock / 60).toFixed(0).padStart(4)} s ${(run.distance / 1000).toFixed(1)} km ${Math.floor(run.points).toLocaleString('en-GB').padStart(9)} top ${Math.round(run.topSpeed * 3.6)} x${run.bestMultiplier} close ${seen.close ?? 0} razor ${seen.razor ?? 0} threaded ${seen.threaded ?? 0} scrapes ${seen.scrape ?? 0} -> ${into || 'still going'}`)
  }
  console.log(`  ${((performance.now() - t) / ticks).toFixed(3)} ms a tick`)
}
