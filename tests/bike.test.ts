import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { bike, hatch } from '../src/config/cars.ts'
import { stages } from '../src/config/stages.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { keyboardBot, skills } from '../tools/bot.ts'
import { PAD, drive, roll, run, slip, speed } from './helpers.ts'

const on = (x: number, kmh: number) => {
  const sim = new Simulation(RAPIER, flatGround, bike)
  sim.place({ ...flatGround.start, x })
  drive(sim, 0.5, () => ({}))
  if (kmh) roll(sim, kmh, 0)
  return sim
}
const upright = (sim: Simulation) => {
  const q = sim.vehicle.rotation
  return 1 - 2 * (q.x * q.x + q.z * q.z)
}

test('bike: full lock, full throttle, hard brakes, and it stays on its wheels', () => {
  for (const [name, x] of Object.entries(PAD)) for (const kmh of [40, 80, 120]) {
    const s = on(x, kmh)
    drive(s, 6, (t) => ({ throttle: t < 4 ? 1 : 0, brake: t < 4 ? 0 : 1, steer: Math.floor(t) % 2 ? 1 : -1, digital: true }), () => assert.ok(upright(s) > 0.9, `${name} at ${kmh}`))
    assert.ok(Math.abs(slip(s)) < 60)
  }
})

test('bike: knocked over sideways, the rider picks it up', () => {
  const s = on(0, 50)
  s.vehicle.body.setAngvel({ x: 0, y: 0, z: 5 }, true)
  let least = 1
  drive(s, 2, () => ({ throttle: 0.5 }), () => (least = Math.min(least, upright(s))))
  assert.ok(least < 0.995 && upright(s) > 0.98, `${least} ${upright(s)}`)
})

test('bike: quick off the line, long to stop', () => {
  const s = on(0, 0)
  let hundred = 0
  drive(s, 8, () => ({ throttle: 1 }), (t) => { if (!hundred && speed(s) >= 100) hundred = t })
  assert.ok(hundred > 3.4 && hundred < 5, String(hundred))
})

for (const name of ['pass', 'coast', 'forest', 'mesa'] as const)
  test(`bike: good hands take it over the ${name} clean, never on its side`, () => {
    const race = new Race(RAPIER, stages[name], bike)
    race.restart()
    const bot = keyboardBot(race, skills.expert, 1)
    while (race.phase !== 'finished' && race.clock < 60 * 200) {
      race.step(bot())
      const q = race.vehicle.rotation
      assert.ok(1 - 2 * (q.x * q.x + q.z * q.z) > 0.35, `down at ${race.roadIndex * 2} m`)
    }
    const other = run(new Race(RAPIER, stages[name], hatch), 'expert')
    assert.ok(race.phase === 'finished' && race.penalties === 0, `${race.penalties}`)
    assert.ok(Math.abs(race.clock / 60 - other) < 8, `${race.clock / 60} against ${other}`)
  })
