import assert from 'node:assert/strict'
import { test } from 'node:test'
import { thePass } from '../src/config/stage.ts'
import { game } from '../src/config/game.ts'
import { neutral } from '../src/input/controls.ts'
import { FRAME, loadGhost, saveGhost } from '../src/sim/ghost.ts'
import type { Race, RaceEvent } from '../src/sim/race.ts'
import { keyboardBot, skills } from '../tools/bot.ts'
import { newRace } from './helpers.ts'

function finish(race: Race, seed = 1) {
  const path: number[] = []
  race.restart()
  const bot = keyboardBot(race, skills.expert, seed)
  while (race.phase !== 'finished' && race.clock < 60 * 200) {
    if (race.phase === 'racing') path.push(...race.vehicle.body.translation() && [race.vehicle.body.translation().x, race.vehicle.body.translation().z])
    race.step(bot())
  }
  return { path, clock: race.clock }
}
const skipCountdown = (race: Race) => {
  race.restart()
  while (race.phase === 'countdown') race.step(neutral())
}

test('same inputs, same run: after a restart and in a fresh world', () => {
  const race = newRace()
  const a = finish(race)
  const b = finish(race)
  const c = finish(newRace())
  assert.equal(race.phase, 'finished')
  assert.equal(b.clock, a.clock)
  assert.equal(c.clock, a.clock)
  assert.deepEqual(b.path, a.path)
  assert.deepEqual(c.path, a.path)
})

test('the ghost is the run, exactly, also after saving and loading', () => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } })
  const race = newRace()
  const { path, clock } = finish(race)
  const ghost = race.best!
  assert.equal(ghost.ticks, clock)
  assert.equal(ghost.frames.length / FRAME, clock + 1)
  for (let i = 0; i < clock; i++) {
    assert.equal(ghost.frames[i * FRAME], path[i * 2])
    assert.equal(ghost.frames[i * FRAME + 2], path[i * 2 + 1])
  }
  assert.ok(saveGhost(thePass, 'crossover', ghost))
  // One frame in four is kept: the ones between come back true to a few centimetres.
  const back = loadGhost(thePass, 'crossover')!
  assert.deepEqual([back.ticks, back.splits, back.trace, back.frames.length], [ghost.ticks, ghost.splits, ghost.trace, ghost.frames.length])
  let far = 0
  for (let i = 0; i < clock; i++) far = Math.max(far, Math.hypot(back.frames[i * FRAME] - ghost.frames[i * FRAME], back.frames[i * FRAME + 1] - ghost.frames[i * FRAME + 1], back.frames[i * FRAME + 2] - ghost.frames[i * FRAME + 2]))
  assert.ok(far < 0.08, `${far} m off`)
  assert.equal(loadGhost(thePass, 'hatch'), null)
})

test('a slower run does not replace the best', () => {
  const race = newRace()
  finish(race)
  const best = race.best!
  best.ticks -= 200
  finish(race, 3)
  assert.equal(race.best, best)
})

test('skipping a gate does not count and tells the driver', () => {
  const race = newRace()
  const events: RaceEvent['type'][] = []
  race.onEvent = (e) => events.push(e.type)
  skipCountdown(race)
  // Appear past gate 1, then drive through gate 2.
  race.sim.place(race.terrain.poseAt(race.gates[2] - 6))
  race.step(neutral())
  for (let i = 0; i < 240; i++) race.step({ ...neutral(), throttle: 1 })
  assert.equal(race.next, 1)
  assert.ok(events.includes('missed'))
  assert.ok(!events.includes('gate'))
})

test('respawn: last gate, fixed penalty on the clock and in the recording', () => {
  const race = newRace()
  skipCountdown(race)
  race.sim.place(race.terrain.poseAt(race.gates[1] - 6))
  race.step(neutral())
  for (let i = 0; race.next === 1 && i < 300; i++) race.step({ ...neutral(), throttle: 1 })
  assert.equal(race.next, 2)
  for (let i = 0; i < 120; i++) race.step({ ...neutral(), throttle: 1, steer: 1 })
  const before = race.clock
  race.respawn()
  assert.equal(race.clock, before + game.respawnPenalty * 60)
  const gate = race.terrain.poseAt(race.gates[1])
  const p = race.vehicle.body.translation()
  assert.ok(Math.hypot(p.x - gate.x, p.z - gate.z) < 4)
})

test('a car on its roof is put back automatically', () => {
  const race = newRace()
  skipCountdown(race)
  const b = race.vehicle.body
  b.setTranslation({ ...b.translation(), y: b.translation().y + 1 }, true)
  b.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true)
  for (let i = 0; i < 60 * 8 && race.penalties === 0; i++) race.step(neutral())
  assert.equal(race.penalties, 1)
})
