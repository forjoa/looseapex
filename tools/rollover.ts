// Where cars end up on their roof or side. Usage: STAGE=mesa node tools/rollover.ts [seeds] [skill]
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { stageIn, type StageName } from '../src/config/stages.ts'
import type { Weather } from '../src/config/weather.ts'
import { Race } from '../src/sim/race.ts'
import { keyboardBot, skills } from './bot.ts'

await RAPIER.init()
const only = process.env.CAR
for (const car of Object.values(cars).filter((c) => !only || c.id === only)) {
  const race = new Race(RAPIER, stageIn((process.env.STAGE ?? 'mesa') as StageName, (process.env.WEATHER ?? 'dry') as Weather), car)
  const seeds = Number(process.argv[2] ?? 6)
  const falls: string[] = []
  for (let seed = 1; seed <= seeds; seed++) {
    race.best = null
    race.restart()
    const bot = keyboardBot(race, skills[process.argv[3] ?? 'expert'], seed)
    let [down, idle, missed] = [false, 0, false]
    let flight = ''
    race.onEvent = (e) => { if (e.type === 'missed') missed = true }
    for (let i = 0; i < 18000 && race.phase !== 'finished'; i++) {
      race.step(bot())
      const v = race.vehicle
      const q = v.rotation
      const up = 1 - 2 * (q.x * q.x + q.z * q.z)
      if (v.grounded === 4) flight = `${(race.roadIndex * 2).toFixed(0)} m at ${(v.velocity.length() * 3.6).toFixed(0)} km/h, slip ${v.arcade.slip.toFixed(2)}`
      if (up < 0.35 && !down) { down = true; falls.push(`#${seed} ${flight}`) }
      if (up > 0.8) down = false
      idle = race.phase === 'racing' && Math.abs(v.forwardSpeed) < 1 ? idle + 1 : 0
      if (missed || idle > 180) { race.respawn(); missed = false; idle = 0 }
    }
  }
  console.log(`${car.id}: ${falls.length} in ${seeds} runs`, falls.join(' | '))
}
