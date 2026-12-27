import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars, crossover, hatch } from '../src/config/cars.ts'
import { theCoast } from '../src/config/coast.ts'
import { game } from '../src/config/game.ts'
import { neutral } from '../src/input/controls.ts'
import { Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { run } from './helpers.ts'

const level = theCoast.sea!.level

for (const car of Object.values(cars))
  test(`the coast: ${car.name} is fast and stays dry in good hands`, () => {
    const race = new Race(RAPIER, theCoast, car)
    for (const seed of [1, 2]) {
      const seconds = run(race, 'expert', seed)
      assert.ok(seconds < 90 && race.penalties === 0, `${car.id} ${seconds} ${race.penalties}`)
    }
    run(race, 'average', 2)
  })

test('the coast: a novice gets there too', () => void run(new Race(RAPIER, theCoast, crossover), 'novice', 1))

test('the coast: water on the left, land on the right, the road and everything built above it', () => {
  const { terrain: t, props } = new Race(RAPIER, theCoast, crossover)
  const { road } = t
  const at = (i: number, d: number) => t.heightAt(road.x[i] + Math.cos(road.yaw[i]) * d, road.z[i] - Math.sin(road.yaw[i]) * d)
  for (let i = 10; i < road.count - 10; i += 10) {
    assert.ok(road.y[i] > level + 5, `road at ${i * 2} m`)
    assert.ok(at(i, 75) < level, `sea at ${i * 2} m`)
    assert.ok(at(i, -30) > level + 3, `land at ${i * 2} m`)
  }
  for (const p of [...props.trees, ...props.huts, ...props.rails]) assert.ok(p.y > level + 1)
})

test('the coast: off the road into the sea costs five seconds and goes back to the gate, in a replay too', async () => {
  const race = new Race(RAPIER, theCoast, hatch)
  race.restart()
  while (race.phase === 'countdown') race.step(neutral())
  let sunk = 0
  race.onEvent = (e) => { if (e.type === 'respawn') sunk = race.clock }
  // Flat out, then left where there is no wall.
  for (let i = 0; i < 60 * 25 && !sunk; i++) race.step({ ...neutral(), throttle: 1, steer: i > 150 && i < 290 ? 1 : 0, digital: true })
  assert.ok(sunk, 'never reached the water')
  assert.equal(race.penalties, 1)
  assert.ok(race.vehicle.position.y > level + 5 || race.vehicle.body.translation().y > level + 5)
  const { keyboardBot, skills } = await import('../tools/bot.ts')
  const bot = keyboardBot(race, skills.expert, 1)
  for (let i = 0; i < 60 * 120 && race.phase !== 'finished'; i++) race.step(bot())
  assert.ok(race.best && race.best.ticks > game.respawnPenalty * 60)
  const trace = await decodeTrace(await encodeTrace(race.best.trace!))
  const r = new Replay(RAPIER, theCoast, hatch, trace!)
  while (!r.done) r.advance(100)
  assert.equal(r.ghost?.ticks, race.best.ticks)
})
