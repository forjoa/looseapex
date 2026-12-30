import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { appraise, stageOf, verify } from '../server/verify.ts'
import { buildOf, carById, cars, isOpen, keyOf, noPoints, tuned } from '../src/config/cars.ts'
import { STATS, catalogue, economy, engineId, pointId, workshop } from '../src/config/economy.ts'
import { theHighway } from '../src/config/highway.ts'
import { theSerpent } from '../src/config/serpent.ts'
import { buildFor, chooseBuild, mineAt, movePoint, pointsOf } from '../src/garage.ts'
import { has, paints } from '../src/paints.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { Meter, sumOf } from '../src/sim/meter.ts'
import { Race } from '../src/sim/race.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { chooseSound, soundOf, voiceFor } from '../src/sounds.ts'
import { Wallet, migrate } from '../src/wallet.ts'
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

test('shop: the first paint is an evening, all the points of a car are a long way', () => {
  const paint = Math.min(...catalogue.filter((i) => i.type === 'paint').map((i) => i.price))
  // Points a minute, driving slowly and driving well.
  assert.ok(paint / 30 <= 20, 'a slow driver has one in twenty minutes')
  assert.equal(workshop.free + workshop.price.length, workshop.most)
  assert.ok(workshop.price.every((p, i, all) => !i || p > all[i - 1]))
  // Minutes of driving well.
  const all = workshop.price.reduce<number>((a, b) => a + b, 0) / 200
  assert.ok(all > 90 && all < 180, `${all}`)
  assert.ok(economy.welcome.most < workshop.price[0] + workshop.price[1] + workshop.price[2])
})

test('workshop: five points for everybody, up is one less, down gives it back', () => {
  assert.equal(pointsOf('coupe'), 5)
  assert.equal(mineAt('coupe'), cars.coupe)
  for (const s of ['power', 'power', 'drift', 'drift', 'drift'] as const) assert.ok(movePoint('coupe', s, 1))
  assert.equal(movePoint('coupe', 'grip', 1), false)
  assert.equal(keyOf(mineAt('coupe')), 'coupe+20030')
  assert.ok(movePoint('coupe', 'drift', -1) && movePoint('coupe', 'grip', 1))
  assert.equal(mineAt('coupe'), carById('coupe+20120'))
  assert.equal(movePoint('coupe', 'speed', -1), false)
  // Everybody is on the same highway, and in the car of the challenge.
  assert.equal(mineAt('coupe', { endless: true }), cars.coupe)
  assert.equal(mineAt('hatch'), cars.hatch)
  assert.equal(pointsOf('bike'), 0)
})

test('workshop: the sixth point is bought, in order, and nothing takes a stat past five', () => {
  const w = new Wallet()
  w.earn({ drift: 5000 }, 'x')
  chooseBuild('coupe', { points: { ...noPoints, power: 5, grip: 5 } })
  assert.deepEqual(buildFor('coupe').points, { ...noPoints, power: 5 })
  assert.equal(w.spend(item(pointId('coupe', 7))).ok, false)
  assert.ok(w.spend(item(pointId('coupe', 6))).ok && w.spend(item(pointId('coupe', 7))).ok)
  assert.deepEqual([pointsOf('coupe'), pointsOf('hatch')], [7, 5])
  assert.deepEqual(buildFor('coupe').points, { ...noPoints, power: 5, grip: 2 })
  assert.equal(movePoint('coupe', 'power', 1), false)
  chooseBuild('coupe', { points: noPoints, engine: 'boxer' })
  assert.equal(mineAt('coupe'), cars.coupe, 'not bought yet')
  assert.ok(w.spend(item(engineId('coupe', 'boxer'))).ok)
  assert.equal(keyOf(mineAt('coupe')), 'coupe+00000~boxer')
  for (const odd of ['[]', 'null', '{"coupe":"x"}', '{"coupe":{"points":{"power":-4,"grip":"many"},"engine":"toString"}}', '{']) {
    kept.set('looseapex:build', odd)
    assert.equal(mineAt('coupe'), cars.coupe, odd)
  }
})

test('workshop: a point does what it says, the rest stays, and the name tells', () => {
  const does = {
    power: (c: typeof cars.coupe) => c.drivetrain.power, speed: (c: typeof cars.coupe) => -c.drivetrain.drag, grip: (c: typeof cars.coupe) => c.tyres.gripFront,
    drift: (c: typeof cars.coupe) => c.help.carry - c.tyres.gripRear, brakes: (c: typeof cars.coupe) => c.drivetrain.brakeForce,
  }
  for (const id of workshop.cars) for (const s of STATS) {
    const with1 = tuned(cars[id], { points: { ...noPoints, [s]: 1 } })
    const with5 = tuned(cars[id], { points: { ...noPoints, [s]: 5 } })
    assert.ok(does[s](with1) > does[s](cars[id]) && does[s](with5) > does[s](with1), `${id} ${s}`)
    for (const other of STATS) if (other !== s) assert.ok(does[other](with5) <= does[other](cars[id]) + 0.12, `${id} ${s} ${other}`)
    assert.deepEqual([with5.body, with5.suspension, with5.wheels], [cars[id].body, cars[id].suspension, cars[id].wheels])
    assert.equal(carById(keyOf(with5)), with5)
    assert.ok(!with5.open && with5.name === cars[id].name)
  }
  assert.equal(isOpen(buildOf({ id: 'coupe', tune: '20120' })), false)
  assert.ok(carById('coupe+20121')!.open && carById('coupe+00000~six')!.open)
  for (const odd of ['bike+10000', 'coupe+2', 'coupe+00000', 'coupe+60000', 'coupe+', '+10000', 'coupe+55555', 'coupe+44440', 'coupe+10000~coupe', 'coupe+10000~bike', 'coupe+10000~', 'coupe+10000~toString', 'toString', 'toString+10000']) assert.equal(carById(odd), null, odd)
})

test('wallet: the steps of power from before are paid back to the last point', () => {
  const old = { version: 1, name: 'Bo', earned: 40_000, spent: 14_400, n: 9, by: {}, entries: [], owned: ['paint-sky', 'power-coupe-1', 'power-coupe-2'] }
  const now = migrate(old)!
  assert.deepEqual([now.earned, now.spent, now.owned, now.n], [40_000, 400, ['paint-sky'], 10])
  assert.deepEqual([now.entries.at(-1)!.amount, now.entries.at(-1)!.why], [14_000, 'refund'])
  // Nothing bought, nothing given back.
  assert.deepEqual([migrate({ ...old, spent: 400, owned: ['paint-sky'] })!.entries.length, migrate(now)!.spent], [0, 400])
})

test('tuned: a run proves its power, stays off the standard board, and is paid by the same meter', async () => {
  const car = carById('coupe+52422~six')!
  const race = new Race(RAPIER, theSerpent, car)
  const meter = new Meter(race, theSerpent)
  race.onEvent = (e) => meter.on(e)
  race.restart()
  const bot = keyboardBot(race, skills.expert, 1)
  while (race.phase !== 'finished') { race.step(bot()); meter.step() }
  const text = await encodeTrace(race.last!)
  const trace = (await decodeTrace(text))!
  assert.equal(trace.car, 'coupe+52422~six')
  assert.deepEqual(await verify(theSerpent, text, true), { ok: true, car: 'coupe+52422~six', ticks: race.clock, score: null })
  assert.equal((await verify(theSerpent, text)).ok, false)
  assert.equal((await appraise(theSerpent, trace)).ok, false)
  const paid = await appraise(theSerpent, trace, true)
  assert.ok(paid.ok && sumOf(paid.earnings) === sumOf(meter.done!))
  // The same inputs called a standard car are another run.
  const lie = await verify(theSerpent, await encodeTrace({ ...trace, car: 'coupe' }))
  assert.ok(!lie.ok || lie.ticks !== race.clock)
})

test('five points or fewer: the board everybody is on, and none of them on the highway', async () => {
  const race = new Race(RAPIER, theSerpent, carById('hatch+01310')!)
  race.restart()
  const bot = keyboardBot(race, skills.expert, 1)
  while (race.phase !== 'finished') race.step(bot())
  const text = await encodeTrace(race.last!)
  assert.deepEqual(await verify(theSerpent, text), { ok: true, car: 'hatch+01310', ticks: race.clock, score: null })
  assert.equal((await verify(theSerpent, text, true)).ok, false)
  assert.equal((await verify(theHighway, text)).ok, false)
})

test('open boards: one for every road, none for the highway', () => {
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
