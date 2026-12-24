// Drives whole stages headless with key-only bots. Usage: node tools/stage-run.ts [runs] [verbose]
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { stageIn, type StageName } from '../src/config/stages.ts'
import type { Weather } from '../src/config/weather.ts'
import { Race } from '../src/sim/race.ts'
import { backingOff, keyboardBot, skills } from './bot.ts'

const stage = stageIn((process.env.STAGE ?? 'pass') as StageName, (process.env.WEATHER ?? 'dry') as Weather)

const car = cars[process.env.CAR ?? 'crossover']

await RAPIER.init()
const runs = Number(process.argv[2] ?? 4)
const verbose = process.argv.includes('verbose')
let failed = 0
for (const [name, skill] of Object.entries(skills)) {
  const race = new Race(RAPIER, stage, car)
  if (name === 'expert') console.log(`trees ${race.props.trees.length} rocks ${race.props.rocks.length} rails ${race.props.rails.length} colliders ${race.sim.world.colliders.len()}`)
  for (let n = 1; n <= runs; n++) {
    race.best = null
    race.restart()
    const bot = backingOff(race, keyboardBot(race, skill, n + Number(process.env.SEED ?? 0)))
    const log: string[] = []
    let [spins, spun, top, off, air, maxAir, worst, contact, idle] = [0, false, 0, 0, 0, 0, 0, 0, 0]
    let missed = 0
    race.onEvent = (e) => {
      if (e.type === 'missed') missed++
      if (e.type === 'gate') log.push((e.ticks / 60).toFixed(1))
    }
    let sums: Record<string, number[]> = {}
    for (let i = 0; i < 60 * 300 && race.phase !== 'finished'; i++) {
      race.step(bot())
      if (race.phase !== 'racing') continue
      const v = race.vehicle
      const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
      top = Math.max(top, speed)
      const slip = Math.abs(Math.atan2(v.sideSpeed, v.forwardSpeed))
      if (speed > 3) worst = Math.max(worst, slip)
      if (speed > 3 && slip > 1.75 && !spun) { spins++; spun = true; if (verbose) console.log(`   spin at ${(race.roadIndex * 2).toFixed(0)} m, ${(speed * 3.6).toFixed(0)} km/h`) }
      if (slip < 0.5) spun = false
      const surf = v.wheels[3].surface
      ;(sums[surf] ??= []).push(speed)
      if (!['asphalt', 'dirt', 'snow', 'sand', 'rock', 'mud', 'wet', 'wetDirt'].includes(surf)) off++
      air = v.grounded === 0 ? air + 1 : 0
      maxAir = Math.max(maxAir, air)
      idle = speed < 1 ? idle + 1 : 0
      // A stuck human would go back to the checkpoint after a few seconds; so does the bot.
      if (idle > 60 * 3 || missed) { if (verbose) console.log(`   ${missed ? 'missed gate' : 'stuck'} at ${(race.roadIndex * 2).toFixed(0)} m`); race.respawn(); idle = 0; missed = 0; contact++ }
    }
    const done = race.phase === 'finished'
    if (!done) failed++
    const avg = Object.entries(sums).filter(([, a]) => a.length > 60).map(([k, a]) => `${k} ${((a.reduce((x, y) => x + y) / a.length) * 3.6).toFixed(0)}`).join(' ')
    console.log(`${name} #${n}: ${done ? (race.clock / 60).toFixed(2) + 's' : 'DNF at ' + (race.roadIndex * 2).toFixed(0) + ' m'} spins ${spins} respawns ${race.penalties} off-road ${(off / 60).toFixed(1)}s top ${(top * 3.6).toFixed(0)} air ${(maxAir / 60).toFixed(2)}s | avg km/h ${avg}${verbose ? ' | ' + log.join(' ') : ''}`)
  }
}
process.exit(failed ? 1 : 0)
