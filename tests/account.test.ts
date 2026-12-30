import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDb } from '../server/dev.ts'
import { handle } from '../server/handler.ts'
import { account as A } from '../src/config/account.ts'
import { handleOf } from '../src/sim/player-name.ts'

const sql = await memoryDb()
/** Two browsers: each keeps its own things. */
const stores = { a: new Map<string, string>(), b: new Map<string, string>(), c: new Map<string, string>() }
let on: Map<string, string> = stores.a
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => on.get(k) ?? null, setItem: (k: string, v: string) => void on.set(k, String(v)), removeItem: (k: string) => void on.delete(k) } })
/** What happens to a message on its way: nothing, or the answer gets lost. */
let deaf = false
let caller = 0
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  const r = await handle(new Request(String(url), { method: init?.method, body: init?.body, headers: { 'x-real-ip': `ip${caller++}` } }), sql)
  if (deaf) throw new TypeError('no connection')
  return r
}) as typeof fetch
const { Account, merge } = await import('../src/account.ts')
const { Wallet, openWallet } = await import('../src/wallet.ts')
const { loadPlayer, savePlayer } = await import('../src/player.ts')
const { catalogue } = await import('../src/config/economy.ts')

const use = (who: keyof typeof stores) => (on = stores[who])
const call = async (body: object, ip = `x${caller++}`) => {
  const r = await handle(new Request('http://x/api/account', { method: 'POST', body: JSON.stringify(body), headers: { 'x-real-ip': ip } }), sql)
  return { status: r.status, ...(await r.json()) }
}
const PASS = 'correct horse'

test('account: made on one device, opened on another, and what a guest did there comes along', async () => {
  use('a')
  openWallet(0, 0).earn({ pace: 700 }, 'pass')
  const a = new Account()
  assert.match(a.name, /^Driver \d{4}$/)
  await a.create('Lucía', PASS)
  assert.ok(a.on && loadPlayer()!.name === 'Lucía')
  use('b')
  savePlayer(null)
  new Wallet().earn({ drift: 50 }, 'bowl')
  const b = new Account()
  await assert.rejects(b.signIn('lucia', 'wrong password'), /wrong/)
  assert.equal(b.on, false)
  await b.signIn('LUCIA', PASS)
  assert.deepEqual([new Wallet().balance, new Wallet().by.pace, new Wallet().by.drift], [750, 700, 50])
  use('a')
  assert.equal(await a.fetch(), true)
  assert.equal(new Wallet().balance, 750)
})

test('account: two devices at once lose nothing and count nothing twice', async () => {
  const [a, b] = [new Account(), new Account()]
  use('a'); new Wallet().earn({ pace: 100 }, 'a')
  use('b'); new Wallet().earn({ pace: 30 }, 'b')
  await b.sync()
  use('a'); await a.sync()
  assert.equal(new Wallet().balance, 880)
  use('b'); await b.fetch()
  assert.equal(new Wallet().balance, 880)
  // Bought on both before either knew: paid once.
  const item = catalogue.find((i) => i.type === 'paint' && i.price <= 800)!
  for (const [who, x] of [['a', a], ['b', b]] as const) { use(who); assert.ok(new Wallet().spend(item).ok); await x.sync() }
  use('a'); await a.fetch()
  assert.deepEqual([new Wallet().balance, new Wallet().owns(item.id)], [880 - item.price, true])
})

test('account: a save whose answer got lost is known again, even after somebody else saved', async () => {
  const [a, b] = [new Account(), new Account()]
  use('a')
  const before = new Wallet().balance
  new Wallet().earn({ clean: 40 }, 'a')
  deaf = true
  await assert.rejects(a.sync())
  deaf = false
  use('b'); await b.fetch(); new Wallet().earn({ clean: 5 }, 'b'); await b.sync()
  use('a'); new Wallet().earn({ clean: 2 }, 'a'); await a.sync()
  assert.equal(new Wallet().balance, before + 47)
  use('b'); await b.fetch()
  assert.equal(new Wallet().balance, before + 47)
})

test('account: signing out leaves a guest behind, with nothing of it, and only once all is safe', async () => {
  use('b')
  const b = new Account()
  const had = new Wallet().balance
  new Wallet().earn({ pace: 9 }, 'b')
  deaf = true
  await assert.rejects(b.signOut())
  assert.equal(new Wallet().balance, had + 9)
  deaf = false
  await b.signOut()
  assert.deepEqual([b.on, new Wallet().balance], [false, 0])
  await b.signIn('Lucía', PASS)
  assert.equal(new Wallet().balance, had + 9)
})

test('merge: goals and days are the sum of both, a choice is the last one made', () => {
  const m = merge({ feats: '[1,2]', days: '{"d1":1}', car: 'hatch', paint: '{"hatch":"red"}' }, { feats: '[2,3]', days: '{"d2":1}', car: 'coupe', paint: '{"hatch":"red"}', sound: '{}' }, { car: 'boxer', paint: '{"hatch":"red"}' })
  assert.deepEqual([JSON.parse(m.feats!), JSON.parse(m.days!), m.car, m.sound], [[1, 2, 3], { d1: 1, d2: 1 }, 'coupe', '{}'])
  assert.equal(merge({ car: 'hatch' }, { car: 'coupe' }, { car: 'coupe' }).car, 'hatch')
})

test('names: one owner each, however they are written, and doubles from before get a number', async () => {
  assert.equal(handleOf('José  Luis'), handleOf('jose-luis'))
  const key = (n: string) => `account-key-${n}-xxxxxxxxxxxx`
  assert.equal((await call({ do: 'create', key: key('t'), name: 'L.U.C.I.A', password: PASS })).error, 'taken')
  assert.equal((await call({ do: 'create', key: key('t'), name: 'Tomás', password: 'short' })).error, 'password')
  assert.equal((await call({ do: 'create', key: key('t'), name: 'Tomasito', password: 'tomasito' })).error, 'password')
  assert.equal((await call({ do: 'create', key: key('t'), name: 'Tomasito', password: PASS })).name, 'Tomasito')
  assert.equal((await call({ do: 'create', key: key('t'), name: 'Tomasito', password: PASS })).error, 'have one')
  assert.equal((await call({ do: 'name', key: key('t'), name: 'lucia' })).error, 'taken')
  assert.equal((await call({ do: 'name', key: key('t'), name: 'Tom' })).name, 'Tom')
  // The old one is free again, and the account answers to the new one.
  assert.equal((await call({ do: 'open', name: 'tomasito', password: PASS })).error, 'wrong')
  assert.equal((await call({ do: 'open', name: 'tom', password: PASS })).key, key('t'))
  // A new password needs the key, not the old password.
  await call({ do: 'password', key: key('t'), password: 'something else' })
  assert.equal((await call({ do: 'open', name: 'tom', password: PASS })).error, 'wrong')
  assert.equal((await call({ do: 'open', name: 'tom', password: 'something else' })).key, key('t'))

  const old = await memoryDb()
  await old("insert into runs (board, player, name, car, ticks, value, trace, created_at) values ('pass:3','p1','joaquin','hatch',1,1,'x', now() - interval '2 days'), ('pass:3','p2','Joaquín','hatch',2,2,'y', now())", [])
  // A server of its own: tables are made once per process.
  const { settle } = await import('../server/league.ts')
  await old('create table pilots (player text primary key, name text, since timestamptz)', [])
  await old('create table handles (handle text primary key, player text not null)', [])
  await old('insert into pilots select player, name, created_at from runs', [])
  await settle(old)
  assert.deepEqual((await old('select name from pilots order by player', [])).map((r) => r.name), ['joaquin', 'Joaquín 2'])
  assert.deepEqual((await old('select name from runs order by player', [])).map((r) => r.name), ['joaquin', 'Joaquín 2'])
})

test('account: nothing in the database opens it, and guessing is slow', async () => {
  const everything = JSON.stringify([await sql('select * from accounts', []), await sql('select * from pilots', []), await sql('select * from handles', []), await sql('select * from tries', [])])
  for (const secret of [PASS, 'something else', loadPlayer()!.key, 'account-key-t']) assert.ok(!everything.includes(secret))
  let last = 0
  for (let i = 0; i <= A.tries; i++) last = (await call({ do: 'open', name: 'tom', password: `guess ${i}` })).status
  assert.equal(last, 429)
  assert.equal((await call({ do: 'open', name: 'tom', password: 'something else' })).status, 429)
  assert.equal((await call({ do: 'open', name: 'nobody at all', password: 'whatever' })).error, 'wrong')
  for (let i = 0; i < 11; i++) last = (await call({ do: 'open', name: `n${i}`, password: 'x' }, 'one-ip')).status
  assert.equal(last, 429)
})

test('account: leaving the boards takes all of it, and the name is free', async () => {
  const { key } = loadPlayer()!
  const save = await call({ do: 'save', key, rev: 1, data: 'x'.repeat(A.room + 1) })
  assert.equal(save.error, 'bad request')
  await handle(new Request('http://x/api/forget', { method: 'POST', body: JSON.stringify({ key }) }), sql)
  assert.equal((await call({ do: 'load', key })).error, 'nobody')
  for (const t of ['accounts', 'saves', 'handles', 'pilots']) assert.equal((await sql(`select count(*)::int as n from ${t}`, []))[0].n, t === 'saves' ? 0 : 1, t)
})
