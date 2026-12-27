import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { stages } from '../src/config/stages.ts'
import { neutral } from '../src/input/controls.ts'
import { MAX_RUN_UP, Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { ROAD_STEP } from '../src/sim/road.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { run } from './helpers.ts'

const circuits = Object.entries(stages).filter(([, s]) => 'circuit' in s && s.circuit)
const worlds = new Map(circuits.map(([id, stage]) => [id, new Race(RAPIER, stage, cars.crossover)]))
const at = (id: string, car = cars.crossover) => new Race(RAPIER, stages[id as 'hills'], car, worlds.get(id))

for (const [id] of circuits) {
  test(`${id}: the line meets itself, no step, no kink`, () => {
    const { road } = worlds.get(id)!.terrain
    for (let i = 1; i < road.count; i++) {
      const step = Math.hypot(road.x[i] - road.x[i - 1], road.z[i] - road.z[i - 1])
      assert.ok(Math.abs(step - ROAD_STEP) < 0.12, `${i}: ${step}`)
      assert.ok(Math.abs(road.y[i] - road.y[i - 1]) < 0.26 * ROAD_STEP, `grade at ${i}`)
      assert.ok(Math.abs(road.curvature[i]) < 1 / 10.5, `radius at ${i}`)
    }
    if (road.lap) assert.equal(road.x[road.from], road.x[road.to])
  })
  for (const car of Object.values(cars).filter((c) => !c.rider))
    test(`${id}: a good driver laps clean in the ${car.id}, an average one gets round`, () => {
      const best = run(at(id, car), 'expert')
      assert.ok(best > 45 && best < 260, `${best}`)
      if (car === cars.hatch) assert.ok(run(at(id, car), 'average', 1, 500, true) > best - 3)
    })
  test(`${id}: the server drives the same lap from the inputs`, async () => {
    const race = at(id, cars.coupe)
    run(race, 'expert')
    const trace = await decodeTrace(await encodeTrace(race.last!))
    const again = new Replay(RAPIER, stages[id as 'hills'], cars.coupe, trace!, worlds.get(id))
    while (!again.done) again.advance(200)
    assert.equal(again.ghost?.ticks, race.clock)
    assert.equal(race.best!.frames.length / 8, race.clock + 1)
  })
}

const put = (race: Race, sample: number, off = 0) => {
  const p = race.terrain.poseAt(sample)
  race.sim.place({ ...p, x: p.x + Math.cos(p.yaw) * off, z: p.z - Math.sin(p.yaw) * off })
  race.vehicle.body.setLinvel({ x: Math.sin(p.yaw) * 20, y: 0, z: Math.cos(p.yaw) * 20 }, true)
}
const roll = (race: Race, ticks: number) => { for (let i = 0; i < ticks; i++) race.step(neutral()) }

test('a flying lap: the clock waits for the line, going back before it costs nothing', () => {
  const race = at('hills')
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
  const race = at('hills')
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
  const race = at('hills')
  race.restart()
  while (race.phase !== 'racing') race.step(neutral())
  roll(race, MAX_RUN_UP + 2)
  assert.equal(race.phase, 'waiting')
})
