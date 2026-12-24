import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { scoring, theBowl } from '../src/config/arena.ts'
import { carById, cars, crossover, hatch } from '../src/config/cars.ts'
import { thePass } from '../src/config/stage.ts'
import { neutral } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { arenaBot, keyboardBot, skills } from '../tools/bot.ts'
import { PAD, drive, roll, slip, speed } from './helpers.ts'

const on = (car: typeof hatch, x: number) => {
  const sim = new Simulation(RAPIER, flatGround, car)
  sim.place({ ...flatGround.start, x })
  return sim
}

/** Widest slide of a handbrake turn, and seconds from letting go to straight again. */
const flick = (car: typeof hatch, x: number) => {
  const sim = on(car, x)
  drive(sim, 0.5, () => ({}))
  roll(sim, 70, 0)
  let [peak, straight] = [0, 0]
  drive(sim, 4, (t) => (t < 1.5 ? { throttle: 1, steer: 1, handbrake: t < 0.5 } : { throttle: 1 }), (t) => {
    peak = Math.max(peak, Math.abs(slip(sim)))
    if (t > 1.5 && !straight && Math.abs(slip(sim)) < 5) straight = t - 1.5
  })
  return { peak, straight }
}

test('hatch: slides wider than the crossover, and still comes back', () => {
  for (const x of Object.values(PAD)) {
    const [a, b] = [flick(crossover, x), flick(hatch, x)]
    assert.ok(b.peak > a.peak + 3, `${b.peak} against ${a.peak}`)
    assert.ok(b.peak < 75 && b.straight > 0 && b.straight < 1.5, JSON.stringify(b))
  }
})

test('hatch: full lock with keys never spins, on any surface at any speed', () => {
  for (const x of Object.values(PAD)) for (const kmh of [40, 80, 130]) {
    const sim = on(hatch, x)
    drive(sim, 0.5, () => ({}))
    roll(sim, kmh, 0)
    let worst = 0
    drive(sim, 4, (t) => ({ throttle: 1, steer: t % 1.6 < 0.8 ? 1 : -1, digital: true }), () => (worst = Math.max(worst, Math.abs(slip(sim)))))
    assert.ok(worst < 40, `${worst} at ${kmh}`)
    assert.ok(speed(sim) > 20)
  }
})

test('hatch: bots finish the pass in it', () => {
  for (const [name, limit] of [['expert', 95], ['average', 150], ['novice', 210]] as const) {
    const race = new Race(RAPIER, thePass, hatch)
    race.restart()
    const bot = keyboardBot(race, skills[name], 2)
    for (let i = 0; i < limit * 60 && race.phase !== 'finished'; i++) race.step(bot())
    assert.equal(race.phase, 'finished', name)
  }
})

const session = (car: typeof hatch, bot: (r: Race) => () => ReturnType<typeof neutral>) => {
  const race = new Race(RAPIER, theBowl, car)
  race.restart()
  const next = bot(race)
  while (race.phase !== 'finished') race.step(next())
  return race
}

test('arena: only sliding scores, and the live zones are worth finding', () => {
  const straight = session(crossover, () => () => ({ ...neutral(), throttle: 1 }))
  assert.equal(straight.best!.score, 0)
  let t = 0
  const donuts = session(crossover, () => () => ({ ...neutral(), throttle: 1, steer: ++t > 420 ? 1 : 0, handbrake: t > 420 && t < 450 }))
  const zones = session(crossover, (r) => arenaBot(r, skills.average, 2))
  assert.ok(donuts.best!.score! > 1000)
  assert.ok(zones.drift!.cleared >= 2 && zones.best!.score! > donuts.best!.score!, `${zones.best!.score} against ${donuts.best!.score}`)
  assert.equal(zones.clock, theBowl.arena!.seconds * 60)
})

test('arena: the chain survives a change of direction, not a pause', () => {
  const race = new Race(RAPIER, theBowl, crossover)
  const d = race.drift!
  d.chain = 5
  d.grace = scoring.grace
  for (let i = 0; i < scoring.grace * 60 - 2; i++) assert.equal(d.step(race.vehicle), null)
  assert.ok(d.multiplier > 1)
  assert.equal([d.step(race.vehicle), d.step(race.vehicle), d.step(race.vehicle)].find(Boolean)?.type, 'dropped')
  assert.equal(d.multiplier, 1)
})

test('arena: a respawn costs time, never adds any', () => {
  const race = new Race(RAPIER, theBowl, hatch)
  race.restart()
  while (race.phase === 'countdown') race.step(neutral())
  for (let i = 0; i < 100; i++) race.respawn()
  race.step(neutral())
  assert.equal(race.phase, 'finished')
})

test('a hatch run in the arena travels in a link, points and all', async () => {
  const run = session(hatch, (r) => arenaBot(r, skills.average, 4)).best!
  const trace = (await decodeTrace(await encodeTrace(run.trace!)))!
  const car = carById(trace.car)!
  assert.equal(car, hatch)
  const r = new Replay(RAPIER, theBowl, car, trace)
  while (!r.done) r.advance(50)
  assert.equal(r.ghost?.score, run.score)
  assert.deepEqual(r.ghost?.frames, run.frames)
})

test('car names from links are looked up, not trusted', () => {
  for (const bad of ['', 'tank', 'toString', '__proto__', null]) assert.equal(carById(bad), null)
  assert.deepEqual(Object.keys(cars), Object.values(cars).map((c) => c.id))
})
