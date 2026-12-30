import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { rush } from '../src/config/highway.ts'
import { longestStreak, streak } from '../src/days.ts'
import { feats } from '../src/feats.ts'
import { neutral } from '../src/input/controls.ts'
import { earned, paints } from '../src/paints.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { today } from '../src/sim/daily.ts'
import { Highway } from '../src/sim/highway.ts'
import { rushStage } from '../src/sim/rush.ts'
import { encodeTrace } from '../src/sim/trace.ts'
import { highwayBot } from '../tools/bot.ts'
import { isOpen, stageOf, verify } from '../server/verify.ts'

await RAPIER.init()
const DAY = '2026-12-21'
const make = (day = DAY, car: unknown = cars.crossover) => new Highway(RAPIER, rushStage(day), car as never)

/** Everyone who turned up in the first kilometres, lane by lane, in order. */
const met = (day: string, nonce: number, seed: number, car?: unknown) => {
  const run = make(day, car)
  run.restart(nonce)
  const lanes: string[][] = [[], [], [], []]
  let last = 0
  const bot = highwayBot(run, 0.6, 4, seed)
  while (run.phase === 'countdown') run.step(neutral())
  while (run.phase === 'racing' && run.distance < 2500) {
    for (const c of run.traffic.cars) if (c.id > last) lanes[c.lane].push(`${c.kind} ${c.tone.toFixed(6)}`), (last = c.id)
    run.step(bot())
  }
  return { lanes, distance: run.distance }
}

test('one day, one road, the same cars for everyone, however they drive', () => {
  const [a, b] = [met(DAY, 1, 2), met(DAY, 999, 5, cars.truck)]
  assert.ok(a.distance > 1000 && b.distance > 1000)
  for (const [lane, list] of a.lanes.entries()) {
    const n = Math.min(list.length, b.lanes[lane].length)
    assert.ok(n > 6)
    assert.deepEqual(list.slice(0, n), b.lanes[lane].slice(0, n))
  }
  assert.notDeepEqual(met('2026-12-25', 1, 1).lanes[0].slice(0, 5), a.lanes[0].slice(0, 5))
})

test('a year of rush hours: clear of tunnels, on the ground, with room to start', () => {
  const starts = new Set<number>()
  for (let d = 0; d < 365; d++) {
    const stage = rushStage(today(Date.parse('2026-12-25') + d * 86_400_000))
    starts.add(stage.startAt)
    // Tunnels are the last 330 m of every third kilometre.
    assert.ok(3000 - ((stage.startAt + 150) % 3000) > 480, `${stage.id} starts in a tunnel`)
    if (d % 12) continue
    const run = new Highway(RAPIER, stage, cars.hatch as never)
    run.restart()
    for (let i = 0; i < 60 * 8 && run.phase !== 'finished'; i++) run.step(neutral())
    assert.notEqual(run.phase, 'finished', `${stage.id} crashes by itself`)
    assert.ok(run.vehicle.grounded === 4 && Math.abs(run.vehicle.position.y) < 2 && Math.abs(run.sideways) < 6, stage.id)
    run.sim.world.free()
  }
  assert.ok(starts.size > 12)
})

test('the server drives a rush hour again, on its own board, which closes', async () => {
  const run = make()
  run.restart()
  const bot = highwayBot(run, 1, 9, 3)
  while (run.phase !== 'finished') run.step(run.clock > 60 * 40 ? { ...neutral(), throttle: 1, steer: 1 } : bot())
  const stage = stageOf(`rush-${DAY}:6`)!
  assert.equal(boardOf(stage), `rush-${DAY}:6`)
  assert.deepEqual(await verify(stage, await encodeTrace(run.last!)), { ok: true, car: 'crossover', ticks: run.clock, score: run.best!.score })
  assert.equal(stageOf('rush-2999-01-01:6'), null)
  assert.equal(stageOf('rush-2026-13-01:6'), null)
  const noon = Date.parse('2027-01-10T12:00:00Z')
  assert.ok(isOpen('rush-2027-01-04:6', noon) && !isOpen('rush-2026-12-28:6', noon) && isOpen('highway:6', noon))
})

test('streaks and paints: what is not for sale can be earned, and stays earned', () => {
  const days = { '2027-01-01': 1, '2027-01-02': 1, '2027-01-03': 1, '2027-01-07': 1 }
  assert.equal(streak(days, Date.parse('2027-01-20T12:00:00Z')), 0)
  assert.equal(longestStreak(days), 3)
  assert.equal(longestStreak({}), 0)
  const got = (goals: number, d: number) => paints.filter((p) => earned(p, goals, d)).length
  assert.equal(got(0, 0), 2)
  assert.equal(got(feats.length, 30), paints.filter((p) => !p.item).length)
  assert.equal(new Set(paints.map((p) => p.color)).size, paints.length)
  assert.ok(rush.counts >= 500)
})
