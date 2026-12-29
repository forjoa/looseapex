import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { appraise, stageOf, verify } from '../server/verify.ts'
import { carById, cars, keyOf, tuned } from '../src/config/cars.ts'
import { catalogue, economy, powerId, tuning } from '../src/config/economy.ts'
import { theHighway } from '../src/config/highway.ts'
import { theSerpent } from '../src/config/serpent.ts'
import { chooseStep, mineAt, stepOf, stepsOwned } from '../src/garage.ts'
import { has, paints } from '../src/paints.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { Meter, sumOf } from '../src/sim/meter.ts'
import { Race } from '../src/sim/race.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { chooseSound, soundOf, voiceFor } from '../src/sounds.ts'
import { Wallet } from '../src/wallet.ts'
import { keyboardBot, skills } from '../tools/bot.ts'

await RAPIER.init()
const kept = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }, configurable: true })
beforeEach(() => kept.clear())
const item = (id: string) => catalogue.find((i) => i.id === id)!

test('shop: every paint for sale is a paint, and none of the earned ones is sold', () => {
  const sold = catalogue.filter((i) => i.type === 'paint')
  assert.deepEqual(paints.filter((p) => p.item).map((p) => p.item), sold.map((i) => i.id))
  assert.equal(new Set(paints.map((p) => p.color)).size, paints.length)
  const nobody = { owns: () => false }
  assert.ok(paints.filter((p) => p.item).every((p) => !has(p, 999, 999, nobody)))
  assert.ok(paints.filter((p) => !p.item).every((p) => has(p, 21, 30, nobody)))
})

test('shop: the first paint is an evening, power is a long way', () => {
  const paint = Math.min(...catalogue.filter((i) => i.type === 'paint').map((i) => i.price))
  // Points a minute, driving slowly and driving well.
  assert.ok(paint / 30 <= 20, 'a slow driver has one in twenty minutes')
  assert.ok(tuning.price[0] / 200 >= 20 && tuning.price.reduce<number>((a, b) => a + b, 0) / 200 >= 180)
  // What was driven before there were points does not buy power.
  assert.ok(economy.welcome.most < tuning.price[0])
})

test('garage: a step has to be bought, in order, and is remembered', () => {
  const w = new Wallet()
  w.earn({ drift: 15_000 }, 'x')
  chooseStep('coupe', 3)
  assert.equal(stepOf('coupe'), 0)
  assert.equal(w.spend(item(powerId('coupe', 2))).ok, false)
  assert.ok(w.spend(item(powerId('coupe', 1))).ok && w.spend(item(powerId('coupe', 2))).ok)
  assert.deepEqual([stepsOwned('coupe'), stepOf('coupe'), stepsOwned('hatch')], [2, 2, 0])
  assert.equal(mineAt('coupe'), carById('coupe+2'))
  assert.equal(mineAt('coupe', { endless: true }), cars.coupe)
  chooseStep('coupe', 0)
  assert.equal(mineAt('coupe'), cars.coupe)
  for (const odd of ['[]', 'null', '{"coupe":"x"}', '{"coupe":-4}', '{']) {
    kept.set('looseapex:power', odd)
    assert.equal(stepOf('coupe'), 0, odd)
  }
})

test('tuned: only the engine changes, and the name says so', () => {
  for (const id of tuning.cars) for (const step of [1, 2, 3]) {
    const [was, is] = [cars[id], carById(`${id}+${step}`)!]
    assert.ok(is.drivetrain.power > was.drivetrain.power)
    assert.deepEqual({ ...is, tune: 0, name: '', drivetrain: { ...is.drivetrain, power: 0, maxForce: 0 } }, { ...was, tune: 0, name: '', drivetrain: { ...was.drivetrain, power: 0, maxForce: 0 } })
    assert.equal(keyOf(is), `${id}+${step}`)
  }
  assert.equal(tuned(cars.bike, 1), cars.bike)
  for (const odd of ['bike+1', 'coupe+4', 'coupe+0', 'coupe+', '+1', 'coupe+1+1', 'toString', 'toString+1']) assert.equal(carById(odd), null, odd)
})

test('tuned: a run proves its power, stays off the standard board, and is paid by the same meter', async () => {
  const car = carById('coupe+3')!
  const race = new Race(RAPIER, theSerpent, car)
  const meter = new Meter(race, theSerpent)
  race.onEvent = (e) => meter.on(e)
  race.restart()
  const bot = keyboardBot(race, skills.expert, 1)
  while (race.phase !== 'finished') { race.step(bot()); meter.step() }
  const text = await encodeTrace(race.last!)
  const trace = (await decodeTrace(text))!
  assert.equal(trace.car, 'coupe+3')
  assert.deepEqual(await verify(theSerpent, text, true), { ok: true, car: 'coupe+3', ticks: race.clock, score: null })
  assert.equal((await verify(theSerpent, text)).ok, false)
  assert.equal((await appraise(theSerpent, trace)).ok, false)
  const paid = await appraise(theSerpent, trace, true)
  assert.ok(paid.ok && sumOf(paid.earnings) === sumOf(meter.done!))
  // The same inputs called a standard car are another run.
  const lie = await verify(theSerpent, await encodeTrace({ ...trace, car: 'coupe' }))
  assert.ok(!lie.ok || lie.ticks !== race.clock)
})

test('tuned boards: one for every road, none for the highway', () => {
  const board = boardOf(theSerpent, true)
  assert.equal(board, `${boardOf(theSerpent)}+`)
  assert.equal(stageOf(board), theSerpent)
  assert.equal(stageOf(boardOf(theHighway, true)), null)
  assert.equal(stageOf(`${board}+`), null)
})

test('sounds: a car keeps the one it was given, and anything odd is its own', () => {
  assert.equal(voiceFor('coupe'), null)
  chooseSound('coupe', 'v8')
  chooseSound('truck', 'electric')
  assert.deepEqual([voiceFor('coupe'), voiceFor('truck'), voiceFor('hatch')], ['v8', 'electric', null])
  chooseSound('coupe', 'own')
  assert.equal(voiceFor('coupe'), null)
  for (const odd of ['[]', 'null', '{"coupe":"horn"}', '{"coupe":4}', '{']) {
    kept.set('looseapex:sound', odd)
    assert.equal(soundOf('coupe'), 'own', odd)
  }
  assert.equal(soundOf('toString'), 'own')
})
