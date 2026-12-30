// What a good drive is on every road in every car, for the targets of the daily challenge.
// Usage: node tools/dares.ts > src/config/dares.ts   (a minute or two: every road is driven many times, one process each; JOBS=3 on a small machine)
import { spawn } from 'node:child_process'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { game } from '../src/config/game.ts'
import { stageIn, type StageName } from '../src/config/stages.ts'
import type { Weather } from '../src/config/weather.ts'
import { Race } from '../src/sim/race.ts'
import { arenaBot, backingOff, keyboardBot, skills } from './bot.ts'

const roads = ['pass dry', 'serpent dry', 'coast dry', 'bowl dry', 'forest dry', 'hills dry', 'mesa dry', 'coast rain', 'proving dry', 'pass snow', 'quarry dry', 'forest rain', 'wood dry']
const drivers = ['crossover', 'boxer', 'hatch', 'coupe', 'roadster', 'truck']

if (process.argv[2]) {
  await RAPIER.init()
  const [name, weather] = process.argv[2].split(' ') as [StageName, Weather]
  const stage = stageIn(name, weather)
  let world: Race | undefined
  const out: Record<string, number> = {}
  for (const id of drivers) {
    const race = new Race(RAPIER, stage, cars[id], world)
    world ??= race
    const got: number[] = []
    for (let n = 1; n <= 6; n++) {
      race.restart()
      const bot = race.drift ? arenaBot(race, skills.expert, n) : backingOff(race, keyboardBot(race, n > 4 ? skills.average : skills.expert, n))
      let [idle, bad] = [0, false]
      race.onEvent = (e) => { if (e.type === 'void' || e.type === 'missed') bad = true }
      for (let i = 0; i < 60 * 260 && race.phase !== 'finished' && !bad; i++) {
        race.step(bot())
        idle = race.phase === 'racing' && Math.abs(race.vehicle.forwardSpeed) < 1 ? idle + 1 : 0
        if (idle > 200) bad = true
      }
      if (!bad && race.phase === 'finished') got.push(race.drift ? race.drift.points : race.clock)
    }
    got.sort((a, b) => a - b)
    if (!got.length) continue
    // Between what a very good driver does and what an ordinary one does: within reach after a few tries.
    // In the bowl the drivers here never let go of a circle once they have it, and people do.
    if (race.drift) out[id] = Math.floor((got[got.length >> 1] * 0.4) / 500) * 500
    else out[id] = Math.ceil((got[0] * 1.1) / 30) * 30
    console.error(process.argv[2], id, got.map((t) => (race.drift ? Math.round(t) : (t / 60).toFixed(1))).join(' '), '->', race.drift ? out[id] : out[id] / 60)
  }
  console.log(JSON.stringify(out))
} else {
  const table: Record<string, string> = {}
  // The longest first, so that none is left over at the end.
  const left = ['wood dry', 'hills dry', 'forest rain', 'forest dry', ...roads.filter((r) => !/wood|hills|forest/.test(r))]
  const one = (road: string) => new Promise<void>((done) => {
    const p = spawn(process.execPath, [import.meta.filename, road], { stdio: ['ignore', 'pipe', 'inherit'] })
    let text = ''
    p.stdout.on('data', (d) => (text += d))
    p.on('close', () => { table[road] = text.trim(); done() })
  })
  await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 6) }, async () => { while (left.length) await one(left.shift()!) }))
  console.log(`/** Written by tools/dares.ts. Ticks to stay under, or points to reach in the bowl, for a standard car on this physics. */
export const PHYSICS = ${game.physics}
export const targets: Readonly<Record<string, Readonly<Record<string, number>>>> = {
${roads.map((r) => `  '${r}': ${table[r].replace(/"/g, '').replace(/([:,])/g, '$1 ')},`).join('\n')}
}`)
}
