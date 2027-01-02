// What the parts of the workshop do: the same driver, road and car with every engine and tyre. Usage: node tools/parts.ts touge roadster,sedan [skill] [,.sport,~hyper]
import RAPIER from '@dimforge/rapier3d-compat'
import { carById, cars } from '../src/config/cars.ts'
import { workshop } from '../src/config/economy.ts'
import { stages } from '../src/config/stages.ts'
import { Race } from '../src/sim/race.ts'
import { keyboardBot, skills } from './bot.ts'

await RAPIER.init()
const [road, only = 'roadster', skill = 'expert'] = process.argv.slice(2)
const stage = stages[road as keyof typeof stages]
for (const id of only.split(',')) {
  const names = (process.argv[5]?.split(',').map((t) => (t ? `${id}+00000${t}` : id)) ?? [id, ...Object.keys(workshop.tyres).map((t) => `${id}+00000.${t}`), ...Object.keys(workshop.engines).filter((e) => e !== id).map((e) => `${id}+00000~${e}`)]).filter((n) => carById(n))
  for (const name of names) {
    const race = new Race(RAPIER, stage, carById(name) ?? cars[id])
    const times: number[] = []
    let [top, hundred, back, flips] = [0, 0, 0, 0]
    race.onEvent = (e) => { if (e.type === 'reset') back++ }
    for (const seed of [1, 2, 3]) {
      race.restart()
      const bot = keyboardBot(race, skills[skill as keyof typeof skills], seed)
      for (let i = 0; i < 60 * 240 && race.phase !== 'finished'; i++) {
        race.step(bot())
        const v = race.vehicle.forwardSpeed
        top = Math.max(top, v)
        if (seed === 1 && !hundred && v > 100 / 3.6) hundred = race.clock / 60
        const { x, z } = race.vehicle.body.rotation()
        if (1 - 2 * (x * x + z * z) < 0.2) flips++
      }
      times.push(race.phase === 'finished' ? race.clock / 60 : NaN)
    }
    console.log(road.padEnd(8), name.padEnd(30), times.map((t) => t.toFixed(2)).join(' '), 'to 100', hundred.toFixed(1), 'top', Math.round(top * 3.6), 'resets', back, 'upside down', (flips / 60).toFixed(1))
  }
}
