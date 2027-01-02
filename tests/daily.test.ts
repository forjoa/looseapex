import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { merge } from '../src/account.ts'
import { itemById, rimCoatId, rimCoats, week, weekly } from '../src/config/economy.ts'
import { collect, following, thisWeek, waiting } from '../src/daily.ts'
import { rimsFor, chooseRims } from '../src/rims.ts'
import { Wallet } from '../src/wallet.ts'

const kept = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }, configurable: true })
beforeEach(() => kept.clear())
const DAY = 86_400_000
const first = Date.parse('2027-01-04T12:00:00Z')

test('daily: once a day, seven days up, and the week begins again', () => {
  const wallet = new Wallet()
  let sum = 0
  for (let i = 0; i < 8; i++) {
    const now = first + i * DAY
    assert.equal(waiting(now)?.points, week[i % 7])
    assert.equal(collect(wallet, now)?.day, (i % 7) + 1)
    assert.equal(collect(wallet, now + 1000), null)
    sum += week[i % 7]
    assert.equal(wallet.balance, sum)
  }
  assert.equal(wallet.by.daily, sum)
  assert.equal(new Wallet().balance, sum)
})

test('daily: a missed day moves nothing back, and neither does the clock', () => {
  const wallet = new Wallet()
  collect(wallet, first)
  assert.equal(collect(wallet, first - 3 * DAY), null)
  assert.equal(collect(wallet, first + 9 * DAY)?.day, 2)
  assert.equal(following().points, week[2])
})

test('daily: the seventh day brings a colour that no shop has, three weeks long', () => {
  const wallet = new Wallet()
  for (let i = 0; i < 28; i++) {
    const r = collect(wallet, first + i * DAY)!
    assert.equal(r.coat, i % 7 === 6 ? weekly[(i - 6) / 7] : undefined)
  }
  for (const c of weekly) {
    assert.ok(rimCoats[c] && !itemById(rimCoatId(c)) && wallet.owns(rimCoatId(c)), c)
    chooseRims('coupe', { coat: c })
    assert.deepEqual(rimsFor('coupe', new Wallet()), { coat: c })
  }
  assert.equal(wallet.spent, 0)
})

test('daily: a full week stays in sight for the rest of its day', () => {
  const wallet = new Wallet()
  for (let i = 0; i < 7; i++) collect(wallet, first + i * DAY)
  assert.deepEqual([thisWeek(first + 6 * DAY).got, thisWeek(first + 6 * DAY).open], [7, false])
  assert.deepEqual([thisWeek(first + 7 * DAY).got, thisWeek(first + 7 * DAY).open], [0, true])
})

test('daily: odd storage is the beginning, and two devices do not collect one day twice', () => {
  for (const odd of ['[]', 'null', '{', '{"n":-1,"last":"2027-01-04"}', '{"n":3}', '{"n":1.5,"last":"x"}']) {
    kept.set('looseapex:daily', odd)
    assert.equal(waiting(first)?.day, 1, odd)
  }
  const out = merge({ daily: '{"n":4,"last":"2027-01-05"}' }, { daily: '{"n":3,"last":"2027-01-06"}' })
  assert.deepEqual(JSON.parse(out.daily!), { n: 4, last: '2027-01-06' })
})
