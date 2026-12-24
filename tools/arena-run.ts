// Scores bots in the drift arena, per car. Usage: [CAR=coupe] node tools/arena-run.ts [seeds]
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import { cars } from '../src/config/cars.ts'
import { neutral } from '../src/input/controls.ts'
import { Race } from '../src/sim/race.ts'
import { arenaBot, skills } from './bot.ts'

await RAPIER.init()
for (const car of Object.values(cars).filter((c) => !process.env.CAR || c.id === process.env.CAR)) {
  const race = new Race(RAPIER, theBowl, car)
  if (car.id === 'crossover') console.log(`trees ${race.props.trees.length} rocks ${race.props.rocks.length} grid ${race.terrain.nx}x${race.terrain.nz}`)
  for (const name of ['expert', 'average', 'novice', 'donut', 'straight']) {
    const out: string[] = []
    for (let seed = 1; seed <= Number(process.argv[2] ?? 3); seed++) {
      race.restart()
      let [drops, top, hits] = [0, 1, 0]
      race.onEvent = (e) => { if (e.type === 'dropped') drops++ }
      const bot = skills[name] ? arenaBot(race, skills[name], seed) : null
      let t = 0
      while (race.phase !== 'finished') {
        t++
        race.step(bot ? bot() : name === 'straight' ? { ...neutral(), throttle: 1 } : { ...neutral(), throttle: 1, steer: t > 420 ? 1 : 0, handbrake: t > 420 && t < 450 })
        top = Math.max(top, race.drift!.multiplier)
      }
      hits = race.penalties
      out.push(`${Math.floor(race.drift!.points)} (zones ${race.drift!.cleared}, x${top}, dropped ${drops}, back ${hits})`)
      if (!bot) break
    }
    console.log(car.id.padEnd(10), name.padEnd(9), out.join('  '))
  }
}
