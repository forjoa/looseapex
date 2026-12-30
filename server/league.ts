import { createHash, randomInt } from 'node:crypto'
import { RATES } from '../src/config/economy.ts'
import { cleanCode, league as L, weekOf } from '../src/config/league.ts'
import { isTuned } from '../src/sim/board-id.ts'
import { today } from '../src/sim/daily.ts'
import { sumOf } from '../src/sim/meter.ts'
import { cleanName, cleanText, handleOf } from '../src/sim/player-name.ts'
import { decodeTrace, isEvent } from '../src/sim/trace.ts'
import { KEY, limit, PLAYER, playerOf, Refusal, type Sql } from './common.ts'
import { appraise, lastOf, stageOf } from './verify.ts'

/** Once per database, in one go. Nobody has to remember to do it by hand. */
const TABLES = `do $$ begin
  create table if not exists pilots (player text primary key, name text not null, since timestamptz not null default now());
  alter table pilots add column if not exists public boolean not null default false;
  insert into pilots (player, name, public) select distinct on (player) player, name, true from runs order by player, created_at desc on conflict (player) do update set public = true where not pilots.public;
  create table if not exists leagues (code text primary key, name text not null, owner text not null, weekly boolean not null, created_at timestamptz not null default now());
  create table if not exists members (code text not null references leagues on delete cascade, player text not null, joined_at timestamptz not null default now(), primary key (code, player));
  create index if not exists members_player on members (player);
  create table if not exists points (player text not null, day date not null, points integer not null, runs integer not null, ticks integer not null, primary key (player, day));
  create table if not exists bests (player text not null, board text not null, car text not null, ticks integer not null, score integer, value integer not null, primary key (player, board));
  create table if not exists handles (handle text primary key, player text not null);
  create index if not exists handles_player on handles (player);
  create table if not exists accounts (player text primary key, salt text not null, proof text not null, sealed text not null, since timestamptz not null default now());
  create table if not exists saves (player text primary key, rev integer not null, data text not null, at timestamptz not null default now());
  create table if not exists tries (handle text not null, at timestamptz not null default now());
  create index if not exists tries_handle on tries (handle, at);
  create table if not exists paid (run text primary key, day date not null);
end $$`
/** Asked once per server: in production every request brings a query function of its own. */
let ready: Promise<unknown> | null = null
export function tables(sql: Sql) {
  // Two servers waking up at once may trip over each other here: the second time everything is there.
  ready ??= sql(TABLES, []).catch(() => sql(TABLES, [])).then(() => settle(sql)).catch((e) => {
    ready = null
    throw e
  })
  return ready
}

/** The name is this player's from here on, or it already is somebody else's. */
async function claim(sql: Sql, player: string, name: string) {
  const handle = handleOf(name)
  await sql('insert into handles (handle, player) values ($1, $2) on conflict do nothing', [handle, player])
  const [owner] = await sql('select player from handles where handle = $1', [handle])
  if (owner?.player !== player) return false
  await sql('delete from handles where player = $1 and handle <> $2', [player, handle])
  return true
}
/** Names from before they were unique: whoever came first keeps it, the next one gets a number. */
export async function settle(sql: Sql) {
  for (const p of await sql('select player, name from pilots p where not exists (select 1 from handles h where h.player = p.player) order by since, player', [])) {
    const [player, name] = [String(p.player), String(p.name)]
    let now = name
    for (let n = 2; !(await claim(sql, player, now)); n++) now = `${[...name].slice(0, 12).join('').trim()} ${n}`
    if (now === name) continue
    await sql('update pilots set name = $2 where player = $1', [player, now])
    await sql('update runs set name = $2 where player = $1', [player, now])
  }
}

const who = (key: unknown) => {
  if (typeof key !== 'string' || !KEY.test(key)) throw new Refusal(400, 'bad request')
  return playerOf(key)
}
const codeOf = (v: unknown) => {
  const code = cleanCode(v)
  if (!code) throw new Refusal(404, 'no league')
  return code
}
const newCode = () => Array.from({ length: L.length }, () => L.letters[randomInt(L.letters.length)]).join('')

/** A name is the same everywhere: on the boards and in every league. */
async function call(sql: Sql, player: string, name: unknown) {
  const clean = cleanName(name)
  if (!clean) throw new Refusal(400, 'name')
  if (!(await claim(sql, player, clean))) throw new Refusal(409, 'taken')
  await sql('insert into pilots (player, name) values ($1, $2) on conflict (player) do update set name = excluded.name where pilots.name <> excluded.name', [player, clean])
  await sql('update runs set name = $2 where player = $1 and name <> $2', [player, clean])
}
/** A name for the public boards, the same everywhere. From here on this player is on the global one too, unless they only changed their name. */
export async function renamed(sql: Sql, player: string, name: string, open = true) {
  await tables(sql)
  if (!(await claim(sql, player, name))) throw new Refusal(409, 'taken')
  await sql('insert into pilots (player, name, public) values ($1, $2, $3) on conflict (player) do update set name = excluded.name, public = pilots.public or excluded.public', [player, name, open])
  await sql('update runs set name = $2 where player = $1 and name <> $2', [player, name])
}

const TOP = 20
/** Everybody's points from all driving, this week or ever. Whoever gave a name to a league of friends only is not in it. */
export async function world(sql: Sql, player: string | null, week: boolean, now = Date.now()) {
  await tables(sql)
  const rows = await sql(
    `with ranked as (
       select p.player, p.name, sum(t.points)::int as points, sum(t.runs)::int as runs,
         (row_number() over (order by sum(t.points) desc, min(t.day), p.player))::int as place, (count(*) over ())::int as total
       from points t join pilots p on p.player = t.player where p.public and t.day >= $1::date
       group by p.player, p.name having sum(t.points) > 0)
     select * from ranked where place <= ${TOP} or player = $2 order by place`,
    [week ? weekOf(now) : '2000-01-01', player && PLAYER.test(player) ? player : ''])
  return { total: rows[0]?.total ?? 0, rows: rows.map(({ total: _, ...r }) => r) }
}

/** What somebody with a link sees before joining: no names, no points. */
export async function preview(sql: Sql, code: string | null) {
  await tables(sql)
  const [l] = await sql('select name, weekly, (select count(*)::int from members m where m.code = l.code) as members from leagues l where code = $1', [codeOf(code)])
  if (!l) throw new Refusal(404, 'no league')
  return l
}

/** Everything there is to do with leagues, for whoever holds the key. Answers with all of theirs. */
export async function act(sql: Sql, body: Record<string, unknown>, from: string) {
  await tables(sql)
  const player = who(body.key)
  const owned = async (code: string) => {
    const [l] = await sql('select 1 from leagues where code = $1 and owner = $2', [code, player])
    if (!l) throw new Refusal(403, 'not yours')
  }
  const room = async () => {
    const [{ n }] = await sql('select count(*)::int as n from members where player = $1', [player])
    if (Number(n) >= L.each) throw new Refusal(409, 'too many')
  }
  switch (body.do) {
    case 'mine':
      break
    case 'create': {
      limit(`create ${from}`, 10, 3_600_000)
      const title = cleanText(body.title, L.name)
      if (!title) throw new Refusal(400, 'title')
      await room()
      await call(sql, player, body.name)
      for (let tries = 0; ; tries++) {
        const code = newCode()
        const [made] = await sql('insert into leagues (code, name, owner, weekly) values ($1, $2, $3, $4) on conflict do nothing returning code', [code, title, player, body.weekly !== false])
        if (!made && tries < 5) continue
        if (!made) throw new Error('no free code')
        await sql('insert into members (code, player) values ($1, $2)', [code, player])
        break
      }
      break
    }
    case 'join': {
      limit(`join ${from}`, 10)
      const code = codeOf(body.code)
      const [l] = await sql('select (select count(*)::int from members m where m.code = l.code) as n, exists (select 1 from members m where m.code = l.code and m.player = $2) as mine from leagues l where code = $1', [code, player])
      if (!l) throw new Refusal(404, 'no league')
      if (!l.mine) {
        if (Number(l.n) >= L.members) throw new Refusal(409, 'full')
        await room()
      }
      await call(sql, player, body.name)
      await sql('insert into members (code, player) values ($1, $2) on conflict do nothing', [code, player])
      break
    }
    case 'leave':
      await leave(sql, player, codeOf(body.code))
      break
    case 'weekly': {
      const code = codeOf(body.code)
      await owned(code)
      await sql('update leagues set weekly = $2 where code = $1', [code, body.weekly === true])
      break
    }
    case 'remove': {
      const code = codeOf(body.code)
      await owned(code)
      if (body.player !== player) await sql('delete from members where code = $1 and player = $2', [code, String(body.player)])
      break
    }
    default:
      throw new Refusal(400, 'bad request')
  }
  return { leagues: await mine(sql, player) }
}

/** The one who has been there longest takes over; the last one out takes the league along. */
async function leave(sql: Sql, player: string, code: string) {
  await sql('delete from members where code = $1 and player = $2', [code, player])
  const [next] = await sql('select player from members where code = $1 order by joined_at, player limit 1', [code])
  if (!next) await sql('delete from leagues where code = $1', [code])
  else await sql('update leagues set owner = $2 where code = $1 and owner = $3', [code, next.player, player])
}

/** Every league of this player, with its tables. Only members get to see one. Points may begin again every week, bests on the roads stay. */
async function mine(sql: Sql, player: string, now = Date.now()) {
  const leagues = await sql(
    `select l.code, l.name, l.weekly, l.owner = $1 as own, to_char(l.created_at at time zone 'utc', 'YYYY-MM-DD') as since
     from leagues l join members m on m.code = l.code where m.player = $1 order by m.joined_at, l.code`, [player])
  const week = weekOf(now)
  return Promise.all(leagues.map(async (l) => {
    const since = l.weekly ? week : String(l.since)
    const [members, bests] = await Promise.all([
      sql(
        `select m.player, p.name, coalesce(sum(t.points), 0)::int as points, coalesce(sum(t.runs), 0)::int as runs
         from members m join pilots p on p.player = m.player left join points t on t.player = m.player and t.day >= $2::date
         where m.code = $1 group by m.player, p.name, m.joined_at order by points desc, m.joined_at, m.player`, [l.code, since]),
      sql(
        `select b.board, b.player, b.car, b.ticks, b.score from bests b join members m on m.player = b.player
         where m.code = $1 order by b.board, b.value`, [l.code]),
    ])
    const day = today(now)
    return {
      code: l.code, name: l.name, weekly: l.weekly, own: l.own, since,
      // Roads that are over and roads of older versions are history.
      members, bests: bests.filter((b) => stageOf(String(b.board)) && (lastOf(String(b.board)) ?? '9') > day),
    }
  }))
}

/** The inputs themselves, however they were cut into pieces: the same run in other wrapping is still the same run. */
function inputs(runs: readonly number[]) {
  const out: number[] = []
  for (let i = 0; i < runs.length; i += 2) {
    const n = out.length
    if (n && out[n - 2] === runs[i] && !isEvent(runs[i])) out[n - 1] += runs[i + 1]
    else out.push(runs[i], runs[i + 1])
  }
  return out.join()
}

/**
 * One finished run, for the global board and all leagues of its driver. The server drives it again and counts the
 * points itself: a total from the outside is never asked for and never believed.
 */
export async function drive(sql: Sql, body: Record<string, unknown>, now = Date.now()) {
  await tables(sql)
  const player = who(body.key)
  const { board, trace: text } = body
  if (typeof board !== 'string' || typeof text !== 'string') throw new Refusal(400, 'bad request')
  if (body.rates !== RATES) throw new Refusal(409, 'version')
  const [pilot] = await sql('select extract(epoch from now() - p.since)::int as here, (select coalesce(sum(ticks), 0)::int from points where player = $1) as driven from pilots p where player = $1 and (public or exists (select 1 from members where player = $1))', [player])
  if (!pilot) throw new Refusal(403, 'no league')
  const stage = stageOf(board)
  if (!stage) throw new Refusal(404, 'no such board')
  const last = lastOf(board)
  if (last && last <= today(now - L.late * 86_400_000)) throw new Refusal(409, 'closed')
  const trace = await decodeTrace(text)
  if (!trace) throw new Refusal(422, 'invalid')
  const run = createHash('sha256').update(`${board} ${trace.car} ${inputs(trace.runs)}`).digest('hex').slice(0, 40)
  const [copy] = await sql('select 1 from paid where run = $1', [run])
  if (copy) throw new Refusal(409, 'copy')
  // A best from before joining is a time to show, and no points.
  const old = body.old === true
  // Nobody has driven for longer than they have been here.
  if (!old && Number(pilot.driven) + trace.ticks > (Number(pilot.here) + L.grace) * 60) throw new Refusal(409, 'too much')
  const verdict = await appraise(stage, trace, isTuned(board))
  if (!verdict.ok) throw new Refusal(verdict.why === 'version' ? 409 : 422, verdict.why)
  const { car, ticks, score, earnings } = verdict
  const points = old ? 0 : sumOf(earnings)
  // Marked and paid in one statement: sent twice at once, it still counts once.
  const [first] = await sql(
    `with mark as (insert into paid (run, day) values ($1, $3::date) on conflict do nothing returning 1),
     pay as (
       insert into points (player, day, points, runs, ticks) select $2, $3::date, $4::int, 1, $5::int from mark where not $6::boolean
       on conflict (player, day) do update set points = points.points + excluded.points, runs = points.runs + 1, ticks = points.ticks + excluded.ticks
         where points.ticks + excluded.ticks <= $7::int returning 1)
     select (select count(*)::int from mark) as fresh, (select count(*)::int from pay) as counted`,
    [run, player, today(now), points, ticks, old, L.day * 60])
  if (!Number(first.fresh)) throw new Refusal(409, 'copy')
  await sql(
    `insert into bests (player, board, car, ticks, score, value) values ($1, $2, $3, $4, $5, $6)
     on conflict (player, board) do update set car = excluded.car, ticks = excluded.ticks, score = excluded.score, value = excluded.value where excluded.value < bests.value`,
    [player, board, car, ticks, score, score === null ? ticks : -score])
  if (!old && !Number(first.counted)) throw new Refusal(409, 'enough')
  return { points }
}

/** Takes the player out of every league, points, name, account and all. */
export async function forgetLeagues(sql: Sql, player: string) {
  await tables(sql)
  for (const { code } of await sql('select code from members where player = $1', [player])) await leave(sql, player, String(code))
  for (const t of ['points', 'bests', 'pilots', 'handles', 'accounts', 'saves']) await sql(`delete from ${t} where player = $1`, [player])
}
