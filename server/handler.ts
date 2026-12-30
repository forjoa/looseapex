import { today } from '../src/sim/daily.ts'
import { weekOf } from '../src/config/league.ts'
import { isTuned } from '../src/sim/board-id.ts'
import { cleanName } from '../src/sim/player-name.ts'
import { KEY, limit, PLAYER, playerOf, Refusal, type Sql } from './common.ts'
import { act as account } from './accounts.ts'
import { act, drive, world, forgetLeagues, preview, renamed } from './league.ts'
import { beat, isOwner, names, numbers, page } from './numbers.ts'
import { report } from './report.ts'
import { isOpen, stageOf, verify } from './verify.ts'
import { visit } from './visits.ts'

export type { Sql }

const TOP = 10

const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
  'cache-control': 'no-store',
}
const json = (body: unknown, status = 200) => Response.json(body, { status, headers })

export async function handle(request: Request, sql: Sql): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  try {
    const url = new URL(request.url)
    const route = `${request.method} ${url.pathname}`
    if (route === 'GET /api/board') return json(await board(sql, url.searchParams.get('board') ?? '', url.searchParams.get('player'), url.searchParams.has('week') ? weekOf() : url.searchParams.has('today') ? today() : null, url.searchParams.get('run')))
    if (route === 'GET /api/world') return json(await world(sql, url.searchParams.get('player'), url.searchParams.has('week')))
    if (route === 'GET /api/run') return json(await run(sql, url.searchParams.get('board') ?? '', url.searchParams.get('player') ?? ''))
    if (route === 'POST /api/beat') {
      limit(`beat ${request.headers.get('x-real-ip') ?? 'local'}`, 60)
      const b = await read(request, 6000)
      if (b.v === 2) await visit(sql, b, request.headers.get('x-vercel-ip-country'))
      else await beat(sql, b)
      return new Response(null, { status: 204, headers })
    }
    if (route === 'GET /api/numbers') {
      limit(`numbers ${request.headers.get('x-real-ip') ?? 'local'}`, 30)
      // A wrong key looks like a page that is not there.
      if (!isOwner(url.searchParams.get('key'))) throw new Refusal(404, 'not found')
      const quiet = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' }
      if (url.searchParams.has('names')) return new Response((await names(sql)).join('\n'), { headers: { ...quiet, 'content-type': 'text/plain; charset=utf-8' } })
      const days = Math.min(366, Math.max(1, Math.floor(Number(url.searchParams.get('days'))) || 30))
      const [n, r] = await Promise.all([numbers(sql), report(sql, days)])
      return url.searchParams.has('json') ? json({ ...n, report: r }) : new Response(page(n, r), { headers: { ...quiet, 'content-type': 'text/html; charset=utf-8' } })
    }
    const from = request.headers.get('x-real-ip') ?? 'local'
    if (route === 'GET /api/league') {
      limit(`league ${from}`, 30)
      return json(await preview(sql, url.searchParams.get('code')))
    }
    if (route === 'POST /api/league') {
      limit(`league ${from}`, 30)
      return json(await act(sql, await read(request, 1000), from))
    }
    if (route === 'POST /api/account') {
      limit(`account-call ${from}`, 40)
      return json(await account(sql, await read(request), from))
    }
    if (route === 'POST /api/drive') {
      limit(`drive ${from}`, 30)
      return json(await drive(sql, await read(request)))
    }
    if (route === 'POST /api/run' || route === 'POST /api/forget') {
      limit(from)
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

/** Everyone's best, or only the bests set since a day, UTC. */
async function board(sql: Sql, name: string, player: string | null, since: string | null = null, run: string | null = null) {
  if (!stageOf(name)) throw new Refusal(404, 'no such board')
  const rows = await sql(
    `with ranked as (
       select player, name, car, ticks, score, to_char(created_at at time zone 'utc', 'YYYY-MM-DD') as day,
         (row_number() over (order by value, created_at))::int as place,
         (count(*) over ())::int as total
       from runs where board = $1 and created_at >= $4)
     select * from ranked where place <= $2 or player = $3 order by place`,
    [name, TOP, player && PLAYER.test(player) ? player : '', `${since ?? '2000-01-01'}T00:00:00Z`],
  )
  return { total: rows[0]?.total ?? 0, open: isOpen(name), rows: rows.map(({ total: _, ...r }) => r), before: since ? [] : await earlier(sql, name), ...(run !== null && { would: await would(sql, name, player, Number(run)) }) }
}

/** Where a run would land if it went up now, and whose is the next one to beat. value: what the board sorts by. Nothing is written. */
async function would(sql: Sql, name: string, player: string | null, value: number) {
  if (!Number.isSafeInteger(value) || Math.abs(value) > 2 ** 31 - 1) throw new Refusal(400, 'bad request')
  const me = player && PLAYER.test(player) ? player : ''
  const [[n], [above]] = await Promise.all([
    sql('select (count(*) filter (where value <= $2))::int as ahead, count(*)::int as others from runs where board = $1 and player <> $3', [name, value, me]),
    sql('select name, ticks, score from runs where board = $1 and player <> $3 and value <= $2 order by value desc, created_at desc limit 1', [name, value, me]),
  ])
  return { place: Number(n.ahead) + 1, total: Number(n.others) + 1, above: above ?? null }
}

/** Bests from when the cars drove differently: to read, not to beat. One per player, off the older boards of the same road. */
async function earlier(sql: Sql, name: string) {
  const [, road, version, plus] = name.match(/^(.+):(\d+)(\+?)$/)!
  const old = Array.from({ length: Number(version) - 1 }, (_, i) => `${road}:${i + 1}${plus}`)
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
  const verdict = await verify(stage, trace, isTuned(id))
  if (!verdict.ok) throw new Refusal(verdict.why === 'version' ? 409 : 422, verdict.why)
  const player = playerOf(key)
  const { car, ticks, score } = verdict
  const [copy] = await sql('select 1 from runs where board = $1 and md5(trace) = md5($2) and player <> $3', [id, trace, player])
  if (copy) throw new Refusal(409, 'copy')
  // Before the run goes up: a name belongs to one player.
  await renamed(sql, player, name)
  await sql(
    `insert into runs (board, player, name, car, ticks, score, value, trace) values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (board, player) do update
       set car = excluded.car, ticks = excluded.ticks, score = excluded.score, value = excluded.value, trace = excluded.trace, created_at = now()
       where excluded.value < runs.value`,
    [id, player, name, car, ticks, score, score === null ? ticks : -score, trace],
  )
  return board(sql, id, player)
}

/** Takes every run of this player off every board, and the player out of every league. */
async function forget(sql: Sql, { key }: Record<string, unknown>) {
  if (typeof key !== 'string' || !KEY.test(key)) throw new Refusal(400, 'bad request')
  const gone = await sql('delete from runs where player = $1 returning board', [playerOf(key)])
  await forgetLeagues(sql, playerOf(key))
  return { removed: gone.length }
}
