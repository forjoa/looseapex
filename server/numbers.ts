import { createHash, timingSafeEqual } from 'node:crypto'
import { places } from '../src/route.ts'
import { today } from '../src/sim/daily.ts'
import type { Sql } from './common.ts'
import { sorted, type Report } from './report.ts'
import { add, tables } from './visits.ts'

/** SHA-256 of the owner's key. The key itself is only in the owner's link. */
const OWNER = [
  '534fe25834c397b5f3b9a8a2715efbe1bed59f0e8d216459ddaceaaa760ce185',
  'ccb1a8f68e6ae7e03fb1eb53cac629a21c125a9bb2e9f3cfafc4ec643b3aeca2',
]
/** What a week is, here and in anything that is posted about it. */
export const WEEK = 7
/** Round numbers worth a thank you. */
const ROUND = [100, 500, 1000, 2000, 5000, 10_000]

export const isOwner = (key: string | null, owner: string | string[] = OWNER) => {
  if (!key) return false
  const hash = Buffer.from(createHash('sha256').update(key).digest('hex'))
  return (Array.isArray(owner) ? owner : [owner]).some((o) => timingSafeEqual(hash, Buffer.from(o)))
}

const whole = (v: unknown, most: number) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, most) : 0)

/** Pages from before v4.24 say it this way. Some are still open somewhere, or in a cache. */
export async function beat(sql: Sql, b: Record<string, unknown>) {
  if (!(places as readonly unknown[]).includes(b.place)) return
  const at = b.place as string
  const sums: Record<string, number> = { [`start ${at}`]: whole(b.starts, 50), [`finish ${at}`]: whole(b.finishes, 50), [`again ${at}`]: whole(b.again, 50) }
  if ([0, 1, 2, 3].includes(b.left as number)) sums[`left ${at} ${b.left}`] = 1
  if (b.back === 1) sums[`back ${at}`] = 1
  if (['low', 'mid', 'full'].includes(b.fps as string)) sums[`fps ${b.fps}`] = 1
  for (const [what, n] of Object.entries(sums)) if (!n) delete sums[what]
  if (!Object.keys(sums).length) return
  await tables(sql)
  await add(sql, sums)
}

/** Pilots: different people whose run went up on a board in the time asked for. Only bests go up, so there are at least this many. */
const pilots = (sql: Sql, since: string) => sql('select board, player, name from runs where created_at >= $1 order by created_at desc', [since])

/** The road a board belongs to. */
const roadOf = (board: string) => (board.startsWith('day-') ? 'daily' : board.startsWith('rush-') ? 'rush' : board.startsWith('dare-') ? 'dare' : board.replace(/:.*/, '').replace(/-(rain|snow)$/, ''))
const spread = (rows: Record<string, unknown>[]) => {
  const roads = new Map<string, Set<unknown>>()
  for (const r of rows) {
    const road = roadOf(String(r.board))
    roads.set(road, (roads.get(road) ?? new Set()).add(r.player))
  }
  return Object.fromEntries([...roads].map(([road, who]) => [road, who.size]).sort((a, b) => (b[1] as number) - (a[1] as number)))
}

export async function numbers(sql: Sql) {
  await tables(sql)
  const day = `${today()}T00:00:00Z`
  const week = new Date(Date.now() - WEEK * 86_400_000).toISOString()
  const [rows, ever, sums] = await Promise.all([
    pilots(sql, week),
    sql('select count(distinct player)::int as n from runs', []),
    sql("select what, sum(n)::int as week, coalesce(sum(n) filter (where day = $1::date), 0)::int as today from counts where day > $1::date - $2::int group by what order by what", [today(), WEEK]),
  ])
  const now = await pilots(sql, day)
  const people = new Set(rows.map((r) => r.player)).size
  return {
    pilotsToday: new Set(now.map((r) => r.player)).size, pilotsThisWeek: people, pilotsEver: Number(ever[0].n),
    milestone: ROUND.filter((n) => n <= people).pop() ?? null, next: ROUND.find((n) => n > people) ?? null,
    boardsToday: spread(now), boardsThisWeek: spread(rows),
    counts: Object.fromEntries(sums.map((s) => [s.what, { today: s.today, week: s.week }])) as Record<string, { today: number; week: number }>,
  }
}

/** Names as they stand on the public boards, one per pilot of the week. For saying thank you. */
export async function names(sql: Sql) {
  const seen = new Map((await pilots(sql, new Date(Date.now() - WEEK * 86_400_000).toISOString())).map((r) => [r.player, String(r.name)]))
  return [...seen.values()]
}

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const table = (head: string[], rows: unknown[][]) => `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`

export function page(n: Awaited<ReturnType<typeof numbers>>, r: Report) {
  const spans = [7, 30, 90].map((d) => `<a href="" data-days="${d}">${d} days</a>`).join(' ')
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>looseapex numbers</title>
<style>body{font:16px/1.5 system-ui;margin:24px auto;max-width:1080px;padding:0 16px;color:#231f2b;background:#fff8ec}h1{font-style:italic;letter-spacing:-.04em}b.n{font-size:34px}div{overflow-x:auto}table{border-collapse:collapse;width:100%;margin:8px 0 26px;font-size:15px}td,th{text-align:left;padding:5px 12px 5px 0;border-bottom:1px solid #e4d9c6}th{font-size:13px;vertical-align:bottom}td:not(:first-child){font-variant-numeric:tabular-nums}</style>
<h1>looseapex numbers</h1>
<p><b class="n">${n.pilotsThisWeek}</b> pilots this week, ${n.pilotsToday} today, ${n.pilotsEver} ever.<br>A pilot is someone whose run went up on a board in the last ${WEEK} days. Players without a name on a board are not in here, so the real number is higher.</p>
<p>${n.milestone ? `<b>You can post ${n.milestone}.</b> ` : ''}${n.next ? `Next round number: ${n.next}.` : ''} <a id="names" href="">Names of the week</a></p>
<h2>On the boards</h2>${table(['road', 'pilots today', 'this week'], Object.entries(n.boardsThisWeek).map(([r, w]) => [r, n.boardsToday[r] ?? 0, w]))}
<p>${esc(r.from)} to ${esc(r.to)}, UTC days. ${spans}</p>
${r.tables.map((t) => `<h2>${esc(t.title)}</h2>${t.note ? `<p>${esc(t.note)}</p>` : ''}${t.rows.length ? `<div>${table(t.head, sorted(t))}</div>` : '<p>Nothing yet.</p>'}`).join('\n')}
<p>A visit is one tab until it closes or rests for half an hour. Browsers that ask not to be tracked, and players who switched counting off, are not in here. Visits are counted since v4.24, races since 27 December 2026.</p>
<script>document.querySelector('#names').href=location.href+'&names';for(const a of document.querySelectorAll('[data-days]')){const u=new URL(location.href);u.searchParams.set('days',a.dataset.days);a.href=u.href}</script></html>`
}
