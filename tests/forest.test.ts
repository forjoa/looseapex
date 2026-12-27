import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars, crossover } from '../src/config/cars.ts'
import { theForest } from '../src/config/forest.ts'
import { Race } from '../src/sim/race.ts'
import { run } from './helpers.ts'

// One test per car, so that they can be driven at the same time.
for (const car of Object.values(cars))
  test(`the forest: ${car.name} gets through clean in good hands, and gets through at all in others`, () => {
    const race = new Race(RAPIER, theForest, car)
    const seconds = run(race, 'expert', 1)
    assert.ok(seconds < 95 && race.penalties === 0, `${car.id} ${seconds} ${race.penalties}`)
    run(race, 'average', 2, 240, true)
  })

test('the forest: trees on both sides all the way, none of them on the road or in a gate', () => {
  const { terrain: t, props, gates } = new Race(RAPIER, theForest, crossover)
  for (const p of [...props.trees, ...props.rocks]) assert.ok(t.sample(t.edge, p.x, p.z) > 3.5, `${p.x} ${p.z}`)
  for (const g of props.gates) assert.ok(props.trees.every((p) => Math.hypot(p.x - g.x, p.z - g.z) > g.half + 1))
  const beside = (i: number, side: number) =>
    props.trees.some((p) => {
      const hit = t.locate(p.x, p.z)
      return hit && Math.abs(hit.index - i) < 10 && Math.sign(hit.lateral) === side
    })
  for (let i = 30; i < t.road.count - 30; i += 15) {
    if (gates.some((g) => Math.abs(g - i) < 10)) continue
    for (const side of [1, -1]) assert.ok(beside(i, side), `${i * 2} m, side ${side}`)
  }
})
