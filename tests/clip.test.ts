// A clip is the run itself, driven again: the same inputs, the same car, the same place at the end.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { CARD, ENDLESS, LONGEST, partOf, richest, scout, TAIL, type Scout } from '../src/clip/plan.ts'
import { crossover } from '../src/config/car.ts'
import { cruises } from '../src/config/cruises.ts'
import { theHighway } from '../src/config/highway.ts'
import { thePass } from '../src/config/stage.ts'
import { Rerun } from '../src/sim/replay.ts'
import { newRun, type Run } from '../src/sim/run.ts'
import { highwayBot, keyboardBot, skills } from '../tools/bot.ts'
import './helpers.ts'

const drive = (stage: typeof thePass, seconds: number) => {
  const run = newRun(RAPIER, stage, crossover)
  run.restart(77)
  const bot = run.terrain ? keyboardBot(run, skills.average, 3) : highwayBot(run, 0.6, 4, 3)
  for (let i = 0; i < seconds * 60 && run.phase !== 'finished'; i++) {
    if (i === 400) run.byHands()
    if (i === 460) run.shift(1)
    if (i === 700) run.respawn()
    run.step(bot())
  }
  return run
}
const where = (r: Run) => JSON.stringify([r.vehicle.body.translation(), r.vehicle.body.rotation(), r.vehicle.body.linvel(), r.clock])
const still = async () => {}

for (const [name, stage] of [['a stage', thePass], ['the highway', theHighway], ['a cruise', cruises['cruise-coast']]] as const)
  test(`${name}, stopped half way: driven again it is in the same place, to the last bit`, async () => {
    const run = drive(stage, 20)
    assert.equal(run.phase, 'racing')
    const trace = run.soFar()!
    const again = new Rerun(RAPIER, stage, crossover, trace, run)
    again.start()
    while (again.step());
    assert.equal(where(again.run), where(run))
    const s = await scout(RAPIER, stage, crossover, trace, run, still)
    assert.equal(s.ticks, again.tick)
    assert.ok(!s.finished && s.ticks === trace.runs.reduce((a, v, i) => a + (i % 2 ? v : 0), 0) + (s.go && s.go + 1))
    // Another run than the one it says it is.
    await assert.rejects(scout(RAPIER, stage, crossover, { ...trace, ticks: trace.ticks + 1 }, run, still), /another version/)
  })

test('nothing driven, nothing to film', () => {
  const run = newRun(RAPIER, thePass, crossover)
  assert.equal(run.soFar(), null)
  run.restart()
  run.step({ steer: 0, throttle: 1, brake: 0, handbrake: false, digital: true })
  assert.equal(run.soFar(), null)
})

const s = (seconds: number, more: Partial<Scout> = {}): Scout => ({ ticks: 99 + seconds * 60, go: 99, points: [], finished: true, ...more })
test('a road with an end is shown whole when it fits, and else its end', () => {
  const short = partOf(s(45), 'stage', 'best')
  assert.deepEqual([short.from, short.to, short.choice], [69, 99 + 2700, false])
  const long = partOf(s(90), 'stage', 'best')
  assert.equal(long.to, 99 + 5400)
  assert.ok(Math.abs((long.to - long.from) / 60 + TAIL + CARD - LONGEST) < 1e-9)
})

test('the highway: the half minute that earned the most, or the last one', () => {
  const run = s(120)
  // A point every tick, and ten of them between 40 and 60 seconds.
  let sum = 0
  run.points = Array.from({ length: Math.ceil(run.ticks / 6) }, (_, i) => (sum += i * 6 > 2400 && i * 6 <= 3600 ? 60 : 6))
  const best = partOf(run, 'highway', 'best')
  assert.ok(best.choice && best.from <= 2400 && best.to >= 3600 && best.to - best.from === ENDLESS * 60, `${best.from}`)
  assert.equal(partOf(run, 'highway', 'last').to, run.ticks)
  assert.equal(partOf(s(20), 'highway', 'best').choice, false)
  // All the same everywhere: the end of the run.
  assert.equal(richest(Array.from({ length: 1000 }, (_, i) => i), 1800), (1000 - 301) * 6)
  assert.equal(partOf(s(600, { finished: false }), 'cruise', 'best').what, 'the last 30 seconds')
})
