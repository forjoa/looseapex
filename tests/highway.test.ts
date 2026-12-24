import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { crossover } from '../src/config/car.ts'
import { LANES, laneAt, medalFor, rush, theHighway, WALL_LEFT, WALL_RIGHT } from '../src/config/highway.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { Highway, type HighwayEvent } from '../src/sim/highway.ts'
import { HighwayPath, PATH_STEP } from '../src/sim/highway-path.ts'
import { Replay } from '../src/sim/replay.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { highwayBot } from '../tools/bot.ts'
import { stageOf, verify } from '../server/verify.ts'

await RAPIER.init()
const make = (car = crossover) => new Highway(RAPIER, theHighway, car as typeof crossover)
const go = (run: Highway, nonce = 5) => {
  run.restart(nonce)
  while (run.phase === 'countdown') run.step(neutral())
}
const drive = (run: Highway, seconds: number, c: Partial<Controls>) => {
  for (let i = 0; i < seconds * 60; i++) run.step({ ...neutral(), throttle: 1, digital: false, ...c })
}
/** One other car, where the test wants it. */
const only = (run: Highway, ahead: number, lateral: number, speed: number) => {
  run.traffic.step = () => {
    for (const c of run.traffic.cars) c.s += c.speed / 60
  }
  run.traffic.cars = [{ id: 1, kind: 'sedan', width: 1.82, length: 4.6, s: run.spot.s + ahead, lateral, speed, cruise: speed, lane: 1, to: 1, warning: 0, braking: false, tone: 0, gap: 9, side: 0, passed: false, spin: 0, yaw: 0 }]
}
const events = (run: Highway) => {
  const all: HighwayEvent[] = []
  run.onEvent = (e) => all.push(e as HighwayEvent)
  return all
}

test('the road bends like a motorway, without kinks, and never doubles back', () => {
  const path = new HighwayPath(theHighway.seed)
  path.grow(80_000)
  let bent = 0
  for (let i = 1; i < path.x.length; i++) {
    assert.ok(Math.abs(path.curve[i]) <= 1 / 630, `radius ${1 / path.curve[i]}`)
    assert.ok(Math.abs(path.curve[i] - path.curve[i - 1]) < 1e-4)
    assert.ok(Math.abs(path.yaw[i]) < Math.PI / 2)
    if (Math.abs(path.curve[i]) > 1 / 1600) bent++
  }
  assert.ok(bent / path.x.length > 0.3, 'some of it has to bend')
})

test('a point and its place on the road are the same thing', () => {
  const path = new HighwayPath(3)
  for (const [s, lateral] of [[12, 3], [777, -8], [2503.7, 5.5], [9000, 0]]) {
    const p = path.at(s, lateral)
    const back = path.locate(p.x, p.z, s - 40)
    assert.ok(Math.abs(back.s - s) < 0.05 && Math.abs(back.lateral - lateral) < 0.05, `${s} ${back.s} ${back.lateral}`)
  }
  assert.equal(PATH_STEP, 5)
})

test('hands off, every car follows its lane through the bends', () => {
  for (const car of Object.values(cars)) {
    const run = make(car as never)
    go(run)
    run.traffic.step = () => {}
    run.traffic.cars = []
    const from = run.spot.lateral
    drive(run, 40, {})
    assert.ok(Math.abs(run.spot.lateral - from) < 1.6, `${car.id} drifted ${(run.spot.lateral - from).toFixed(2)} m`)
    assert.ok(run.vehicle.forwardSpeed * 3.6 > 195, `${car.id} ${(run.vehicle.forwardSpeed * 3.6).toFixed(0)} km/h`)
  }
})

test('a lane change takes about half a second and stops when the key does', () => {
  for (const car of Object.values(cars)) {
    const run = make(car as never)
    go(run)
    run.traffic.step = () => {}
    run.traffic.cars = []
    drive(run, 8, {})
    const from = run.spot.lateral
    drive(run, 0.5, { steer: 1 })
    drive(run, 0.7, {})
    const moved = run.spot.lateral - from
    assert.ok(moved > 2.8 && moved < 7.5, `${car.id} moved ${moved.toFixed(2)} m`)
    assert.ok(Math.abs(run.sideways) < 0.9, `${car.id} still sliding at ${run.sideways.toFixed(2)}`)
  }
})

test('passing close pays, shaving pays more, passing far pays nothing', () => {
  const pass = (gap: number) => {
    const run = make()
    go(run)
    const seen = events(run)
    only(run, 60, run.spot.lateral + (run.width + 1.82) / 2 + gap, 20)
    drive(run, 6, {})
    return seen.find((e) => e.type === 'pass')
  }
  const [razor, close, far] = [pass(0.3), pass(0.95), pass(2.2)]
  assert.equal(razor?.how, 'razor')
  assert.equal(close?.how, 'close')
  assert.equal(far, undefined)
  assert.ok(razor!.points > close!.points)
})

test('between two cars at once is a thread through the needle, in a car too', () => {
  const run = make()
  go(run)
  const seen = events(run)
  only(run, 60, run.spot.lateral + 3.7, 20)
  run.traffic.cars.push({ ...run.traffic.cars[0], id: 2, s: run.traffic.cars[0].s + 9, lateral: run.spot.lateral - 3.7 })
  drive(run, 6, {})
  assert.deepEqual(seen.filter((e) => e.type === 'pass').map((e) => e.how), ['threaded'])
})

test('hitting someone ends the run, once, and the wreck stays on the road', () => {
  const run = make()
  go(run)
  const seen = events(run)
  only(run, 60, run.spot.lateral, 15)
  drive(run, 9, {})
  assert.equal(run.phase, 'finished')
  assert.equal(seen.filter((e) => e.type === 'crash').length, 1)
  assert.ok(run.spot.lateral < WALL_LEFT && run.spot.lateral > WALL_RIGHT)
  assert.ok(run.vehicle.position.y > 0 && run.vehicle.position.y < 6)
})

test('a brush with the barrier costs the chain, not the run; boost empties the tank', () => {
  const run = make()
  go(run)
  run.traffic.step = () => {}
  run.traffic.cars = []
  run.chain = 6
  drive(run, 3, { steer: -0.55 })
  assert.equal(run.phase, 'racing')
  assert.equal(run.chain, 0)
  drive(run, 2, {})
  const before = run.vehicle.forwardSpeed
  drive(run, 1.4, { handbrake: true })
  assert.ok(run.vehicle.forwardSpeed > before + 5)
  drive(run, 3, { handbrake: true })
  assert.equal(run.boost, 0)
})

test('traffic keeps its distance and always leaves a lane', () => {
  const run = make()
  go(run, 77)
  const bot = highwayBot(run, 0.6, 3, 7)
  for (let i = 0; i < 60 * 150 && run.phase === 'racing'; i++) {
    run.step(bot())
    if (i % 30) continue
    const { cars: all } = run.traffic
    for (const a of all) {
      for (const b of all) if (a.id < b.id && !a.spin && !b.spin && Math.abs(a.s - b.s) < (a.length + b.length) / 2 - 0.5)
        assert.ok(Math.abs(a.lateral - b.lateral) > (a.width + b.width) / 2 - 0.3, `${a.kind} inside ${b.kind} at ${i}`)
      const taken = new Set(all.filter((b) => Math.abs(b.s - a.s) < 7).flatMap((b) => [b.lane, b.to]))
      if (a.s - run.spot.s > 60) assert.ok(taken.size < LANES || i < 60, 'a wall of cars')
    }
  }
  assert.equal(laneAt(0), -laneAt(LANES - 1))
})

test('any run can be driven again from its inputs, and the server agrees', async () => {
  const run = make(cars.hatch as never)
  run.restart(4242)
  const bot = highwayBot(run, 1, 9, 3)
  while (run.phase !== 'finished') run.step(run.clock > 60 * 45 ? { ...neutral(), throttle: 1, steer: 1 } : bot())
  assert.ok(run.last && run.best?.score)
  const text = await encodeTrace(run.last)
  assert.ok(text.length < 60_000)
  const replay = new Replay(RAPIER, theHighway, cars.hatch as never, (await decodeTrace(text))!)
  while (!replay.done) replay.advance(50)
  assert.equal(replay.ghost?.score, run.best.score)
  assert.equal(stageOf('highway:1')?.id, theHighway.id)
  assert.deepEqual(await verify(theHighway, text), { ok: true, car: 'hatch', ticks: run.clock, score: run.best.score })
})

test('traffic differs from run to run, and the longest run still fits the server', () => {
  const run = make()
  const first = [1, 2].map((n) => (go(run, n), run.traffic.cars.map((c) => c.kind).join()))
  assert.notEqual(first[0], first[1])
  assert.ok(rush.longest <= 60 * 900)
  assert.deepEqual([medalFor(0), medalFor(3000), medalFor(1e6)], [null, 'bronze', 'legend'])
})
