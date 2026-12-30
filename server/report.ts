import { cars } from '../src/config/cars.ts'
import { SINCE } from '../src/config/events.ts'
import { places } from '../src/route.ts'
import { today } from '../src/sim/daily.ts'
import type { Sql } from './common.ts'
import { sides, type Side } from './visits.ts'

type Cell = string | number
export interface Table { title: string; note?: string; head: string[]; rows: Cell[][] }
export interface Report { from: string; to: string; tables: Table[] }

/** Fewer visits than this are not shown by country: one person could be found in them. */
const FEW = 5
const share = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-')
const endless = ['highway', 'rush']
const NUMBERS = ['visits', 'fresh', 'started', 'raced', 'twice', 'finished', 'named', 'shop', 'shared', 'joined', 'races'] as const
type Sums = Record<(typeof NUMBERS)[number], number>
const none = (): Sums => Object.fromEntries(NUMBERS.map((n) => [n, 0])) as Sums
const plus = (a: Sums, b: Sums) => { for (const n of NUMBERS) a[n] += b[n] }

/** The hour it is somewhere, at a full hour UTC of a day. Summer time and all. */
const hourIn = (zone: string, day: string, hour: number) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: zone }).format(Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`)))

/** Everything there is to know, for the last so many days. It only reads. */
export async function report(sql: Sql, days = 30, now = Date.now()): Promise<Report> {
  const [to, from] = [today(now), today(now - (days - 1) * 86_400_000)]
  const all = await sides(sql, from)
  const counts = (await sql("select to_char(day, 'YYYY-MM-DD') as day, what, n from counts where day >= $1::date order by day", [from])) as unknown as { day: string; what: string; n: number }[]
  const by = (dim: string, of: (s: Side) => string = (s) => s.key) => {
    const m = new Map<string, Sums>()
    for (const s of all) if (s.dim === dim) plus(m.get(of(s)) ?? m.set(of(s), none()).get(of(s))!, s)
    return m
  }
  const total = by('all').get('') ?? none()
  const sum = (what: string) => counts.reduce((n, c) => n + (c.what === what ? c.n : 0), 0)
  const starting = (words: string) => {
    const m = new Map<string, number>()
    for (const c of counts) if (c.what.startsWith(`${words} `)) m.set(c.what.slice(words.length + 1), (m.get(c.what.slice(words.length + 1)) ?? 0) + c.n)
    return m
  }
  const ranked = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])

  // Days. A road without an end is always "finished" by a crash: it has no part in the share.
  const daily = by('all', (s) => s.day)
  const dates = Array.from({ length: days }, (_, i) => today(now - i * 86_400_000)).filter((d) => daily.has(d) || counts.some((c) => c.day === d))
  const onDay = (d: string, first: string, but: string[] = []) => counts.reduce((n, c) => { const [w, p] = c.what.split(' '); return n + (c.day === d && w === first && !but.includes(p) && !p.startsWith('cruise') ? c.n : 0) }, 0)
  const returned = (d: string) => all.filter((s) => s.dim === 'since' && s.key === '1' && s.day === today(Date.parse(d) + 86_400_000)).reduce((n, s) => n + s.fresh, 0)
  const newOn = (d: string) => all.filter((s) => s.dim === 'since' && s.key === 'new' && s.day === d).reduce((n, s) => n + s.fresh, 0)

  const funnel = (name: string, s: Sums): Cell[] => [name, s.visits, s.started, s.raced, s.twice, s.finished, s.named, share(s.raced, s.visits), share(s.twice, s.raced), share(s.named, s.raced)]
  const steps = ['visits', 'pressed play', 'raced', 'raced twice', 'finished', 'gave a name', 'visit to race', 'race to second', 'race to name']
  const split = (title: string, dim: string, what: string, note?: string, few = 0): Table => {
    const rows = [...by(dim)].sort((a, b) => b[1].visits - a[1].visits)
    const rest = none()
    for (const [, s] of rows) if (s.visits < few) plus(rest, s)
    return { title, ...(note && { note }), head: [what, ...steps], rows: [...rows.filter(([, s]) => s.visits >= few).map(([k, s]) => funnel(k, s)), ...(rest.visits ? [funnel('others', rest)] : [])] }
  }

  const roads = places.map((p) => [p, sum(`start ${p}`)] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
  const started = roads.reduce((n, [, s]) => n + s, 0)
  const drive = new Map<string, number>()
  for (const [k, n] of starting('drive')) drive.set(k.split(' ')[1], (drive.get(k.split(' ')[1]) ?? 0) + n)
  const driven = [...drive.values()].reduce((a, b) => a + b, 0)
  const own = (m: Map<string, number>) => { const n = [...m.values()].reduce((a, b) => a + b, 0); return ranked(m).map(([k, v]) => [k, v, share(v, n)]) }

  const hours = new Map<string, { race: number; visit: number }>()
  for (const [zone, tz] of [['utc', 'UTC'], ['mex', 'America/Mexico_City'], ['mad', 'Europe/Madrid']]) {
    const at = (day: string, h: string) => { const k = `${zone} ${hourIn(tz, day, Number(h))}`; return hours.get(k) ?? hours.set(k, { race: 0, visit: 0 }).get(k)! }
    for (const c of counts) if (c.what.startsWith('hour ')) at(c.day, c.what.slice(5)).race += c.n
    for (const s of all) if (s.dim === 'hour') at(s.day, s.key).visit += s.visits
  }
  const hour = (zone: string, h: number) => hours.get(`${zone} ${h}`) ?? { race: 0, visit: 0 }

  const fps = ['low', 'mid', 'full'].map((k) => sum(`fps ${k}`))
  return { from, to, tables: [
    { title: 'Days', note: 'New ones back the day after: only known once that day is over.', head: ['day', 'visits', 'browsers', 'new', 'back the day after', 'races begun', 'finished, roads with an end', 'second race'], rows: dates.map((d) => {
      const s = daily.get(d) ?? none()
      const ended = [onDay(d, 'finish', endless), onDay(d, 'start', endless)]
      return [d, s.visits, s.fresh, newOn(d), today(Date.parse(d) + 86_400_000) < to ? share(returned(d), newOn(d)) : '-', onDay(d, 'start'), share(ended[0], ended[1]), share(s.twice, s.raced)]
    }) },
    { title: 'From visit to name', head: ['', ...steps], rows: [funnel('everybody', total)] },
    split('Where they came from', 'source', 'from'),
    split('Our own links', 'tag', '?from=', 'One tag per reel or bio link.'),
    split('What they opened', 'via', 'link'),
    split('Phone or computer', 'device', 'device'),
    split('Coming back', 'since', 'days since the first visit'),
    split('Country', 'country', 'country', `Under ${FEW} visits they are added up.`, FEW),
    { title: 'Races in a visit', head: ['races', 'visits', 'share'], rows: ['0', '1', '2', '3-4', '5-9', '10+'].map((k) => [k, by('races').get(k)?.visits ?? 0, share(by('races').get(k)?.visits ?? 0, total.visits)]) },
    { title: 'Roads', note: 'Lost: begun, and never heard of again. On the highway a run ends with a crash.', head: ['road', 'begun', 'share', 'ended', 'ended / begun', 'crashed', 'begun again', 'left in quarter 1 / 2 / 3 / 4', 'lost', 'back at a gate'], rows: roads.map(([p, n]) => {
      const [end, again] = [sum(`finish ${p}`), sum(`again ${p}`)]
      const left = [0, 1, 2, 3].map((q) => sum(`left ${p} ${q}`))
      return [p, n, share(n, started), end, p.startsWith('cruise') || endless.includes(p) ? '-' : share(end, n), sum(`crash ${p}`), again, left.join(' / '), Math.max(0, n - end - again - left.reduce((a, b) => a + b, 0)), sum(`respawn ${p}`)]
    }) },
    { title: 'Cars', head: ['car', 'races begun', 'share', 'chosen in the menu'], rows: Object.keys(cars).map((c) => [c, drive.get(c) ?? 0, share(drive.get(c) ?? 0, driven), sum(`choose ${c}`)] as Cell[]).sort((a, b) => Number(b[1]) - Number(a[1])) },
    { title: 'Engine sounds', head: ['sound', 'races begun', 'share'], rows: own(starting('hear')) },
    { title: 'How long runs last', head: ['kind and seconds, up to', 'runs', 'share'], rows: own(starting('secs')) },
    { title: 'Results', note: 'Medals on the highway, seconds on a road, points in an arena.', head: ['road and band', 'runs', 'share'], rows: own(starting('band')).slice(0, 40) },
    { title: 'Everything else they did', head: ['what', 'times'], rows: ranked(starting('do')) },
    { title: 'Hours', head: ['hour', 'races, Mexico City', 'visits, Mexico City', 'races, Madrid', 'visits, Madrid', 'races, UTC', 'visits, UTC'], rows: Array.from({ length: 24 }, (_, h) => [`${String(h).padStart(2, '0')}:00`, ...['mex', 'mad', 'utc'].flatMap((z) => [hour(z, h).race, hour(z, h).visit])]) },
    { title: 'How it runs', head: ['frames per second', 'messages', 'share'], rows: ['under 30', '30 to 57', '60 and more'].map((k, i) => [k, fps[i], share(fps[i], fps[0] + fps[1] + fps[2])]) },
  ] }
}
/** The order a reader expects, where sizes would mix it up. */
const order: Record<string, readonly string[]> = { 'Coming back': SINCE }
export const sorted = (t: Table): Cell[][] => (order[t.title] ? [...t.rows].sort((a, b) => order[t.title].indexOf(String(a[0])) - order[t.title].indexOf(String(b[0]))) : t.rows)
