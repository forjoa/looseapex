import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars, crossover } from '../src/config/cars.ts'
import { theSerpent } from '../src/config/serpent.ts'
import { stages } from '../src/config/stages.ts'
import { paceNotes } from '../src/sim/pace-notes.ts'
import { Race } from '../src/sim/race.ts'
import { ROAD_STEP, buildRoad } from '../src/sim/road.ts'
import { run } from './helpers.ts'

for (const car of Object.values(cars))
  test(`the serpent: ${car.name} gets through clean in good hands, and gets through at all in others`, () => {
    const race = new Race(RAPIER, theSerpent, car)
    const seconds = run(race, 'expert', 1)
    console.log(`${car.id}: ${seconds.toFixed(1)} s`)
    assert.ok(seconds < 90 && race.penalties === 0, `${car.id} ${seconds} ${race.penalties}`)
    run(race, 'average', 2, 240, true)
  })

test('the serpent: beginners get there too, and without a gate after every bend to go back for', () => {
  const race = new Race(RAPIER, theSerpent, crossover)
  let back = 0
  for (const seed of [1, 2, 3, 4]) {
    run(race, 'novice', seed, 240, true)
    back += race.penalties
  }
  assert.ok(back <= 8, `${back} times back to a gate in four runs`)
})

/** Degrees turned per kilometre, and the longest stretch without a bend, metres. */
const winding = (road: ReturnType<typeof buildRoad>) => {
  let [turned, run, longest] = [0, 0, 0]
  const [from, to] = [road.gates[0], road.gates[road.gates.length - 1]]
  for (let i = from; i < to; i++) {
    const k = Math.abs(road.curvature[i])
    turned += k * ROAD_STEP * 57.3
    run = k < 1 / 300 ? run + ROAD_STEP : 0
    longest = Math.max(longest, run)
  }
  return { turned: turned / ((to - from) * ROAD_STEP / 1000), longest }
}

test('the serpent: nothing in the game bends more, and nowhere is it straight for long', () => {
  const mine = winding(buildRoad(theSerpent))
  assert.ok(mine.longest <= 120, `${mine.longest} m straight`)
  for (const stage of Object.values(stages)) if (stage !== theSerpent && !stage.endless && !stage.arena)
    assert.ok(mine.turned > winding(buildRoad(stage)).turned * 1.15, stage.name)
  assert.ok(paceNotes(buildRoad(theSerpent)).length > 14)
})

test('the serpent: no leg of it stands over another, and the hillside between them is a hillside', () => {
  const r = buildRoad(theSerpent)
  for (let i = 0; i < r.count; i += 2) for (let j = i + 50; j < r.count; j += 2) {
    const gap = Math.hypot(r.x[i] - r.x[j], r.z[i] - r.z[j]) - r.half[i] - r.half[j]
    assert.ok(gap > 22 && Math.abs(r.y[i] - r.y[j]) < gap * 0.62, `${i * 2} m and ${j * 2} m`)
  }
})
