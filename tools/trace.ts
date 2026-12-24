// node tools/trace.ts skill seed fromMetres toMetres: what a bot run looks like, tick by tick.
import RAPIER from '@dimforge/rapier3d-compat'
import { crossover } from '../src/config/car.ts'
import { thePass } from '../src/config/stage.ts'
import { Race } from '../src/sim/race.ts'
import { keyboardBot, skills } from './bot.ts'
await RAPIER.init()
const [skill, seed, from, to] = [process.argv[2], ...process.argv.slice(3).map(Number)]
const race = new Race(RAPIER, thePass, crossover)
race.restart()
const bot = keyboardBot(race, skills[skill], seed)
let n = 0
for (let i = 0; i < 60 * 200 && race.phase !== 'finished'; i++) {
  const c = bot()
  race.step(c)
  const m = race.roadIndex * 2
  if (m > to) break
  if (m < from || race.phase !== 'racing' || n++ % 12) continue
  const v = race.vehicle
  const p = v.position
  const hit = race.terrain.locate(p.x, p.z)
  console.log(`${m.toFixed(0)}m ${(v.forwardSpeed * 3.6).toFixed(0)}km/h lat ${hit?.lateral.toFixed(1) ?? 'far'} slip ${((v.arcade.slip * 180) / Math.PI).toFixed(0)} yaw ${v.yawRate.toFixed(2)} steer ${v.steer.toFixed(2)} key ${c.steer}${c.throttle ? ' gas' : ''}${c.brake ? ' BRK' : ''}${v.arcade.drifting ? ' drift' : ''} g${v.grounded} ${v.wheels[2].surface}`)
}
