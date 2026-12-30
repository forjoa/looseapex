import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import { type CarConfig } from '../src/config/car.ts'
import { cars, coupe, crossover, hatch } from '../src/config/cars.ts'
import { theMesa } from '../src/config/mesa.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { arenaBot, skills } from '../tools/bot.ts'
import { PAD, drive, roll, slip } from './helpers.ts'

const on = (car: CarConfig, x: number, kmh: number) => {
  const sim = new Simulation(RAPIER, flatGround, car)
  sim.place({ ...flatGround.start, x })
  drive(sim, 0.5, () => ({}))
  roll(sim, kmh, 0)
  return sim
}

test('coupe: once it is sideways the gas alone keeps it there, and lifting lets it go', () => {
  const after = (car: CarConfig, x: number, throttle: number) => {
    const s = on(car, x, 60)
    drive(s, 0.9, (t) => ({ throttle: 1, steer: 1, handbrake: t > 0.2 && t < 0.6 }))
    drive(s, 1.5, () => ({ throttle }))
    return Math.abs(slip(s))
  }
  for (const [name, x] of Object.entries(PAD)) {
    const [on, off] = [after(coupe, x, 1), after(coupe, x, 0)]
    assert.ok(on > 20 && on < 75, `${name}: ${on} on the gas`)
    if (name === 'asphalt') assert.ok(off < 5, `${name}: ${off} off it`)
  }
})

test('coupe: the most eager of them to come round', () => {
  const widest = (car: CarConfig) => {
    const s = on(car, PAD.dirt, 60)
    let most = 0
    drive(s, 4, (t) => ({ throttle: 1, steer: t % 1.6 < 0.8 ? 1 : -1 }), () => (most = Math.max(most, Math.abs(slip(s)))))
    return most
  }
  const mine = widest(coupe)
  for (const car of Object.values(cars)) if (car !== coupe) assert.ok(widest(car) < mine, `${car.id} ${widest(car)} against ${mine}`)
  assert.ok(mine < 45)
})

test('coupe: two driven wheels still pull away on the steepest climb of the mesa', () => {
  const { sim, terrain } = new Race(RAPIER, theMesa, coupe)
  const { y } = terrain.road
  let at = 40
  for (let i = 40; i < y.length - 40; i++) if (y[i + 4] - y[i - 4] > y[at + 4] - y[at - 4]) at = i
  sim.place(terrain.poseAt(at))
  const from = sim.vehicle.position.y
  drive(sim, 5, () => ({ throttle: 1 }))
  assert.ok(sim.vehicle.position.y > from + 1.5, `${sim.vehicle.position.y - from} m up`)
})

test('coupe: at home in the bowl', () => {
  const points = (car: CarConfig) => {
    const race = new Race(RAPIER, theBowl, car)
    let sum = 0
    for (let seed = 1; seed <= 5; seed++) {
      race.restart()
      const bot = arenaBot(race, skills.average, seed)
      while (race.phase !== 'finished') race.step(bot())
      sum += race.drift!.points
    }
    return sum / 5
  }
  const mine = points(coupe)
  assert.ok(mine > points(crossover) && mine > points(hatch) * 0.9, String(mine))
})
