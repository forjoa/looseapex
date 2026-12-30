import { DEVICES, ARRIVALS, isEvent, SINCE, SOURCES, TAG, TEST } from '../src/config/events.ts'
import { today } from '../src/sim/daily.ts'
import type { Sql } from './common.ts'

/** Days a visit keeps a row of its own. After that only the sums of its day are left. */
export const KEEP = 30

/**
 * Once per database, by itself. `visits` has one short-lived row per visit, under a number the tab
 * made up; `visit_days` has what became of them, added up. `counts` holds the sums of the driving.
 */
const TABLES = `do $$ begin
  create table if not exists counts (day date not null, what text not null, n integer not null, primary key (day, what));
  create table if not exists visits (
    id uuid primary key, day date not null, hour smallint not null,
    source text not null, tag text not null, device text not null, country text not null, via text not null, since text not null, fresh boolean not null,
    starts integer not null, races integer not null, finished integer not null,
    named boolean not null, shop boolean not null, shared boolean not null, joined boolean not null);
  create index if not exists visits_day on visits (day);
  create table if not exists visit_days (
    day date not null, dim text not null, key text not null,
    visits integer not null, fresh integer not null, started integer not null, raced integer not null, twice integer not null, finished integer not null,
    named integer not null, shop integer not null, shared integer not null, joined integer not null, races integer not null,
    primary key (day, dim, key));
end $$`
let ready: Promise<unknown> | null = null
export function tables(sql: Sql) {
  // Two servers waking up at once may trip over each other here: the second time everything is there.
  ready ??= sql(TABLES, []).catch(() => sql(TABLES, [])).catch((e) => {
    ready = null
    throw e
  })
  return ready
}

/** What a day's visits come to, seen from every side. The same words add up live rows and fold old ones. */
const SUMS = `count(*)::int as visits, count(*) filter (where fresh)::int as fresh, count(*) filter (where starts > 0)::int as started,
  count(*) filter (where races > 0)::int as raced, count(*) filter (where races > 1)::int as twice, count(*) filter (where finished > 0)::int as finished,
  count(*) filter (where named)::int as named, count(*) filter (where shop)::int as shop, count(*) filter (where shared)::int as shared, count(*) filter (where joined)::int as joined, sum(races)::int as races`
const SIDES = `cross join lateral (values ('all', ''), ('source', source), ('tag', tag), ('device', device), ('country', country), ('via', via), ('since', since), ('hour', hour::text),
  ('races', case when races > 9 then '10+' when races > 4 then '5-9' when races > 2 then '3-4' else races::text end)) as side (dim, key) where (key <> '' or dim = 'all')`
const COLUMNS = 'visits, fresh, started, raced, twice, finished, named, shop, shared, joined, races'

/** Visits older than KEEP become sums, and their rows go. One statement: none is lost and none counts twice. */
export const fold = (sql: Sql, day = today()) =>
  sql(`with old as (delete from visits where day < $1::date - ${KEEP} returning *)
    insert into visit_days (day, dim, key, ${COLUMNS}) select day, dim, key, ${SUMS} from (select * from old where tag <> '${TEST}') as v ${SIDES} group by day, dim, key
    on conflict (day, dim, key) do update set ${COLUMNS.split(', ').map((c) => `${c} = visit_days.${c} + excluded.${c}`).join(', ')}`, [day])
let folded = ''

const whole = (v: unknown, most: number) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, most) : 0)
const oneOf = (v: unknown, list: readonly string[], otherwise: string) => (list.includes(v as string) ? (v as string) : otherwise)
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** More kinds of sums than one visit can honestly bring. */
const MOST = 80

/**
 * One message. Whatever is not on the lists of src/config/events.ts is not counted. The country is
 * the two letters the network puts on a request; the address it came from is never looked at here.
 */
export async function visit(sql: Sql, b: Record<string, unknown>, country: string | null, now = Date.now()) {
  if (typeof b.id !== 'string' || !UUID.test(b.id)) return
  const sums: Record<string, number> = {}
  for (const [key, n] of Object.entries(b.sums && typeof b.sums === 'object' ? b.sums : {}).slice(0, MOST)) if (isEvent(key) && whole(n, 50)) sums[key] = whole(n, 50)
  const sum = (is: (key: string) => boolean) => Object.entries(sums).reduce((all, [key, n]) => all + (is(key) ? n : 0), 0)
  const starts = sum((k) => k.startsWith('start '))
  const did = (...what: string[]) => what.some((w) => sums[`do ${w}`] > 0)
  const tag = typeof b.tag === 'string' && TAG.test(b.tag) ? b.tag : ''
  const [day, hour] = [today(now), new Date(now).getUTCHours()]
  await tables(sql)
  if (folded !== day) {
    folded = day
    await fold(sql, day)
  }
  await sql(
    `insert into visits as v (id, day, hour, source, tag, device, country, via, since, fresh, starts, races, finished, named, shop, shared, joined)
     values ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     on conflict (id) do update set starts = least(v.starts + excluded.starts, 100000), races = least(v.races + excluded.races, 100000), finished = least(v.finished + excluded.finished, 100000),
       named = v.named or excluded.named, shop = v.shop or excluded.shop, shared = v.shared or excluded.shared, joined = v.joined or excluded.joined`,
    [b.id, day, hour, oneOf(b.source, SOURCES, 'other'), tag, oneOf(b.device, DEVICES, 'desktop'), /^[A-Z]{2}$/.test(country ?? '') ? country : '', oneOf(b.via, ARRIVALS, 'menu'), oneOf(b.since, SINCE, 'new'), b.fresh === true,
      starts, whole(b.races, 50), sum((k) => k.startsWith('finish ')), did('name'), did('shop-open'), did('share-run', 'share-board', 'share-league'), did('league-create', 'league-join')])
  if (starts) sums[`hour ${hour}`] = starts
  if (tag !== TEST && Object.keys(sums).length) await add(sql, sums, day)
}
export const add = (sql: Sql, sums: Record<string, number>, day = today()) =>
  sql('insert into counts (day, what, n) select $1::date, key, value::int from jsonb_each_text($2::jsonb) on conflict (day, what) do update set n = counts.n + excluded.n', [day, JSON.stringify(sums)])

export interface Side { day: string; dim: string; key: string; visits: number; fresh: number; started: number; raced: number; twice: number; finished: number; named: number; shop: number; shared: number; joined: number; races: number }
/** Every day since `from`, from every side, folded or not. */
export async function sides(sql: Sql, from: string) {
  await tables(sql)
  return (await sql(
    `select to_char(day, 'YYYY-MM-DD') as day, dim, key, ${COLUMNS.split(', ').map((c) => `sum(${c})::int as ${c}`).join(', ')} from (
       select day, dim, key, ${SUMS} from (select * from visits where tag <> '${TEST}') as v ${SIDES} and day >= $1::date group by day, dim, key
       union all select day, dim, key, ${COLUMNS} from visit_days where day >= $1::date) as both_
     group by day, dim, key order by day, dim, key`, [from])) as unknown as Side[]
}
