import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars, hatch } from '../src/config/cars.ts'
import { allStages, changeable, stageIn, stages } from '../src/config/stages.ts'
import { stageOf } from '../server/verify.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { dailyStage, today, weatherOf } from '../src/sim/daily.ts'
import { Race } from '../src/sim/race.ts'
import { Terrain } from '../src/sim/terrain.ts'
import { run } from './helpers.ts'

test('every weather has a board of its own, and dry stages keep theirs', () => {
  const boards = allStages.map((s) => boardOf(s))
  assert.equal(new Set(boards).size, Object.keys(stages).length + 2 * changeable.length)
  for (const stage of allStages) assert.equal(stageOf(boardOf(stage)), stage)
  assert.equal(stageIn('pass', 'dry'), stages.pass)
  assert.equal(stageIn('mesa', 'rain'), stages.mesa)
  assert.equal(boardOf(stageIn('coast', 'rain')), 'coast-rain:4')
  assert.equal(stageOf('mesa-rain:3'), null)
})

test('weather changes the ground, never the road', () => {
  for (const name of ['pass', 'coast', 'forest'] as const) {
    const dry = new Terrain(stages[name])
    for (const sky of ['rain', 'snow'] as const) {
      const t = new Terrain(stageIn(name, sky))
      assert.deepEqual(t.heights, dry.heights)
      assert.deepEqual(t.road.gates, dry.road.gates)
      assert.ok(t.road.surface.every((s) => (sky === 'snow' ? s === 'snow' : !['asphalt', 'dirt'].includes(s))))
    }
  }
})

test('rain costs time and snow costs more', () => {
  const seconds = (sky: 'dry' | 'rain' | 'snow') => run(new Race(RAPIER, stageIn('coast', sky), hatch), 'expert')
  const [dry, rain, snow] = [seconds('dry'), seconds('rain'), seconds('snow')]
  assert.ok(rain > dry + 1.5 && snow > rain + 5, `${dry} ${rain} ${snow}`)
})

for (const sky of ['rain', 'snow'] as const)
  test(`in the ${sky}, good hands take every car over the pass clean`, () => {
    for (const car of Object.values(cars)) {
      const race = new Race(RAPIER, stageIn('pass', sky), car)
      const seconds = run(race, 'expert')
      assert.ok(seconds < 115 && race.penalties === 0, `${car.id} ${seconds} ${race.penalties}`)
    }
  })

test('the daily sky: mostly dry, the same for everyone, never over days already driven', () => {
  const days = Array.from({ length: 365 }, (_, i) => today(Date.parse('2027-01-01') + i * 86_400_000))
  const wet = days.filter((d) => weatherOf(d) === 'rain').length
  const white = days.filter((d) => weatherOf(d) === 'snow').length
  assert.ok(wet > 50 && wet < 95 && white > 25 && white < 65, `${wet} ${white}`)
  for (const d of ['2026-12-20', '2026-12-25', '2026-12-27']) assert.equal(weatherOf(d), 'dry')
  const rainy = dailyStage(days.find((d) => weatherOf(d) === 'rain')!)
  assert.match(rainy.name, /in the rain$/)
  assert.match(boardOf(rainy), /^day-2027-\d\d-\d\d:4$/)
})
