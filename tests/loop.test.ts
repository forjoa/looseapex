// The loop: one road per day, runs that fit in a link, and replays that cannot lie.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { crossover } from '../src/config/car.ts'
import { game } from '../src/config/game.ts'
import { thePass } from '../src/config/stage.ts'
import { streak } from '../src/days.ts'
import { dailyStage, isDay, roadProblem, today } from '../src/sim/daily.ts'
import * as dm from '../src/sim/dmath.ts'
import type { Ghost } from '../src/sim/ghost.ts'
import { Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { buildRoad } from '../src/sim/road.ts'
import { decodeTrace, encodeTrace, pack, unpack } from '../src/sim/trace.ts'
import { keyboardBot, skills } from '../tools/bot.ts'
import { newRace } from './helpers.ts'

function finish(race: Race, skill = 'expert') {
  race.restart()
  const bot = keyboardBot(race, skills[skill], 1)
  let missed = false
  race.onEvent = (e) => { if (e.type === 'missed') missed = true }
  while (race.phase !== 'finished' && race.clock < 60 * 300) {
    race.step(bot())
    if (missed) { race.respawn(); missed = false }
  }
  return race.best!
}
const replay = (g: Ghost, stage = thePass) => {
  const r = new Replay(RAPIER, stage, crossover, g.trace!)
  while (!r.done) r.advance(1000)
  return r.ghost
}

test('our maths agrees with Math', () => {
  for (let i = -4000; i <= 4000; i++) {
    const x = i * 0.0137
    for (const f of ['sin', 'cos'] as const) assert.ok(Math.abs(dm[f](x) - Math[f](x)) < 1e-14, `${f}(${x})`)
    assert.ok(Math.abs(dm.atan2(x, 1.7) - Math.atan2(x, 1.7)) < 1e-14 && Math.abs(dm.atan2(x, -0.3) - Math.atan2(x, -0.3)) < 1e-14, `atan2(${x})`)
    if (Math.abs(x) < 20) assert.ok(Math.abs(dm.exp(x) / Math.exp(x) - 1) < 1e-14, `exp(${x})`)
    if (x > 0) assert.ok(Math.abs(dm.pow(x, 1.8) / x ** 1.8 - 1) < 1e-13, `pow(${x})`)
  }
})

test('physics fingerprint', () => {
  const run = finish(newRace())
  const print = createHash('sha256').update(new Uint8Array(run.frames.buffer)).digest('hex').slice(0, 16)
  // Failing here means the car drives differently now. If that was the plan, bump
  // game.physics (old challenge links stop working) and paste the new print.
  assert.deepEqual([game.physics, print], [2, 'b8b7a2ca3a512a94'])
})

test('a run survives being squeezed into a link and driven again', async () => {
  for (const [skill, stage] of [['expert', thePass], ['average', dailyStage('2027-01-03')]] as const) {
    const run = finish(new Race(RAPIER, stage, crossover), skill)
    const text = await encodeTrace(run.trace!)
    console.log(`${skill}: ${(run.ticks / 60).toFixed(1)} s in ${text.length} characters`)
    assert.ok(text.length < 4000)
    const trace = await decodeTrace(text)
    assert.deepEqual(trace, run.trace)
    const again = replay({ ...run, trace: trace! }, stage)
    assert.deepEqual(again?.frames, run.frames)
    assert.equal(again?.ticks, run.ticks)
  }
})

test('a link that claims a better time than it drives is refused', () => {
  const run = finish(newRace())
  assert.equal(replay({ ...run, trace: { ...run.trace!, ticks: run.ticks - 60 } }), null)
  assert.equal(replay({ ...run, trace: { ...run.trace!, runs: run.trace!.runs.slice(0, -20) } }), null)
  assert.equal(replay({ ...run, trace: { ...run.trace!, physics: 1 } }), null)
})

test('garbage in a link is null, not a crash', async () => {
  for (const s of ['', 'x', '%%%', 'AAAA', 'a'.repeat(70_000), 'S0lNTk9QUVJT']) assert.equal(await decodeTrace(s), null)
})

test('controls survive packing; keys exactly', () => {
  for (const steer of [-1, 0, 1]) for (const throttle of [0, 1]) for (const handbrake of [true, false]) {
    const c = { steer, throttle, brake: 0, handbrake, digital: true }
    assert.deepEqual(unpack(pack(c)), c)
  }
  assert.ok(Math.abs(unpack(pack({ steer: 0.4, throttle: 0.5, brake: 0, handbrake: false, digital: false })).steer - 0.4) < 0.02)
})

test('every day has a sound road, the same one each time', () => {
  for (let i = 0; i < 200; i++) {
    const day = today(Date.UTC(2026, 11, 24) + i * 86_400_000)
    const stage = dailyStage(day)
    assert.equal(roadProblem(buildRoad(stage)), null, day)
  }
  assert.deepEqual(dailyStage('2027-02-03'), dailyStage('2027-02-03'))
  assert.notDeepEqual(dailyStage('2027-02-03').sections, dailyStage('2027-02-04').sections)
})

test('days: valid dates only, streaks end when a day is skipped', () => {
  assert.ok(isDay('2028-02-29') && !isDay('2027-02-29') && !isDay('tomorrow'))
  const now = Date.UTC(2027, 0, 10, 15)
  assert.equal(streak({ '2027-01-10': 1, '2027-01-09': 1, '2027-01-07': 1 }, now), 2)
  assert.equal(streak({ '2027-01-09': 1, '2027-01-08': 1 }, now), 2)
  assert.equal(streak({ '2027-01-08': 1 }, now), 0)
})
