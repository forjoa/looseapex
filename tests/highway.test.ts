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
    drive(run, run.vehicle.rider ? 1 : 0.7, {})
    const moved = run.spot.lateral - from
    // The bike has to lean over and back up for it.
    assert.ok(moved > (run.vehicle.rider ? 2 : 2.8) && moved < 7.5, `${car.id} moved ${moved.toFixed(2)} m`)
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
  // Then from one barrier to the other: leaning on one of them only scrapes along it.
  const wild = () => ({ ...neutral(), throttle: 1, steer: run.clock % 360 < 180 ? 1 : -1 })
  while (run.phase !== 'finished' && run.clock < 60 * 120) run.step(run.clock > 60 * 45 ? wild() : bot())
  assert.ok(run.last && run.best?.score)
  const text = await encodeTrace(run.last)
  assert.ok(text.length < 60_000)
  const replay = new Replay(RAPIER, theHighway, cars.hatch as never, (await decodeTrace(text))!)
  while (!replay.done) replay.advance(50)
  assert.equal(replay.ghost?.score, run.best.score)
  assert.equal(stageOf('highway:3')?.id, theHighway.id)
  assert.deepEqual(await verify(theHighway, text), { ok: true, car: 'hatch', ticks: run.clock, score: run.best.score })
})

test('traffic differs from run to run, and the longest run still fits the server', () => {
  const run = make()
  const first = [1, 2].map((n) => (go(run, n), run.traffic.cars.map((c) => c.kind).join()))
  assert.notEqual(first[0], first[1])
  assert.ok(rush.longest <= 60 * 900)
  assert.deepEqual([medalFor(0), medalFor(3000), medalFor(1e6)], [null, 'bronze', 'legend'])
})

/** Holds a line, in metres from the centre, with nobody else around. */
const hold = (run: Highway, lateral: number, seconds: number, throttle = 1) => {
  for (let i = 0; i < seconds * 60; i++) {
    const steer = Math.max(-1, Math.min(1, (lateral - run.spot.lateral) * 0.5 - run.sideways * 0.05))
    run.step({ ...neutral(), throttle, steer, digital: false })
  }
}
const alone = (run: Highway) => {
  go(run)
  run.traffic.step = () => {}
  run.traffic.cars = []
}

test('a minute on the hard shoulder brings the police: points go, faster the faster you are', () => {
  for (const side of [-8.3, 7.9]) {
    const run = make()
    alone(run)
    hold(run, side, 55)
    assert.ok(!run.police && run.points > 1000)
    hold(run, side, 8)
    assert.ok(run.police && run.fine > 0)
    const [points, first] = [run.points, run.fine]
    hold(run, side, 2)
    assert.ok(run.points < points && run.fine > first, 'it gets worse the longer it takes')
    hold(run, side, 30)
    assert.equal(run.points, 0, 'never below nothing')
    hold(run, 0, 1.5)
    assert.equal(run.fine, 0, 'back in a lane it costs nothing')
    hold(run, 0, 3)
    assert.equal(run.police, false)
    assert.ok(run.points > 0)
  }
  const [slow, fast] = [0.25, 1].map((throttle) => {
    const run = make()
    alone(run)
    hold(run, -8.3, 63, throttle)
    return run.fine / run.vehicle.forwardSpeed
  })
  assert.ok(Math.abs(slow - fast) < 0.8 * fast)
})

test('dodging onto the shoulder is fine, and a second in a lane does not fool the police', () => {
  const honest = make()
  alone(honest)
  for (let i = 0; i < 20; i++) hold(honest, -8.3, 4), hold(honest, -4, 8)
  assert.equal(honest.police, false)
  const sly = make()
  alone(sly)
  for (let i = 0; i < 3 && !sly.police; i++) hold(sly, -8.3, 40), hold(sly, -5, 1.5)
  assert.equal(sly.police, true)
})

test('now and then someone cuts in without a signal, and there is always time and room', () => {
  let [seen, seconds] = [0, 0]
  for (let seed = 1; seed <= 6; seed++) {
    const run = make()
    go(run, seed * 31)
    const bot = highwayBot(run, 0.6, 3, seed)
    const known = new Set<number>()
    while (run.phase === 'racing' && run.clock < 60 * 150) {
      run.step(bot())
      for (const c of run.traffic.cars) {
        if (!c.careless || known.has(c.id)) continue
        known.add(c.id)
        seen++
        const away = c.s - run.spot.s
        assert.ok(away > 20 && away / (run.vehicle.forwardSpeed - c.speed) > 1.8)
        const near = run.traffic.cars.filter((o) => Math.abs(o.s - c.s) < 20).flatMap((o) => [o.lane, o.to])
        assert.ok(new Set(near).size < LANES)
      }
    }
    seconds += run.clock / 60
  }
  assert.ok(seen > 0 && seconds / seen > 28, `${seen} in ${seconds.toFixed(0)} s`)
})

test('stand still or crawl, and the road stays busy: others come from behind and go round', () => {
  for (const [name, pace] of [['stopped', 0], ['at 60 km/h', 16.7]] as const) {
    for (const nonce of [3, 77, 4001]) {
      const run = make()
      go(run, nonce)
      const seen = new Set<number>()
      for (let i = 0; i < 60 * 120; i++) {
        const v = run.vehicle.forwardSpeed
        run.step({ ...neutral(), throttle: v < pace ? 1 : 0, brake: v > pace + 0.5 ? 1 : 0, digital: false })
        assert.equal(run.phase, 'racing', `${name}: run over from behind after ${i / 60} s`)
        for (const c of run.traffic.cars) if (Math.abs(c.s - run.spot.s) < 300) seen.add(c.id)
        assert.ok(run.traffic.cars.length < 60)
        if (i > 60 * 15 && i % 60 === 0) assert.ok(run.traffic.cars.some((c) => c.s > run.spot.s && c.s < run.spot.s + 400), `${name}: nobody ahead at ${i / 60} s`)
      }
      assert.ok(seen.size > 25, `${name}: ${seen.size} cars in two minutes`)
      assert.equal(run.passes, 0, 'being overtaken pays nothing')
    }
  }
})

test('the bike leans into a lane change on the highway too, and never snaps over', () => {
  const run = make(cars.bike as never)
  go(run)
  run.traffic.step = () => {}
  run.traffic.cars = []
  drive(run, 8, {})
  let [fastest, most, turned, leaned] = [0, 0, 0, 0]
  for (let i = 0; i < 90; i++) {
    run.step({ ...neutral(), throttle: 1, steer: i < 25 ? 1 : i < 50 ? -1 : 0 })
    const { lean, leanRate } = run.vehicle.rider!
    fastest = Math.max(fastest, Math.abs(leanRate))
    most = Math.max(most, Math.abs(lean))
    if (!leaned && lean > 0.3) leaned = i
    if (!turned && run.vehicle.yawRate * run.vehicle.forwardSpeed > 9.81 * Math.tan(0.3)) turned = i
  }
  assert.ok(leaned > 0 && leaned <= turned, `leans at ${leaned}, turns at ${turned}`)
  assert.ok(fastest < 13 && most > 0.6 && most < 1.05, `${fastest} rad/s to ${most}`)
})
