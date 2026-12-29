import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars, coupe, crossover, tourer } from '../src/config/cars.ts'
import { allStages, nightly, stages } from '../src/config/stages.ts'
import { theDocks } from '../src/config/docks.ts'
import { theTouge } from '../src/config/touge.ts'
import { xalapa } from '../src/config/xalapa.ts'
import { placeProps } from '../src/sim/props.ts'
import { Race } from '../src/sim/race.ts'
import { Terrain } from '../src/sim/terrain.ts'
import { arenaBot, skills } from '../tools/bot.ts'
import { run } from './helpers.ts'

for (const [stage, most] of [[theTouge, 90], [xalapa, 90]] as const) {
  for (const car of Object.values(cars))
    test(`${stage.name}: ${car.name} gets down clean in good hands`, () => {
      const race = new Race(RAPIER, stage, car)
      const seconds = run(race, 'expert', 1)
      console.log(`${stage.id} ${car.id}: ${seconds.toFixed(1)} s`)
      assert.ok(seconds < most && race.penalties === 0, `${car.id} ${seconds} ${race.penalties}`)
    })
  test(`${stage.name}: beginners get to the end`, () => {
    const race = new Race(RAPIER, stage, crossover)
    let back = 0
    for (const seed of [1, 2, 3]) {
      run(race, 'novice', seed, 260, true)
      back += race.penalties
    }
    assert.ok(back <= 8, `${back} times back to a gate in three runs`)
  })
}

test('what stands beside these roads never stands on them, and is the same every time', () => {
  for (const stage of [theTouge, xalapa]) {
    const t = new Terrain(stage)
    const { things } = placeProps(t, stage)
    assert.deepEqual(things, placeProps(new Terrain(stage), stage).things)
    for (const p of things) if (p.kind !== 'torii' && p.kind !== 'bunting')
      assert.ok(t.sample(t.edge, p.x, p.z) > (p.kind === 'house' ? 5 : 1), `${stage.name}: ${p.kind} ${t.sample(t.edge, p.x, p.z).toFixed(1)}`)
  }
})

test('docks: no steel box stands in a zone, nor in the way in', () => {
  const { x, z, zones, zoneRadius } = theDocks.arena!
  const { things } = placeProps(new Terrain(theDocks), theDocks)
  const boxes = things.filter((p) => p.kind === 'container' || p.kind === 'stack')
  assert.ok(boxes.length > 30)
  for (const b of boxes) {
    for (const [dx, dz] of zones) assert.ok(Math.hypot(b.x - x - dx, b.z - z - dz) > zoneRadius + 1.2, `${b.x} ${b.z}`)
    if (b.z < z - 60) assert.ok(Math.abs(b.x) > 8, `${b.x} ${b.z}`)
  }
})

test('docks: a drift is worth something there, and nobody falls into the harbour', () => {
  for (const car of [coupe, tourer]) {
    const race = new Race(RAPIER, theDocks, car)
    const bot = arenaBot(race, skills.expert, 1)
    race.restart()
    while (race.phase !== 'finished') {
      race.step(bot())
      assert.ok(race.vehicle.position.y > -1.5, `${car.id} under the quay`)
    }
    console.log(`docks ${car.id}: ${race.drift!.points | 0}`)
    assert.ok(race.drift!.points > 1500, `${car.id} ${race.drift!.points}`)
  }
})

test('night is light and nothing else: no second board for it', () => {
  assert.deepEqual(nightly, ['touge', 'docks'])
  for (const name of nightly) assert.equal(allStages.filter((s) => s.id.startsWith(stages[name as 'touge'].id)).length, 1)
})
