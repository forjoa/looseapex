// Every car is a rally car: docs/suspension.md, as numbers.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { standing } from '../src/config/car.ts'
import { cars, coupe, crossover, hatch, truck } from '../src/config/cars.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { drop, hole, kerb, over, weight, whoops } from '../tools/ride.ts'
import { drive } from './helpers.ts'

const all = Object.values(cars)

test('suspension: whoops at speed move the wheels, not the car', () => {
  for (const car of all) for (const kmh of [60, 90]) {
    const r = over(car, whoops(), kmh, 60, 158)
    const seen = `${car.id} at ${kmh}: ${JSON.stringify(r)}`
    assert.ok(r.travel > 0.15, seen)
    assert.ok(r.heave < 0.17 && r.heave < r.travel * 0.75, seen)
    assert.ok(r.up > 0.98 && r.air < 0.05, seen)
  }
})

test('suspension: a big landing settles once, off the ground, without a second bounce', () => {
  for (const car of all) for (const height of [0.8, 2]) {
    const d = drop(car, height)
    const seen = `${car.id} from ${height} m: ${JSON.stringify(d)}`
    assert.equal(d.bounces, 0, seen)
    assert.ok(d.rebound < 0.1 && d.settled < 0.9, seen)
    assert.ok(d.dip > 0.09 && d.clearance > 0.12, seen)
  }
})

test('suspension: one wheel over a kerb or down first does not throw the car', () => {
  for (const car of all) {
    const bump = over(car, kerb, 90, 55, 100)
    assert.ok(bump.up > 0.96, `${car.id}: ${JSON.stringify(bump)}`)
    const dip = over(car, hole, 90, 55, 100)
    assert.ok(dip.travel > 0.11 && dip.roll < 3, `${car.id}: ${JSON.stringify(dip)}`)
    const side = drop(car, 1.2, 0.35)
    assert.ok(side.bounces === 0 && side.settled < 0.9, `${car.id}: ${JSON.stringify(side)}`)
  }
})

test('suspension: the body still tells what the weight is doing', () => {
  for (const car of all.filter((c) => !c.rider)) {
    const w = weight(car)
    assert.ok(w.roll > 3 && w.roll < 14, `${car.id} rolls ${w.roll}`)
    assert.ok(w.dive > 0.7 && w.squat < -0.9, `${car.id} ${JSON.stringify(w)}`)
  }
})

test('suspension: no road cars, and each has its own legs', () => {
  for (const car of all) assert.ok(car.suspension.travel >= 0.3 && car.suspension.stiffness < 26, car.id)
  assert.ok(hatch.suspension.travel < crossover.suspension.travel && crossover.suspension.travel < truck.suspension.travel)
  const low = (c: typeof hatch) => new Simulation(RAPIER, flatGround, c).vehicle.rideHeight()
  assert.ok(all.every((c) => low(c) >= low(coupe)))
})

test('suspension: everything stands level and at the height the pictures are drawn for', () => {
  for (const car of all) {
    const sim = new Simulation(RAPIER, flatGround, car)
    drive(sim, 3, () => ({}))
    const v = sim.vehicle
    assert.ok(Math.abs(v.position.y - v.rideHeight()) < 0.02, `${car.id} at ${v.position.y}, not ${v.rideHeight()}`)
    for (const w of v.wheels) assert.ok(Math.abs(w.suspension - standing(car)) < 0.03, `${car.id} ${w.suspension}`)
  }
})
