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
import { PAD, drive, roll, slip, speed } from './helpers.ts'

const on = (car: CarConfig, x: number, kmh: number) => {
  const sim = new Simulation(RAPIER, flatGround, car)
  sim.place({ ...flatGround.start, x })
  drive(sim, 0.5, () => ({}))
  roll(sim, kmh, 0)
  return sim
}

test('coupe: the throttle alone brings the tail round, holds it, and lets it go', () => {
  for (const [name, x] of Object.entries(PAD)) {
    const s = on(coupe, x, 40)
    let least = 90
    let straight = 0
    drive(s, 6, (t) => ({ throttle: 1, steer: t < 4 ? 1 : 0, digital: true }), (t) => {
      const a = Math.abs(slip(s))
      if (t > 1.2 && t < 4) least = Math.min(least, a)
      assert.ok(a < 75, `${name}: ${a}`)
      if (t < 4) assert.ok(speed(s) > 18 && speed(s) < 75, `${name}: ${speed(s)} km/h at ${t}`)
      if (t > 4 && !straight && a < 5) straight = t - 4
    })
    assert.ok(least > 30, `${name}: down to ${least}`)
    assert.ok(straight > 0 && straight < 1.6, `${name}: ${straight} s`)
  }
})

test('power slides are the coupe\'s alone, and only at corner speeds', () => {
  const widest = (car: CarConfig, kmh: number) => {
    const s = on(car, PAD.dirt, kmh)
    let most = 0
    drive(s, 2, () => ({ throttle: 1, steer: 1, digital: true }), () => (most = Math.max(most, Math.abs(slip(s)))))
    return most
  }
  for (const car of Object.values(cars)) assert.equal(widest(car, 40) > 25, car === coupe, car.id)
  assert.ok(widest(coupe, 110) < 10)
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
  assert.ok(mine > points(hatch) && mine > points(crossover), String(mine))
})
