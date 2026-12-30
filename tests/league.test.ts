import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import { coupe } from '../src/config/coupe.ts'
import { RATES } from '../src/config/economy.ts'
import { theHighway } from '../src/config/highway.ts'
import { cleanCode, league as L, weekOf } from '../src/config/league.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { sumOf, Meter } from '../src/sim/meter.ts'
import { newRun } from '../src/sim/run.ts'
import { decodeTrace, encodeTrace, type Trace } from '../src/sim/trace.ts'
import { memoryDb } from '../server/dev.ts'
import { handle } from '../server/handler.ts'
import { drive } from '../server/league.ts'
import { arenaBot, highwayBot, skills } from '../tools/bot.ts'

await RAPIER.init()
const sql = await memoryDb()
const key = (n: string) => `league-key-${n}-xxxxxxxxxxxxxxxx`
let caller = 0
const call = async (path: string, body?: unknown, from = `c${caller++}`) => {
  const r = await handle(new Request(`http://x${path}`, { headers: { 'x-real-ip': from }, ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }) }), sql)
  return { status: r.status, ...(await r.json()) }
}
const act = (who: string, what: string, more: object = {}) => call('/api/league', { key: key(who), name: who, do: what, ...more })
const send = (who: string, board: string, trace: string, more: object = {}) => call('/api/drive', { key: key(who), board, trace, rates: RATES, ...more })

/** One driven run: its inputs, and what a meter on this side makes of it. */
const run = async (stage: typeof theBowl, skill: string, seed: number) => {
  const race = newRun(RAPIER, stage, coupe)
  const meter = new Meter(race, stage)
  race.onEvent = (e) => meter.on(e)
  if (race.terrain) race.restart()
  else race.restart(977 + seed)
  const bot = race.terrain ? arenaBot(race, skills[skill], seed) : highwayBot(race, 0.9, 3, seed)
  while (race.phase !== 'finished') {
    race.step(bot())
    meter.step()
  }
  return { trace: race.last!, text: await encodeTrace(race.last!), points: sumOf(meter.done!) }
}
const bowl = boardOf(theBowl)
const [good, fair, more] = await Promise.all([run(theBowl, 'expert', 1), run(theBowl, 'average', 1), run(theBowl, 'expert', 2)])

test('league: create, look at the invitation, join with a nickname and the code', async () => {
  const made = await act('ana', 'create', { title: 'Los  Lentos <3', weekly: true })
  assert.equal(made.status, 200)
  const [l] = made.leagues
  assert.deepEqual([l.name, l.weekly, l.own, l.members.length, l.members[0].name], ['Los Lentos 3', true, true, 1, 'ana'])
  assert.match(l.code, new RegExp(`^[${L.letters}]{${L.length}}$`))
  // Typed by hand, as people do. A stranger with the link sees the name and how many, and nobody in it.
  const look = await call(`/api/league?code=${l.code.toLowerCase().slice(0, 3)}-${l.code.slice(3)}`)
  assert.deepEqual([look.name, look.members, look.weekly], ['Los Lentos 3', 1, true])
  assert.ok(!JSON.stringify(look).includes('ana'))
  const joined = await act('bo', 'join', { code: l.code })
  assert.deepEqual(joined.leagues[0].members.map((m: { name: string }) => m.name), ['ana', 'bo'])
  assert.equal(joined.leagues[0].own, false)
  assert.equal((await act('bo', 'join', { code: l.code })).leagues[0].members.length, 2)
  assert.equal((await act('cy', 'join', { code: 'ZZZZZZ' })).error, 'no league')
  assert.equal((await act('cy', 'join', { code: l.code, name: '...' })).error, 'name')
  assert.deepEqual((await act('cy', 'mine')).leagues, [])
  assert.ok(!JSON.stringify(joined).includes(key('ana')))
})

test('league: points are what the server gets when it drives the run itself', async () => {
  const a = await send('ana', bowl, good.text)
  assert.deepEqual([a.status, a.points], [200, good.points])
  // Whatever else is in the message is not read.
  const b = await send('bo', bowl, fair.text, { points: 999_999, score: 999_999 })
  assert.equal(b.points, fair.points)
  const [l] = (await act('bo', 'mine')).leagues
  assert.deepEqual(l.members.map((m: { name: string; points: number; runs: number }) => [m.name, m.points, m.runs]).sort(), [['ana', good.points, 1], ['bo', fair.points, 1]].sort())
  assert.ok(l.members[0].points >= l.members[1].points)
  assert.deepEqual(l.bests.map((x: { board: string }) => x.board), [bowl, bowl])
})

test('league: the same run twice, in new wrapping, by somebody else or by nobody', async () => {
  assert.equal((await send('ana', bowl, good.text)).error, 'copy')
  assert.equal((await send('bo', bowl, good.text)).error, 'copy')
  // The same inputs cut into other pieces.
  const t = (await decodeTrace(good.text))!
  const i = t.runs.findIndex((n, k) => k % 2 === 1 && n > 3)
  const cut: Trace = { ...t, runs: [...t.runs.slice(0, i), 1, t.runs[i - 1], t.runs[i] - 1, ...t.runs.slice(i + 1)] }
  assert.equal((await send('bo', bowl, await encodeTrace(cut))).error, 'copy')
  assert.equal((await send('stranger', bowl, more.text)).error, 'no league')
})

test('league: invented runs are refused', async () => {
  assert.equal((await send('ana', bowl, await encodeTrace({ ...more.trace, ticks: more.trace.ticks - 60 }))).error, 'invalid')
  assert.equal((await send('ana', bowl, await encodeTrace({ ...more.trace, physics: 1 }))).error, 'version')
  assert.equal((await send('ana', bowl, await encodeTrace({ ...more.trace, car: 'tank' }))).error, 'invalid')
  assert.equal((await send('ana', 'day-2999-01-01:4', more.text)).error, 'no such board')
  assert.equal((await send('ana', 'day-2026-12-07:4', more.text)).status >= 400, true)
  assert.equal((await send('ana', bowl, 'zzzz')).error, 'invalid')
  assert.equal((await send('ana', bowl, more.text, { rates: RATES + 1 })).error, 'version')
  assert.equal((await call('/api/drive', { key: 'short', board: bowl, trace: 'x' })).status, 400)
})

test('league: nobody drives for longer than there has been time, or all day', async () => {
  const player = (await act('ana', 'mine')).leagues[0].members.find((m: { name: string }) => m.name === 'ana').player
  const before = await sql('select points, ticks from points where player = $1', [player])
  await sql('update points set ticks = $2 where player = $1', [player, (L.grace + 60) * 60])
  assert.equal((await send('ana', bowl, more.text)).error, 'too much')
  // Here for a month, but four hours today are enough.
  await sql("update pilots set since = now() - interval '30 days' where player = $1", [player])
  await sql('update points set ticks = $2 where player = $1', [player, L.day * 60])
  assert.equal((await send('ana', bowl, more.text)).error, 'enough')
  const [after] = await sql('select points from points where player = $1', [player])
  assert.equal(after.points, before[0].points)
  await sql('update points set ticks = $2 where player = $1', [player, before[0].ticks])
})

test('league: a best from before joining is shown and pays nothing', async () => {
  const other = await run(theBowl, 'average', 5)
  const was = (await act('bo', 'mine')).leagues[0]
  assert.equal((await send('bo', bowl, other.text, { old: true })).points, 0)
  const now = (await act('bo', 'mine')).leagues[0]
  assert.deepEqual(now.members, was.members)
})

test('league: a new week begins at nothing, all time does not, and bests stay', async () => {
  const [l] = (await act('ana', 'mine')).leagues
  await sql("update points set day = day - 8", [])
  await sql("update leagues set created_at = now() - interval '30 days'", [])
  const [week] = (await act('ana', 'mine')).leagues
  assert.deepEqual([week.members.map((m: { points: number }) => m.points), week.bests.length, week.since], [[0, 0], 2, weekOf()])
  assert.equal((await act('bo', 'weekly', { code: l.code, weekly: false })).error, 'not yours')
  const [ever] = (await act('ana', 'weekly', { code: l.code, weekly: false })).leagues
  assert.equal(ever.members.find((m: { name: string }) => m.name === 'ana').points, good.points)
  assert.equal(ever.bests.length, 2)
})

test('league: names, removing, leaving, and who takes over', async () => {
  const [l] = (await act('ana', 'mine')).leagues
  const three = (await act('cy', 'join', { code: l.code })).leagues[0]
  const id = (n: string) => three.members.find((m: { name: string }) => m.name === n).player
  assert.equal((await act('bo', 'remove', { code: l.code, player: id('cy') })).error, 'not yours')
  assert.equal((await act('ana', 'remove', { code: l.code, player: id('cy') })).leagues[0].members.length, 2)
  // Under a new name everywhere.
  assert.ok((await act('bo', 'join', { code: l.code, name: 'Bobby' })).leagues[0].members.some((m: { name: string }) => m.name === 'Bobby'))
  await act('ana', 'leave', { code: l.code })
  const [left] = (await act('bo', 'mine')).leagues
  assert.deepEqual([left.members.length, left.own], [1, true])
  // Off the boards means out of the leagues too, and an empty league is gone.
  await call('/api/forget', { key: key('bo') })
  assert.equal((await call(`/api/league?code=${l.code}`)).error, 'no league')
  assert.deepEqual(await sql('select * from bests where player = $1', [id('bo')]), [])
})

test('league: as many as there is room for', async () => {
  for (let i = 0; i < L.each; i++) assert.equal((await act('dee', 'create', { title: `n ${i}`, weekly: false })).status, 200)
  assert.equal((await act('dee', 'create', { title: 'one more' })).error, 'too many')
  const { code } = (await act('dee', 'mine')).leagues[0]
  await sql(`insert into pilots (player, name) select 'p' || n, 'p' || n from generate_series(1, ${L.members}) n`, [])
  await sql(`insert into members (code, player) select $1, 'p' || n from generate_series(1, ${L.members - 1}) n`, [code])
  assert.equal((await act('eve', 'join', { code })).error, 'full')
})

test('league: a highway run counts too, and the same message twice at once is paid once', async () => {
  const r = await run(theHighway, 'expert', 1)
  const body = { key: key('dee'), board: boardOf(theHighway), trace: r.text, rates: RATES }
  const both = await Promise.allSettled([drive(sql, body), drive(sql, body)])
  assert.deepEqual(both.map((b) => b.status).sort(), ['fulfilled', 'rejected'])
  assert.equal((await act('dee', 'mine')).leagues[0].members.find((m: { name: string }) => m.name === 'dee').points, r.points)
})

test('league: guessing codes has a limit', async () => {
  let last
  for (let i = 0; i < 12; i++) last = await call('/api/league', { key: key('mal'), name: 'mal', do: 'join', code: 'ABCDEF' }, 'one place')
  assert.equal(last.status, 429)
})

test('league: codes and weeks', () => {
  assert.equal(cleanCode(' abc-def '), 'ABCDEF')
  for (const bad of ['ABCDE', 'ABCDE0', 'ABCDEFG', '', 5, null]) assert.equal(cleanCode(bad), null)
  assert.equal(weekOf(Date.UTC(2026, 11, 29, 23)), '2026-12-28')
  assert.equal(weekOf(Date.UTC(2027, 0, 3, 23)), '2026-12-28')
  assert.equal(weekOf(Date.UTC(2027, 0, 4, 0)), '2027-01-04')
})

test('global board: everyone with a run on a public board, all modes in one sum, and nobody who only plays with friends', async () => {
  const world = (more = '') => call(`/api/world?week=1${more}`)
  // Ana and Bo gave their names to a league, and to nobody else.
  assert.ok(!(await world()).rows.some((r: { name: string }) => r.name === 'ana' || r.name === 'bo'))
  await call('/api/run', { board: bowl, key: key('eva'), name: 'Eva', trace: (await run(theBowl, 'expert', 5)).text })
  const next = await run(theBowl, 'average', 6)
  // No league, and it counts.
  const got = await send('eva', bowl, next.text)
  assert.deepEqual([got.status, got.points], [200, next.points])
  const w = await world()
  assert.deepEqual(w.rows.map((r: { name: string; points: number; runs: number; place: number }) => [r.name, r.points, r.runs, r.place]), [['Eva', next.points, 1, 1]])
  assert.equal((await send('nobody', bowl, next.text)).status, 403)
  // Last week is history on one side of it only.
  await sql("update points set day = day - 7 where player = $1", [w.rows[0].player])
  assert.equal((await world()).total, 0)
  assert.equal((await call('/api/world')).total, 1)
  await call('/api/forget', { key: key('eva') })
  assert.equal((await call('/api/world')).total, 0)
})
