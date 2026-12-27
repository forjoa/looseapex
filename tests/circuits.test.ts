import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { circuits, stages } from '../src/config/stages.ts'
import { neutral } from '../src/input/controls.ts'
import { MAX_RUN_UP, Race } from '../src/sim/race.ts'
import { existsSync } from 'node:fs'
import './helpers.ts'

const world = new Race(RAPIER, stages.hills, cars.crossover)
const at = () => new Race(RAPIER, stages.hills, cars.crossover, world)

test('every circuit has its checks and its card', () => {
  for (const id of circuits) assert.ok(existsSync(`tests/circuit-${id}.test.ts`) && existsSync(`public/cards/${id}.jpg`), id)
})

const put = (race: Race, sample: number, off = 0) => {
  const p = race.terrain.poseAt(sample)
  race.sim.place({ ...p, x: p.x + Math.cos(p.yaw) * off, z: p.z - Math.sin(p.yaw) * off })
  race.vehicle.body.setLinvel({ x: Math.sin(p.yaw) * 20, y: 0, z: Math.cos(p.yaw) * 20 }, true)
}
const roll = (race: Race, ticks: number) => { for (let i = 0; i < ticks; i++) race.step(neutral()) }

test('a flying lap: the clock waits for the line, going back before it costs nothing', () => {
  const race = at()
  race.restart()
  while (race.phase !== 'racing') race.step(neutral())
  roll(race, 30)
  race.respawn()
  assert.deepEqual([race.clock, race.penalties, race.rolling], [0, 0, true])
  put(race, race.gates[0] - 5)
  roll(race, 60)
  assert.ok(!race.rolling && race.clock > 10 && race.clock < 50)
  race.respawn()
  assert.equal(race.penalties, 1)
})

test('cutting a corner: the lap does not count until you go back for it', () => {
  const race = at()
  const seen: string[] = []
  race.onEvent = (e) => seen.push(e.type)
  race.restart()
  while (race.phase !== 'racing') race.step(neutral())
  put(race, race.gates[0] - 5)
  roll(race, 40)
  put(race, race.gates[1] - 4)
  roll(race, 30)
  assert.equal(race.next, 2)
  // Past the next apex on the grass, then straight to the line.
  put(race, race.gates[2] - 4, 14)
  roll(race, 30)
  assert.ok(seen.includes('missed'))
  put(race, race.gates.at(-1)! - 4)
  roll(race, 30)
  assert.ok(seen.includes('void') && race.phase === 'racing' && race.next === 2)
  race.respawn()
  assert.equal(race.phase, 'racing')
})

test('nobody at the wheel: the run-up ends by itself', () => {
  const race = at()
  race.restart()
  while (race.phase !== 'racing') race.step(neutral())
  roll(race, MAX_RUN_UP + 2)
  assert.equal(race.phase, 'waiting')
})
