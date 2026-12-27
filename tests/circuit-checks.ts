import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { circuits, stages } from '../src/config/stages.ts'
import { Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { ROAD_STEP } from '../src/sim/road.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { run } from './helpers.ts'

/** What every circuit has to pass. One file each, so that they run side by side. */
export function checkCircuit(id: (typeof circuits)[number]) {
  const world = new Race(RAPIER, stages[id], cars.crossover)
  const at = (car = cars.crossover) => new Race(RAPIER, stages[id], car, world)
  test(`${id}: the line meets itself, no step, no kink`, () => {
    const { road } = world.terrain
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
      const best = run(at(car), 'expert')
      assert.ok(best > 45 && best < 260, `${best}`)
      if (car === cars.hatch) assert.ok(run(at(car), 'average', 1, 500, true) > best - 3)
    })
  test(`${id}: the server drives the same lap from the inputs`, async () => {
    const race = at(cars.coupe)
    run(race, 'expert')
    const trace = await decodeTrace(await encodeTrace(race.last!))
    const again = new Replay(RAPIER, stages[id], cars.coupe, trace!, world)
    while (!again.done) again.advance(200)
    assert.equal(again.ghost?.ticks, race.clock)
    assert.equal(race.best!.frames.length / 8, race.clock + 1)
  })
}
