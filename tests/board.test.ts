import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import { hatch } from '../src/config/cars.ts'
import { thePass } from '../src/config/stage.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { current } from '../src/config/periods.ts'
import { today } from '../src/sim/daily.ts'
import { cleanName } from '../src/sim/player-name.ts'
import { Race } from '../src/sim/race.ts'
import { encodeTrace } from '../src/sim/trace.ts'
import { memoryDb } from '../server/dev.ts'
import { handle } from '../server/handler.ts'
import { isOpen, stageOf } from '../server/verify.ts'
import { arenaBot, backingOff, keyboardBot, skills } from '../tools/bot.ts'
import { newRace } from './helpers.ts'

const sql = await memoryDb()
const key = (n: number) => `player-key-number-${n}-xxxxxxxx`
let caller = 0
const call = async (path: string, body?: unknown) => {
  const r = await handle(new Request(`http://x${path}`, { headers: { 'x-real-ip': String(caller++) }, ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }) }), sql)
  return { status: r.status, ...(await r.json()) }
}
const drive = (race: Race, skill: string, seed = 2) => {
  race.restart()
  const bot = race.drift ? arenaBot(race, skills[skill], seed) : backingOff(race, keyboardBot(race, skills[skill], seed))
  let missed = false
  race.onEvent = (e) => (missed ||= e.type === 'missed')
  for (let i = 0; race.phase !== 'finished'; i++) {
    race.step(bot())
    if (missed) race.respawn()
    missed = false
    assert.ok(i < 60 * 300, 'the bot got lost')
  }
  return race.last!
}
const pass = boardOf(thePass)
const [fast, slow] = [drive(newRace(), 'expert'), drive(newRace(), 'average')]

test('board: runs are driven again, ranked, and only the best is kept', async () => {
  const [f, s] = [await encodeTrace(fast), await encodeTrace(slow)]
  const t0 = performance.now()
  const one = await call('/api/run', { board: pass, key: key(1), name: ' Ana  B ', trace: s })
  console.log(`verified in ${(performance.now() - t0).toFixed(0)} ms`)
  assert.equal(one.status, 200)
  assert.deepEqual([one.total, one.rows[0].name, one.rows[0].ticks, one.rows[0].car], [1, 'Ana B', slow.ticks, 'crossover'])
  const two = await call('/api/run', { board: pass, key: key(2), name: 'Bo', trace: f })
  assert.deepEqual(two.rows.map((r: { name: string }) => r.name), ['Bo', 'Ana B'])
  const mine = two.rows[0].player
  const ghost = await call(`/api/run?board=${pass}&player=${mine}`)
  assert.equal(ghost.trace, f)
  // A slower run changes the name, not the time.
  const again = drive(newRace(), 'average', 1)
  const three = await call('/api/run', { board: pass, key: key(2), name: 'Bob', trace: await encodeTrace(again) })
  assert.deepEqual([three.rows[0].name, three.rows[0].ticks, three.total], ['Bob', fast.ticks, 2])
  assert.equal((await call('/api/run', { board: pass, key: key(3), name: 'Thief', trace: f })).error, 'copy')
  assert.ok(!JSON.stringify(three).includes(key(2)))
})

test('board: today shows only bests set today', async () => {
  const all = await call(`/api/board?board=${pass}`)
  const day = await call(`/api/board?board=${pass}&today=1`)
  assert.equal(day.total, all.total)
  assert.equal(day.rows[0].day, today())
  await sql("update runs set created_at = now() - interval '2 days' where board = $1 and name = $2", [pass, 'Bob'])
  const later = await call(`/api/board?board=${pass}&today=1`)
  assert.deepEqual([later.total, later.rows[0].name, later.rows[0].place], [all.total - 1, 'Ana B', 1])
  assert.equal((await call(`/api/board?board=${pass}`)).total, all.total)
  await sql("update runs set created_at = now() - interval '8 days' where board = $1 and name = $2", [pass, 'Bob'])
  assert.equal((await call(`/api/board?board=${pass}&week=1`)).total, all.total - 1)
})

test('board: bests from older versions stay in sight, one per player, apart from the new ones', async () => {
  const [road, version] = pass.split(':')
  const old = (v: number, player: string, value: number) =>
    sql("insert into runs (board, player, name, car, ticks, value, trace) values ($1, $2, $2, 'hatch', $3, $3, $4)", [`${road}:${v}`, player, value, `${v}${player}`])
  await old(1, 'both', 5000)
  await old(Number(version) - 1, 'both', 4000)
  await old(1, 'first', 3000)
  const all = await call(`/api/board?board=${pass}`)
  assert.deepEqual(all.before.map((r: { name: string; ticks: number; place: number }) => [r.place, r.name, r.ticks]), [[1, 'first', 3000], [2, 'both', 4000]])
  assert.ok(!all.rows.some((r: { name: string }) => r.name === 'both' || r.name === 'first'))
  assert.deepEqual((await call(`/api/board?board=${pass}&today=1`)).before, [])
  // Nothing on the new board yet: the old ones are there all the same.
  await sql("insert into runs (board, player, name, car, ticks, score, value, trace) values ('bowl:1', 'x', 'x', 'hatch', 1, 900, -900, 'x')", [])
  const bowl = await call(`/api/board?board=${boardOf(theBowl)}`)
  assert.equal(bowl.before[0].score, 900)
})

test('board: invented times, wrong stages and old versions are refused', async () => {
  const send = async (t: typeof fast, board = pass) => (await call('/api/run', { board, key: key(9), name: 'x', trace: await encodeTrace(t) })).error
  assert.equal(await send({ ...fast, ticks: fast.ticks - 100 }), 'invalid')
  assert.equal(await send({ ...fast, physics: 1 }), 'version')
  assert.equal(await send({ ...fast, car: 'tank' }), 'invalid')
  assert.equal(await send({ ...fast, car: 'hatch' }), 'invalid')
  assert.equal(await send(fast, `day-${current('daily')}:4`), 'invalid')
  assert.equal(await send(fast, 'day-2026-12-07:4'), 'closed')
  assert.equal(await send(fast, 'day-2999-01-01:4'), 'no such board')
  assert.equal((await call('/api/run', { board: pass, key: key(9), name: 'x', trace: 'zzzz' })).error, 'invalid')
  assert.equal((await call('/api/run', { board: pass, key: 'short', name: 'x', trace: 'zzzz' })).status, 400)
  assert.equal((await call('/api/run', [])).status, 400)
  assert.equal((await call('/api/nothing')).status, 404)
})

test('board: the bowl ranks by points, most first', async () => {
  const board = boardOf(theBowl)
  const runs = [drive(new Race(RAPIER, theBowl, hatch), 'average'), drive(new Race(RAPIER, theBowl, hatch), 'expert')]
  let last
  for (const [i, r] of runs.entries()) last = await call('/api/run', { board, key: key(20 + i), name: `p${i}`, trace: await encodeTrace(r) })
  assert.equal(last.rows.length, 2)
  assert.ok(last.rows[0].score > last.rows[1].score)
})

test('board: a player can leave, and takes only their own runs along', async () => {
  assert.equal((await call('/api/forget', { key: key(1) })).removed, 1)
  const left = await call(`/api/board?board=${pass}`)
  assert.deepEqual(left.rows.map((r: { name: string }) => r.name), ['Bob'])
})

test('board: posting has a limit per caller', async () => {
  let status = 0
  for (let i = 0; i < 25; i++) status = (await handle(new Request('http://x/api/forget', { method: 'POST', body: '{}', headers: { 'x-real-ip': 'one' } }), sql)).status
  assert.equal(status, 429)
})

test('board: names and days', () => {
  assert.equal(cleanName('<b>José  Luis</b>'), 'bJosé Luisb')
  assert.equal(cleanName('a'.repeat(40)), 'a'.repeat(16))
  for (const bad of ['', '   ', '...', '\u202e', 5, null]) assert.equal(cleanName(bad), null)
  assert.equal(stageOf('day-2027-13-01:4'), null)
  assert.equal(stageOf(pass), thePass)
  const noon = Date.UTC(2027, 0, 10, 12)
  assert.ok(isOpen('day-2027-01-04:4', noon) && isOpen('dare-2027-01-09:7', noon) && !isOpen('day-2026-12-28:4', noon))
})
