import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { memoryDb } from '../server/dev.ts'
import { handle } from '../server/handler.ts'
import { isOwner, names, numbers, page } from '../server/numbers.ts'
import { report } from '../server/report.ts'

const sql = await memoryDb()
// As on the real server the first time: the table is not there yet.
await sql('drop table counts', [])
const beat = (body: unknown, who = '1') => handle(new Request('http://x/api/beat', { method: 'POST', headers: { 'x-real-ip': who }, body: typeof body === 'string' ? body : JSON.stringify(body) }), sql)
const run = (board: string, player: string, name: string, days = 0) =>
  sql("insert into runs (board, player, name, car, ticks, value, trace, created_at) values ($1, $2, $3, 'hatch', 1, 1, $4, now() - $5::int * interval '1 day')", [board, player, name, board + player, days])

test('a page adds up to sums, and only what is on the list', async () => {
  for (const b of [
    { place: 'pass', starts: 3, finishes: 1, again: 1, left: 2, back: 0, fps: 'full' },
    { place: 'pass', starts: 1, finishes: 0, again: 0, left: -1, back: 0, fps: '' },
    { place: 'daily', starts: 1, finishes: 1, again: 0, left: -1, back: 1, fps: 'low' },
    { place: 'nowhere', starts: 9 }, { place: 'pass', starts: 1e9, finishes: -4, again: 'x', left: 7, fps: 'warp', name: 'Ana' },
  ]) assert.equal((await beat(b)).status, 204)
  assert.equal((await beat('not json')).status, 400)
  assert.equal((await beat({ place: 'pass', more: 'x'.repeat(7000) })).status, 413)
  const { counts } = await numbers(sql)
  assert.deepEqual(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.today])), {
    'start pass': 54, 'finish pass': 1, 'again pass': 1, 'left pass 2': 1, 'fps full': 1, 'start daily': 1, 'finish daily': 1, 'back daily': 1, 'fps low': 1,
  })
  const columns = await sql("select column_name from information_schema.columns where table_name = 'counts' order by 1", [])
  assert.deepEqual(columns.map((c) => c.column_name), ['day', 'n', 'what'])
})

test('pilots this week: different people with a run put up in seven days', async () => {
  await run('pass:2', 'a', 'Ana')
  await run('coast-rain:2', 'a', 'Ana')
  await run('day-2026-12-20:1', 'b', '<b>Bo</b>', 3)
  await run('hills:1', 'c', 'Old', 9)
  const n = await numbers(sql)
  assert.deepEqual([n.pilotsToday, n.pilotsThisWeek, n.pilotsEver, n.milestone, n.next], [1, 2, 3, null, 100])
  assert.deepEqual(n.boardsThisWeek, { pass: 1, coast: 1, daily: 1 })
  assert.deepEqual((await names(sql)).sort(), ['<b>Bo</b>', 'Ana'])
  assert.match(page(n, await report(sql)), /<b class="n">2<\/b> pilots this week/)
})

test('a milestone is only ever one that has been passed', async () => {
  for (let i = 0; i < 99; i++) await run('mesa:1', `m${i}`, `m${i}`)
  const n = await numbers(sql)
  assert.deepEqual([n.pilotsThisWeek, n.milestone, n.next], [101, 100, 500])
})

test('the numbers are only for the owner, and look like nothing to anyone else', async () => {
  for (const q of ['', '?key=', '?key=guess', '?names'])
    assert.equal((await handle(new Request(`http://x/api/numbers${q}`), sql)).status, 404)
  const mine = createHash('sha256').update('mine').digest('hex')
  assert.ok(isOwner('mine', mine) && !isOwner('yours', mine) && !isOwner(null, mine))
})
