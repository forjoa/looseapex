import { createHash } from 'node:crypto'
import { today } from '../src/sim/daily.ts'
import { cleanName } from '../src/sim/player-name.ts'
import { beat, isOwner, names, numbers, page } from './numbers.ts'
import { isOpen, stageOf, verify } from './verify.ts'

/** Parameterised query in, rows out. Neon in production, PGlite in tests. */
export type Sql = (text: string, params: unknown[]) => Promise<Record<string, unknown>[]>

const TOP = 10
const KEY = /^[\w-]{20,64}$/
const PLAYER = /^[0-9a-f]{32}$/
const playerOf = (key: string) => createHash('sha256').update(key).digest('hex').slice(0, 32)

class Refusal extends Error {
  status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}

const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
  'cache-control': 'no-store',
}
const json = (body: unknown, status = 200) => Response.json(body, { status, headers })

/** Replays cost CPU. Best effort, per instance, in memory only: addresses are never stored. */
const recent = new Map<string, number[]>()
function limit(who: string, most = 20, ms = 60_000) {
  const now = Date.now()
  const times = (recent.get(who) ?? []).filter((t) => now - t < ms)
  if (times.length >= most) throw new Refusal(429, 'slow down')
  recent.set(who, [...times, now])
  if (recent.size > 5000) recent.clear()
}

export async function handle(request: Request, sql: Sql): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  try {
    const url = new URL(request.url)
    const route = `${request.method} ${url.pathname}`
    if (route === 'GET /api/board') return json(await board(sql, url.searchParams.get('board') ?? '', url.searchParams.get('player'), url.searchParams.has('today')))
    if (route === 'GET /api/run') return json(await run(sql, url.searchParams.get('board') ?? '', url.searchParams.get('player') ?? ''))
    if (route === 'POST /api/beat') {
      limit(`beat ${request.headers.get('x-real-ip') ?? 'local'}`, 60)
      await beat(sql, await read(request, 1000))
      return new Response(null, { status: 204, headers })
    }
    if (route === 'GET /api/numbers') {
      limit(`numbers ${request.headers.get('x-real-ip') ?? 'local'}`, 30)
      // A wrong key looks like a page that is not there.
      if (!isOwner(url.searchParams.get('key'))) throw new Refusal(404, 'not found')
      const quiet = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' }
      if (url.searchParams.has('names')) return new Response((await names(sql)).join('\n'), { headers: { ...quiet, 'content-type': 'text/plain; charset=utf-8' } })
      const n = await numbers(sql)
      return url.searchParams.has('json') ? json(n) : new Response(page(n), { headers: { ...quiet, 'content-type': 'text/html; charset=utf-8' } })
    }
    if (route === 'POST /api/run' || route === 'POST /api/forget') {
      limit(request.headers.get('x-real-ip') ?? 'local')
      const body = await read(request)
      return json(route === 'POST /api/run' ? await submit(sql, body) : await forget(sql, body))
    }
    throw new Refusal(404, 'not found')
  } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, e.status)
    console.error(e)
    return json({ error: 'server' }, 500)
  }
}

async function read(request: Request, most = 70_000): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (text.length > most) throw new Refusal(413, 'too big')
  try {
    const v = JSON.parse(text)
    if (v && typeof v === 'object') return v
  } catch {
    // Falls through to the refusal.
  }
  throw new Refusal(400, 'bad request')
}

/** Everyone's best, or only the bests set since midnight, UTC. */
async function board(sql: Sql, name: string, player: string | null, fresh = false) {
  if (!stageOf(name)) throw new Refusal(404, 'no such board')
  const rows = await sql(
    `with ranked as (
       select player, name, car, ticks, score, to_char(created_at at time zone 'utc', 'YYYY-MM-DD') as day,
         (row_number() over (order by value, created_at))::int as place,
         (count(*) over ())::int as total
       from runs where board = $1 and created_at >= $4)
     select * from ranked where place <= $2 or player = $3 order by place`,
    [name, TOP, player && PLAYER.test(player) ? player : '', fresh ? `${today()}T00:00:00Z` : '2000-01-01T00:00:00Z'],
  )
  return { total: rows[0]?.total ?? 0, open: isOpen(name), rows: rows.map(({ total: _, ...r }) => r), before: fresh ? [] : await earlier(sql, name) }
}

/** Bests from when the cars drove differently: to read, not to beat. One per player, off the older boards of the same road. */
async function earlier(sql: Sql, name: string) {
  const [road, version] = name.split(':')
  const old = Array.from({ length: Number(version) - 1 }, (_, i) => `${road}:${i + 1}`)
  if (!old.length) return []
  return sql(
    `select player, name, car, ticks, score, to_char(created_at at time zone 'utc', 'YYYY-MM-DD') as day,
       (row_number() over (order by value, created_at))::int as place
     from (select distinct on (player) * from runs where board in (${old.map((_, i) => `$${i + 1}`)}) order by player, value, created_at) as bests
     order by place limit ${TOP}`,
    old,
  )
}

async function run(sql: Sql, name: string, player: string) {
  const [row] = await sql('select trace from runs where board = $1 and player = $2', [name, player])
  if (!row) throw new Refusal(404, 'no such run')
  return row
}

async function submit(sql: Sql, body: Record<string, unknown>) {
  const { board: id, key, trace } = body
  const name = cleanName(body.name)
  if (typeof id !== 'string' || typeof key !== 'string' || !KEY.test(key) || typeof trace !== 'string') throw new Refusal(400, 'bad request')
  if (!name) throw new Refusal(400, 'name')
  const stage = stageOf(id)
  if (!stage) throw new Refusal(404, 'no such board')
  if (!isOpen(id)) throw new Refusal(409, 'closed')
  const verdict = await verify(stage, trace)
  if (!verdict.ok) throw new Refusal(verdict.why === 'version' ? 409 : 422, verdict.why)
  const player = playerOf(key)
  const { car, ticks, score } = verdict
  const [copy] = await sql('select 1 from runs where board = $1 and md5(trace) = md5($2) and player <> $3', [id, trace, player])
  if (copy) throw new Refusal(409, 'copy')
  await sql(
    `insert into runs (board, player, name, car, ticks, score, value, trace) values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (board, player) do update
       set car = excluded.car, ticks = excluded.ticks, score = excluded.score, value = excluded.value, trace = excluded.trace, created_at = now()
       where excluded.value < runs.value`,
    [id, player, name, car, ticks, score, score === null ? ticks : -score, trace],
  )
  // A new name is a new name everywhere.
  await sql('update runs set name = $2 where player = $1 and name <> $2', [player, name])
  return board(sql, id, player)
}

/** Takes every run of this player off every board. */
async function forget(sql: Sql, { key }: Record<string, unknown>) {
  if (typeof key !== 'string' || !KEY.test(key)) throw new Refusal(400, 'bad request')
  const gone = await sql('delete from runs where player = $1 returning board', [playerOf(key)])
  return { removed: gone.length }
}
