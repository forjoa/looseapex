import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { verify } from '../server/verify.ts'
import { buildOf, carById, cars, isOpen, keyOf } from '../src/config/cars.ts'
import { catalogue, engineId, itemById, rimCoatId, rimCoats, rimPrices, rimsId, tyresId, workshop } from '../src/config/economy.ts'
import { theSerpent } from '../src/config/serpent.ts'
import { buildFor, chooseBuild, mineAt } from '../src/garage.ts'
import { savingFor, setGoal } from '../src/goal.ts'
import { chooseRims, rimsFor } from '../src/rims.ts'
import { Race } from '../src/sim/race.ts'
import { encodeTrace } from '../src/sim/trace.ts'
import { Wallet } from '../src/wallet.ts'
import { keyboardBot, skills } from '../tools/bot.ts'

await RAPIER.init()
const kept = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }, configurable: true })
beforeEach(() => kept.clear())
const nothing = { owns: () => false }
const everything = { owns: () => true }

test('parts: everything on the shelves can be bought, once', () => {
  assert.equal(new Set(catalogue.map((i) => i.id)).size, catalogue.length)
  for (const f of Object.keys(rimPrices)) assert.ok(Object.hasOwn(cars, f) && !cars[f].leans, f)
  // The big engine is the dearest thing there is, by far.
  const big = itemById(engineId('roadster', 'hyper'))!
  assert.ok(big.price >= 4 * Math.max(...catalogue.filter((i) => !i.id.endsWith('-hyper')).map((i) => i.price)))
})

test('tyres: they do what they say, in the open class, and odd names are refused', () => {
  const own = cars.roadster.tyres
  const on = (t: string) => carById(`roadster+00000.${t}`)!
  for (const t of Object.keys(workshop.tyres)) {
    assert.ok(isOpen(buildOf(on(t))), t)
    assert.equal(keyOf(on(t)), `roadster+00000.${t}`)
    assert.deepEqual(on(t).body, cars.roadster.body)
  }
  assert.ok(on('sport').tyres.gripFront > own.gripFront && on('sport').tyres.offroad.grip < own.offroad.grip)
  assert.ok(on('gravel').tyres.gripFront < own.gripFront && on('gravel').tyres.offroad.grip > own.offroad.grip)
  assert.ok(on('drift').tyres.gripRear < own.gripRear)
  for (const odd of ['roadster+00000.', 'roadster+00000.soft', 'roadster+00000.toString', 'roadster+00000.sport~six', 'roadster.sport', 'bike+00000.sport', 'roadster+00000.sport.drift']) assert.equal(carById(odd), null, odd)
})

test('the W16: more power than anything that fits, heavy in front, and no other swap weighs', () => {
  const big = carById('roadster+00000~hyper')!
  assert.equal(big.body.mass, cars.roadster.body.mass + workshop.heavy.hyper.mass)
  assert.ok(big.body.centreOfMass[2] > cars.roadster.body.centreOfMass[2])
  for (const e of Object.keys(workshop.engines)) {
    if (e === 'hyper') continue
    const other = carById(`roadster+00000~${e}`)!
    assert.ok(big.drivetrain.power > other.drivetrain.power, e)
    assert.deepEqual(other.body, cars.roadster.body)
  }
})

test('the W16 on sport tyres: the server drives the same run', async () => {
  const name = 'roadster+00000~hyper.sport'
  const race = new Race(RAPIER, theSerpent, carById(name)!)
  race.restart()
  const bot = keyboardBot(race, skills.expert, 1)
  while (race.phase !== 'finished') race.step(bot())
  const text = await encodeTrace(race.last!)
  assert.deepEqual(await verify(theSerpent, text, true), { ok: true, car: name, ticks: race.clock, score: null })
  assert.equal((await verify(theSerpent, text)).ok, false)
})

test('a build only has the parts that were bought', () => {
  chooseBuild('roadster', { points: buildFor('roadster').points, engine: 'hyper', tyres: 'sport' })
  assert.equal(mineAt('roadster'), cars.roadster)
  const wallet = new Wallet()
  wallet.earn({ drift: 60_000, pass: 0, pace: 0, clean: 0 } as never, 'test')
  const owned = { owns: (id: string) => [engineId('roadster', 'hyper'), tyresId('roadster', 'sport')].includes(id) } as Wallet
  assert.deepEqual([buildFor('roadster', owned).engine, buildFor('roadster', owned).tyres], ['hyper', 'sport'])
})

test('rims: kept per car, only when bought, and nothing odd gets through', () => {
  chooseRims('roadster', { from: 'six', coat: 'gold' })
  assert.deepEqual(rimsFor('roadster', everything), { from: 'six', coat: 'gold' })
  assert.deepEqual(rimsFor('coupe', everything), {})
  assert.deepEqual(rimsFor('roadster', nothing), {})
  assert.deepEqual(rimsFor('roadster', { owns: (id) => id === rimCoatId('gold') }), { coat: 'gold' })
  assert.ok(itemById(rimsId('six')) && Object.entries(rimCoats).every(([c, { price }]) => !!itemById(rimCoatId(c)) === (price !== undefined)))
  for (const odd of ['[]', 'null', '{', '{"roadster":4}', '{"roadster":{"from":"toString","coat":"toString"}}', '{"roadster":{"from":"roadster"}}']) {
    kept.set('looseapex:rims', odd)
    assert.deepEqual(rimsFor('roadster', everything), {}, odd)
  }
})

test('goal: one at a time, gone once it is owned', () => {
  assert.equal(savingFor(nothing), null)
  setGoal(engineId('roadster', 'hyper'))
  assert.equal(savingFor(nothing)?.price, 40_000)
  assert.equal(savingFor(everything), null)
  kept.set('looseapex:goal', 'toString')
  assert.equal(savingFor(nothing), null)
})
