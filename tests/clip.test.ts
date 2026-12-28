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
import { filmSet } from '../src/clip/set.ts'
import { cuts, direct, hearing, pose, slowly, type Camera } from '../src/clip/shots.ts'
import { theBowl } from '../src/config/arena.ts'
import { theForest } from '../src/config/forest.ts'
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

const s = (seconds: number, more: Partial<Scout> = {}): Omit<Scout, 'track'> => ({ ticks: 99 + seconds * 60, go: 99, points: [], finished: true, ...more })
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

const cameras: Camera[] = ['trackside', 'static', 'low', 'drone', 'auto']
for (const [name, stage] of [['the pass', thePass], ['the forest', theForest], ['the highway', theHighway], ['a cruise', cruises['cruise-coast']]] as const)
  test(`${name}: every camera films all of it, sees the car, and is the same twice`, async () => {
    const run = drive(stage, 25)
    const found = await scout(RAPIER, stage, crossover, run.soFar()!, run, still)
    const { track } = found
    const set = filmSet(run, track)
    const [from, to] = [Math.max(0, found.go - 30), found.ticks]
    for (const camera of cameras) {
      const shots = direct(camera, track, set, from, to, 2)
      assert.deepEqual(direct(camera, track, set, from, to, 2), shots)
      assert.equal(shots[0].from, from)
      assert.equal(shots.at(-1)!.to, to)
      let seen = 0
      for (const [i, s] of shots.entries()) {
        if (i) assert.equal(s.from, shots[i - 1].to)
        if (camera === 'auto') {
          assert.ok(i === 0 || s.kind !== shots[i - 1].kind, `${s.kind} twice`)
          const leap = track.leaps.some((l) => l === s.from || l === s.to)
          assert.ok(leap || (s.to - s.from >= 119 && s.to - s.from <= 241), `${s.kind} for ${s.to - s.from}`)
        }
        for (let t = s.from; t < s.to; t += 7) {
          const car = track.at(t)
          if (s.kind === 'chase' || s.kind === 'inside') { seen += 7; continue }
          const p = pose(s, track, set, t, 2)
          assert.deepEqual(pose(s, track, set, t, 2), p)
          assert.ok(Object.values({ ...p.at, ...p.look, fov: p.fov }).every(Number.isFinite))
          assert.ok(p.fov >= 13 && p.fov <= 74)
          if (!s.tripod && t + 1 < s.to) {
            // It travels with the car: no jumps of its own.
            const q = pose(s, track, set, t + 1, 2)
            assert.ok(Math.hypot(q.at.x - p.at.x, q.at.y - p.at.y, q.at.z - p.at.z) < track.speed(t) / 60 + 0.6, `${s.kind} jumps at ${t} by ${Math.hypot(q.at.x - p.at.x, q.at.z - p.at.z)}, ${track.leaps}, ${track.speed(t)}`)
          }
          if (set.sees(p.at, { ...car, y: car.y + 0.45 })) seen += 7
          const h = hearing(s, track, set, t, 2)
          assert.ok(h.gain > 0 && h.gain < 2 && h.pitch > 0.7 && h.pitch < 1.5 && Math.abs(h.pan) <= 0.8)
        }
      }
      assert.ok(seen / (to - from) > 0.8, `${camera} sees it ${((100 * seen) / (to - from)).toFixed(0)}% of the time`)
    }
  })

test('from the roadside it sounds higher as it comes and lower as it goes', async () => {
  const run = drive(theHighway, 20)
  const { track, go, ticks } = await scout(RAPIER, theHighway, crossover, run.soFar()!, run, still)
  const set = filmSet(run, track)
  const [shot] = direct('trackside', track, set, go + 400, Math.min(ticks, go + 640), 2)
  const [a, b] = [hearing(shot, track, set, shot.from + 5, 2), hearing(shot, track, set, shot.to - 5, 2)]
  assert.ok(a.pitch > 1.04 && b.pitch < 0.96, `${a.pitch} ${b.pitch}`)
})

test('a drift is a moment, and slow motion is for the best one', async () => {
  const run = newRun(RAPIER, theBowl, crossover)
  run.restart(1)
  for (let i = 0; i < 900; i++) run.step({ steer: 1, throttle: 1, brake: 0, handbrake: i % 90 < 14, digital: false })
  const { track, ticks, go } = await scout(RAPIER, theBowl, crossover, run.soFar()!, run, still)
  assert.ok(track.moments.some((m) => m.kind === 'drift'))
  const slow = slowly(track.moments, go, ticks)!
  assert.equal(slow.pace(slow.moment.peak), 0.5)
  assert.equal(slow.pace(slow.moment.peak - 200), 1)
  const added = Array.from({ length: ticks - go }, (_, i) => 1 / slow.pace(go + i) - 1).reduce((a, b) => a + b)
  assert.ok(added < 1.75 * 60, `${added}`)
  assert.equal(slowly([], 0, 1000), null)
})

test('cuts: a moment is not cut in two, and nothing is too short', () => {
  for (let at = 140; at < 800; at += 17) {
    const m = { kind: 'jump' as const, from: at - 40, to: at + 60, peak: at, score: 2 }
    const list = cuts(0, 900, [m], [], [120, 240])
    for (const c of list) assert.ok(c.to - c.from >= 119 && c.to - c.from <= 241, `${at}: ${list.map((c) => c.to - c.from)}`)
    assert.ok(list.some((c) => c.moment && c.from <= at && c.to > at))
  }
  // Back on the road somewhere else: a new shot, whatever its length.
  assert.ok(cuts(0, 600, [], [250], [120, 240]).some((c) => c.from === 250))
})

test('a near miss is seen from the other side, and nobody flies over a highway', async () => {
  const run = drive(theHighway, 20)
  const { track, go, ticks } = await scout(RAPIER, theHighway, crossover, run.soFar()!, run, still)
  const set = filmSet(run, track)
  const peak = Math.min(ticks, track.length) - 200
  track.add('pass', peak - 60, peak + 45, peak, 3, 1)
  const shots = direct('auto', track, set, go, ticks, 2)
  const shot = shots.find((s) => s.from <= peak && s.to > peak)!
  assert.equal(shot.moment, 'pass')
  if (shot.kind === 'low') assert.equal(shot.side, -1)
  for (const c of cameras) assert.ok(direct(c, track, set, go, ticks, 2).every((s) => s.kind !== 'drone' && s.kind !== 'orbit'))
})
