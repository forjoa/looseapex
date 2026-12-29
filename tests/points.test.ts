import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import { crossover } from '../src/config/car.ts'
import { coupe } from '../src/config/coupe.ts'
import { catalogue, economy, type Item } from '../src/config/economy.ts'
import { theHighway } from '../src/config/highway.ts'
import { thePass } from '../src/config/stage.ts'
import { neutral } from '../src/input/controls.ts'
import { idealTime, Meter, sumOf } from '../src/sim/meter.ts'
import { Rerun } from '../src/sim/replay.ts'
import { newRun, type Run } from '../src/sim/run.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { KEEP, migrate, openWallet, VERSION, Wallet } from '../src/wallet.ts'
import { arenaBot, highwayBot, keyboardBot, skills } from '../tools/bot.ts'

await RAPIER.init()
const kept = new Map<string, string>()
const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
beforeEach(() => kept.clear())
const KEY = 'looseapex:wallet'
const paint: Item = { id: 'paint-lava', type: 'paint', name: 'lava', price: 300 }
const one: Item = { id: 'coupe-power-1', type: 'upgrade', name: 'power 1', price: 100, car: 'coupe' }
const two: Item = { ...one, id: 'coupe-power-2', after: one.id }

test('wallet: earns with reasons, and the balance is what the ledger says', () => {
  const w = new Wallet()
  assert.equal(w.balance, 0)
  assert.equal(w.earn({ drift: 120, clean: 30 }, 'serpent, coupe'), 150)
  assert.equal(w.earn({ pass: 50 }, 'highway, boxer'), 50)
  assert.equal(w.balance, 200)
  assert.deepEqual([w.by.drift, w.by.clean, w.by.pass], [120, 30, 50])
  assert.deepEqual(w.entries.map((e) => [e.n, e.amount]), [[2, 50], [1, 150]])
  // Nothing, less than nothing and broken numbers are not points.
  assert.equal(w.earn({ drift: -5, pass: NaN, pace: 1.5 }, 'x') + w.earn({}, 'x'), 0)
  assert.equal(w.balance, 200)
})

test('wallet: buys a thing once, in order, and never on credit', () => {
  const w = new Wallet()
  w.earn({ drift: 450 }, 'bowl')
  assert.deepEqual(w.spend(two), { ok: false, why: 'locked' })
  assert.deepEqual(w.spend(paint), { ok: true, balance: 150 })
  assert.deepEqual(w.spend(paint), { ok: false, why: 'owned' })
  assert.deepEqual(w.spend(one), { ok: true, balance: 50 })
  assert.deepEqual(w.spend(two), { ok: false, why: 'short' })
  assert.deepEqual([w.balance, w.earned, w.spent, w.owns(paint.id), w.owns(two.id)], [50, 450, 400, true, false])
  assert.equal(w.entries[0].why, 'spend')
  assert.throws(() => w.spend({ ...paint, id: 'gift', price: -100 }))
})

test('wallet: is still there after a reload, and two tabs do not lose each other\'s points', () => {
  const [a, b] = [new Wallet(), new Wallet()]
  a.earn({ drift: 100 }, 'a')
  b.earn({ pace: 40 }, 'b')
  a.earn({ clean: 5 }, 'a')
  a.setName('Ana')
  const c = new Wallet()
  assert.deepEqual([c.balance, c.name, c.entries.length], [145, 'Ana', 3])
})

test('wallet: old lines go, their points stay', () => {
  const w = new Wallet()
  for (let i = 0; i < KEEP + 20; i++) w.earn({ drift: 2 }, 'x')
  const again = new Wallet()
  assert.deepEqual([again.entries.length, again.balance, again.by.drift, again.entries[0].n], [KEEP, 2 * (KEEP + 20), 2 * (KEEP + 20), KEEP + 20])
})

test('wallet: older, broken and newer files', () => {
  // From before the ledger: only a name.
  kept.set(KEY, JSON.stringify({ name: 'Bo' }))
  const old = new Wallet()
  old.earn({ pace: 10 }, 'x')
  assert.deepEqual([old.name, old.balance, JSON.parse(kept.get(KEY)!).version], ['Bo', 10, VERSION])
  // Numbers somebody has been at.
  const odd = migrate({ version: 1, earned: 100, spent: 900, n: 'x', by: { drift: -4 }, entries: [null, { amount: 'a' }], owned: ['a', 'a', 5] })!
  assert.deepEqual([odd.earned, odd.spent, odd.n, odd.by.drift, odd.entries.length, odd.owned], [100, 100, 0, 0, 0, ['a']])
  // Not a file at all: set aside, not thrown away.
  kept.set(KEY, '{"version":1,"earn')
  assert.equal(new Wallet().balance, 0)
  assert.equal(kept.get(`${KEY}:broken`), '{"version":1,"earn')
  // From a version of the game this one does not know: not touched.
  const future = JSON.stringify({ version: VERSION + 1, gems: 7 })
  kept.set(KEY, future)
  new Wallet().earn({ drift: 5 }, 'x')
  assert.equal(kept.get(KEY), future)
})

test('wallet: without storage it lasts for the visit', () => {
  const refuse = () => { throw new Error('denied') }
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: refuse, setItem: refuse, removeItem: refuse }, configurable: true, writable: true })
  const w = new Wallet()
  w.earn({ drift: 7 }, 'x')
  w.earn({ drift: 7 }, 'x')
  assert.equal(w.balance, 14)
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
})

test('wallet: goals and days from before are paid once', () => {
  assert.equal(openWallet(3, 4).balance, 3 * economy.welcome.goal + 4 * economy.welcome.day)
  assert.equal(openWallet(9, 9).balance, 3 * economy.welcome.goal + 4 * economy.welcome.day)
  kept.clear()
  assert.equal(openWallet(1e6, 1e6).balance, economy.welcome.most)
})

test('catalogue: ids are unique, prices whole, and every step leads to one before it', () => {
  const ids = catalogue.map((i) => i.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const i of catalogue) assert.ok(Number.isSafeInteger(i.price) && i.price > 0 && (!i.after || ids.includes(i.after)), i.id)
})

/** Drives with a meter on it, to the end or for so many seconds. */
const metered = (run: Run, stage: { id: string }, next: () => ReturnType<typeof neutral>, seconds = 300, nonce?: number) => {
  const m = new Meter(run, stage)
  run.onEvent = (e) => m.on(e)
  if (run.terrain) run.restart()
  else run.restart(nonce)
  for (let i = 0; i < seconds * 60 && run.phase !== 'finished'; i++) {
    run.step(next())
    m.step()
  }
  return m
}

test('points: the inputs of a run are worth the same when they are driven again', async () => {
  for (const [stage, car] of [[thePass, crossover], [theBowl, coupe], [theHighway, crossover]] as const) {
    const run = newRun(RAPIER, stage, car)
    const bot = !run.terrain ? highwayBot(run, 0.9, 3, 1) : run.drift ? arenaBot(run, skills.expert, 1) : keyboardBot(run, skills.expert, 1)
    const first = metered(run, stage, bot, 300, 977)
    assert.ok(first.done && sumOf(first.done) > 50, `${stage.id} ${JSON.stringify(first.done)}`)
    const again = new Rerun(RAPIER, stage, car, (await decodeTrace(await encodeTrace(run.last!)))!)
    const m = new Meter(again.run, stage)
    again.run.onEvent = (e) => m.on(e)
    again.start()
    while (again.step()) m.step()
    assert.deepEqual(m.done, first.done)
    assert.equal(again.run.clock, run.clock)
  }
})

test('points: better driving is paid better', () => {
  const by = (skill: string) => {
    const run = newRun(RAPIER, thePass, crossover)
    assert.ok(run.terrain)
    return sumOf(metered(run, thePass, keyboardBot(run, skills[skill], 1)).done!)
  }
  const [good, fair] = [by('expert'), by('average')]
  assert.ok(good > fair * 1.15, `${good} ${fair}`)
})

test('points: waiting and going round in circles are worth nothing', () => {
  // Circles on the spot at the start of the pass, half a minute of them.
  const run = newRun(RAPIER, thePass, coupe)
  let t = 0
  const circles = metered(run, thePass, () => ({ ...neutral(), throttle: 1, steer: 1, handbrake: t++ % 90 < 20 }), 35)
  assert.equal(circles.done, null)
  assert.ok(circles.sofar < 25, `circles ${circles.sofar}`)
  const idle = metered(newRun(RAPIER, thePass, coupe), thePass, neutral, 20)
  assert.equal(idle.sofar, 0)
  // The bowl with the wheel held over: a sixth of what a driver gets, at most.
  let n = 0
  const donut = metered(newRun(RAPIER, theBowl, coupe), theBowl, () => ({ ...neutral(), throttle: 1, steer: ++n > 420 ? 1 : 0, handbrake: n > 420 && n < 450 }))
  const bowl = newRun(RAPIER, theBowl, coupe)
  const driver = metered(bowl, theBowl, bowl.terrain ? arenaBot(bowl, skills.expert, 1) : neutral)
  assert.ok(sumOf(donut.done!) * 6 < sumOf(driver.done!), `${JSON.stringify(donut.done)} ${JSON.stringify(driver.done)}`)
})

test('points: every road has an ideal time, and arenas and the highway have none', () => {
  assert.ok(idealTime(newRun(RAPIER, thePass, crossover)) > 60)
  assert.equal(idealTime(newRun(RAPIER, theBowl, crossover)), 0)
  assert.equal(idealTime(newRun(RAPIER, theHighway, crossover)), 0)
})
