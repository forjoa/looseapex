import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDb } from '../server/dev.ts'
import { handle } from '../server/handler.ts'
import { report, sorted } from '../server/report.ts'
import { fold, KEEP, sides, visit } from '../server/visits.ts'
import { bandOf, isEvent, lengthOf } from '../src/config/events.ts'
import { sinceOf, sourceOf } from '../src/pulse.ts'
import { today } from '../src/sim/daily.ts'

const sql = await memoryDb()
const DAY = 86_400_000
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const base = { v: 2, source: 'instagram', tag: 'giro', device: 'mobile', via: 'menu', since: 'new', fresh: true, races: 0, sums: {} }
const post = (body: object, headers: Record<string, string> = {}) => handle(new Request('http://x/api/beat', { method: 'POST', headers: { 'x-real-ip': '203.0.113.9', 'x-vercel-ip-country': 'MX', ...headers }, body: JSON.stringify({ ...base, ...body }) }), sql)
const tableOf = async (title: string, days = 30) => (await report(sql, days)).tables.find((t) => t.title === title)!

test('visits: messages of one tab are one visit, and its funnel adds up', async () => {
  await post({ id: id(1) })
  await post({ id: id(1), races: 1, sums: { 'start highway': 1, 'drive highway roadster': 1, 'hear v8': 1, 'finish highway': 1, 'crash highway': 1, 'band highway gold': 1, 'secs highway 60': 1 } })
  await post({ id: id(1), races: 1, sums: { 'start touge': 2, 'drive touge bike': 2, 'again touge': 1, 'left touge 1': 1, 'do name': 1, 'do share-run': 1 } })
  await post({ id: id(2), source: 'direct', tag: '', device: 'desktop', fresh: false }, { 'x-vercel-ip-country': 'ES' })
  const [all] = (await sides(sql, today())).filter((s) => s.dim === 'all')
  assert.deepEqual({ ...all, day: '' }, { day: '', dim: 'all', key: '', visits: 2, fresh: 1, started: 1, raced: 1, twice: 1, finished: 1, named: 1, shop: 0, shared: 1, joined: 0, races: 2 })
  assert.deepEqual((await tableOf('Our own links')).rows[0].slice(0, 4), ['giro', 1, 1, 1])
  assert.deepEqual((await tableOf('Roads')).rows.map((r) => [r[0], r[1], r[4], r[8]]), [['touge', 2, '0%', 0], ['highway', 1, '-', 0]])
  assert.deepEqual((await tableOf('Cars')).rows.slice(0, 2).map((r) => r[0]), ['bike', 'roadster'])
})

test('visits: what is not on the lists is thrown away, and nothing that says who is kept', async () => {
  await post({ id: 'not an id', sums: { 'start pass': 1 } })
  await post({ id: id(3), source: 'https://example.com/ana', tag: 'Ana Lopez', device: 'fridge', since: 4, sums: { 'start pass': 1e9, 'drive pass unicorn': 1, 'do dance': 1, 'pick pass; drop table': 1, 'constructor x': 1, 'finish pass': -2 }, name: 'Ana' }, { 'x-vercel-ip-country': 'Mexico' })
  const everything = JSON.stringify([await sql('select * from visits', []), await sql('select * from counts', [])])
  for (const secret of ['Ana', 'example', '203.0.113', 'fridge', 'unicorn', 'dance', 'Mexico', 'drop']) assert.ok(!everything.includes(secret), secret)
  const [row] = await sql('select source, tag, device, country, since, starts from visits where id = $1', [id(3)])
  assert.deepEqual(row, { source: 'other', tag: '', device: 'desktop', country: '', since: 'new', starts: 50 })
  const columns = (await sql("select column_name from information_schema.columns where table_name = 'visits' order by 1", [])).map((c) => c.column_name)
  assert.deepEqual(columns, ['country', 'day', 'device', 'finished', 'fresh', 'hour', 'id', 'joined', 'named', 'races', 'shared', 'shop', 'since', 'source', 'starts', 'tag', 'via'])
})

test('visits: the maker\'s own checks are in no report', async () => {
  const before = JSON.stringify(await report(sql))
  await post({ id: id(4), tag: 'test', races: 3, sums: { 'start wood': 3 } })
  assert.equal(JSON.stringify(await report(sql)), before)
  assert.equal((await sql('select 1 from visits where id = $1', [id(4)])).length, 1)
})

test('visits: after a month the rows are gone, and every number is still the same', async () => {
  const then = Date.now() - (KEEP + 3) * DAY
  for (let n = 10; n < 16; n++) await visit(sql, { ...base, id: id(n), races: n % 3, sums: { 'start pass': 2 } }, 'MX', then)
  const wide = () => sides(sql, today(then))
  const before = await wide()
  await fold(sql)
  await fold(sql)
  assert.deepEqual(await wide(), before)
  assert.equal((await sql('select 1 from visits where day < $1::date - 30', [today()])).length, 0)
  assert.equal((await sql("select 1 from visit_days where dim = 'all'", [])).length, 1)
})

test('visits: back the day after, and hours where people live', async () => {
  const own = await memoryDb()
  const at = Date.parse('2027-07-01T02:30:00Z')
  // This database is new, the server is not: its tables come with the first question.
  const again = '../server/visits.ts?own'
  const { tables } = (await import(again)) as typeof import('../server/visits.ts')
  await tables(own)
  for (let n = 1; n <= 4; n++) await visit(own, { ...base, id: id(n), sums: { 'start pass': 1 } }, 'MX', at)
  await visit(own, { ...base, id: id(9), since: '1' }, 'MX', at + DAY)
  const r = await report(own, 5, at + 2 * DAY)
  const days = r.tables.find((t) => t.title === 'Days')!.rows
  assert.deepEqual(days.map((d) => [d[0], d[1], d[3], d[4]]), [['2027-07-02', 1, 0, '-'], ['2027-07-01', 4, 4, '25%']])
  // Mexico has no summer time any more, Madrid has.
  const hours = r.tables.find((t) => t.title === 'Hours')!.rows
  assert.deepEqual([hours[20][1], hours[4][3], hours[2][5]], [4, 4, 4])
})

test('visits: seven days are seven days, from every side', async () => {
  for (const [n, ago] of [[30, 0], [31, 10]] as const) await visit(sql, { ...base, id: id(n), tag: 'weeks' }, 'FR', Date.now() - ago * DAY)
  const count = async (days: number) => (await tableOf('Our own links', days)).rows.find((r) => r[0] === 'weeks')![1]
  assert.deepEqual([await count(7), await count(30)], [1, 2])
})

test('visits: a country with a handful of visits is not shown by itself', async () => {
  assert.deepEqual((await tableOf('Country', 90)).rows.map((r) => [r[0], r[1]]), [['MX', 7], ['others', 3]])
  assert.deepEqual(sorted({ title: 'Coming back', head: [], rows: [['30+'], ['1'], ['new']] }).flat(), ['new', '1', '30+'])
})

test('visits: where from, how long ago, and how good, in few enough words', () => {
  const s = (r: string, ua = '') => sourceOf(r, ua, 'forjoa.github.io')
  assert.deepEqual([s('https://l.instagram.com/?u=x'), s('', 'Mozilla/5.0 Instagram 300.0'), s(''), s('https://forjoa.github.io/looseapex/'), s('https://notinstagram.com/'), s('https://www.google.com.mx/')], ['instagram', 'instagram', 'direct', 'direct', 'other', 'google'])
  assert.deepEqual(['2027-01-05', '2027-01-04', '2027-01-01', '2026-12-20', '2026-01-01', '2027-02-01', 'x'].map((d) => sinceOf(d, '2027-01-05')), ['new', '1', '2-6', '7-29', '30+', 'new', 'new'])
  assert.deepEqual([bandOf('highway', 0, 16_000), bandOf('attack', 3999), bandOf('drift', 3600, 17_737), lengthOf(899), lengthOf(1e6)], ['silver', '60', '15000', '15', '300+'])
  for (const k of ['band highway silver', 'band touge 60', 'secs attack 300+', 'left pass 3', 'do name']) assert.ok(isEvent(k), k)
  for (const k of ['left pass 4', 'left pass', 'start', 'do', 'toString pass', 'start pass pass']) assert.ok(!isEvent(k), k)
})

test('a run asks where it would land, and nothing goes up', async () => {
  for (const [player, ticks] of [['a', 3000], ['b', 4000], ['c', 5000]] as const)
    await sql("insert into runs (board, player, name, car, ticks, value, trace) values ('pass:4', $1, $2, 'hatch', $3, $3, $1)", [player.repeat(32), `N${player}`, ticks])
  const ask = async (run: string, player = '') => (await (await handle(new Request(`http://x/api/board?board=pass:4&player=${player}&run=${run}`), sql)).json())
  assert.deepEqual((await ask('4500')).would, { place: 3, total: 4, above: { name: 'Nb', ticks: 4000, score: null } })
  assert.deepEqual((await ask('100')).would, { place: 1, total: 4, above: null })
  // Whoever is up there already does not race themselves.
  assert.deepEqual((await ask('3500', 'b'.repeat(32))).would, { place: 2, total: 3, above: { name: 'Na', ticks: 3000, score: null } })
  assert.equal((await ask('x')).error, 'bad request')
  assert.equal((await ask('4500')).total, 3)
})
