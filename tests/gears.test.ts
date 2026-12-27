import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { stages } from '../src/config/stages.ts'
import { theHighway } from '../src/config/highway.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Highway } from '../src/sim/highway.ts'
import { Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import type { Vehicle } from '../src/sim/vehicle.ts'
import { keyboardBot, skills } from '../tools/bot.ts'

await RAPIER.init()
const all = Object.values(cars)
const pad = (car: (typeof all)[number], manual = true) => {
  const s = new Simulation(RAPIER, flatGround, car)
  s.place(flatGround.start)
  for (let i = 0; i < 30; i++) s.step(neutral())
  if (manual) s.vehicle.byHands()
  return s
}
const go = (s: Simulation, seconds: number, c: Partial<Controls>, each: () => void = () => {}) => {
  for (let i = 0; i < seconds * 60; i++) {
    each()
    s.step({ ...neutral(), ...c })
  }
}
/** Somebody who knows when to shift. */
const shifting = (v: Vehicle, shift: (by: 1 | -1) => void = (by) => v.shift(by)) => {
  const { gears, maxRpm } = v.cfg.drivetrain
  const speed = Math.abs(v.forwardSpeed)
  if (v.gear >= 1 && v.rpm > maxRpm * 0.965 && speed > gears[v.gear - 1] * 0.9) shift(1)
  else if (v.gear > 1 && speed < gears[v.gear - 2] * 0.74) shift(-1)
}

test('gears: up and the revs fall, down and they jump, and the engine holds the car back', () => {
  for (const car of all) {
    const s = pad(car)
    const { vehicle: v } = s
    go(s, 6, { throttle: 1 }, () => { if (v.gear < 3) shifting(v) })
    const high = v.rpm
    v.shift(1)
    go(s, 0.5, { throttle: 0.4 })
    assert.ok(v.rpm < high * 0.92, `${car.id} up: ${high} to ${v.rpm}`)
    const low = v.rpm
    assert.ok(v.shift(-1))
    go(s, 0.4, {})
    assert.ok(v.rpm > low * 1.05, `${car.id} down: ${low} to ${v.rpm}`)
    const lost = (gear: number) => {
      while (v.gear > gear) if (!v.shift(-1)) break
      while (v.gear < gear) v.shift(1)
      go(s, 0.4, {})
      const from = v.forwardSpeed
      go(s, 0.6, {})
      return from - v.forwardSpeed
    }
    const long = lost(5)
    const short = lost(3)
    assert.ok(short > long, `${car.id}: ${short} against ${long}`)
  }
})

test('gears: the limiter stutters, and a gear too high bogs down', () => {
  for (const car of all) {
    const s = pad(car)
    let cuts = 0
    let was = false
    go(s, 6, { throttle: 1 }, () => {
      if (s.vehicle.limited && !was) cuts++
      was = s.vehicle.limited
    })
    assert.ok(cuts > 5, `${car.id}: ${cuts} cuts`)
    assert.ok(s.vehicle.forwardSpeed < car.drivetrain.gears[0] * 1.08)
    const [right, wrong] = [1, 4].map((gear) => {
      const t = pad(car)
      while (t.vehicle.gear < gear) t.vehicle.shift(1)
      go(t, 2.5, { throttle: 1 })
      return t.vehicle.forwardSpeed
    })
    assert.ok(wrong < right * 0.6, `${car.id}: ${wrong} against ${right}`)
  }
})

test('gears: neutral, reverse, and no gear that would break the box', () => {
  const s = pad(cars.crossover)
  const { vehicle: v } = s
  const gear0 = () => v.gear as number
  assert.ok(v.shift(-1) && gear0() === 0)
  go(s, 1, { throttle: 1 })
  assert.ok(Math.abs(v.forwardSpeed) < 0.3 && v.rpm > 6000)
  assert.ok(v.shift(-1) && gear0() === -1 && !v.shift(-1))
  go(s, 2, { throttle: 1 })
  assert.ok(v.forwardSpeed < -4)
  go(s, 2, { brake: 1 })
  assert.ok(Math.abs(v.forwardSpeed) < 0.5, 'the brake only brakes')
  while (gear0() < 1) v.shift(1)
  go(s, 7, { throttle: 1 }, () => shifting(v))
  const { gear } = v
  while (v.shift(-1));
  assert.ok(v.gear >= gear - 2 && v.gear > 1)
})

test('gears: shifting well is as quick as the automatic', () => {
  for (const car of all) {
    const [auto, hand] = [false, true].map((manual) => {
      const s = pad(car, manual)
      let t = 0
      for (; t < 1200 && s.vehicle.forwardSpeed < 120 / 3.6; t++) {
        if (manual) shifting(s.vehicle)
        s.step({ ...neutral(), throttle: 1 })
      }
      return t / 60
    })
    assert.ok(Math.abs(hand / auto - 1) < 0.08, `${car.id}: 0-120 in ${auto} automatic, ${hand} by hand`)
  }
})

test('gears: a run by hand replays to the tick, on a road and on the highway', async () => {
  const race = new Race(RAPIER, stages.pass, cars.hatch)
  race.restart()
  const bot = keyboardBot(race, skills.expert, 3)
  let respawned = false
  for (let i = 0; i < 60 * 240 && race.phase !== 'finished'; i++) {
    race.byHands()
    if (race.phase === 'racing') shifting(race.vehicle, (by) => race.shift(by))
    if (race.clock > 1500 && !respawned) {
      race.respawn()
      respawned = true
      assert.ok(race.vehicle.manual && race.vehicle.gear === 1)
    }
    race.step(bot())
  }
  assert.equal(race.phase, 'finished')
  const again = new Replay(RAPIER, stages.pass, cars.hatch, (await decodeTrace(await encodeTrace(race.last!)))!)
  while (!again.done) again.advance(1000)
  assert.equal(again.ghost?.ticks, race.clock)

  const run = new Highway(RAPIER, theHighway, cars.boxer)
  run.restart(77)
  for (let i = 0; i < 60 * 200 && run.phase !== 'finished'; i++) {
    run.byHands()
    if (run.phase === 'racing') shifting(run.vehicle, (by) => run.shift(by))
    run.step({ ...neutral(), throttle: 1, steer: i % 200 < 5 ? 1 : 0 })
  }
  assert.ok(run.vehicle.manual && run.last)
  const back = new Replay(RAPIER, theHighway, cars.boxer, (await decodeTrace(await encodeTrace(run.last!)))!)
  while (!back.done) back.advance(1000)
  assert.equal(back.ghost?.score, run.best?.score)
})
