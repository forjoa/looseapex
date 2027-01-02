import { cars } from './cars.ts'
import { medalFor } from './highway.ts'
import type { ModeId } from './modes.ts'
import { places } from '../route.ts'
import { sounds } from '../sounds.ts'

/**
 * Everything the game counts, and nothing else. The browser and the server read the same lists:
 * whatever is not on them is thrown away. See docs/analytics.md.
 */

/** Where a visit came from. The address itself is never sent, only which of these it is. */
export const SOURCES = ['instagram', 'tiktok', 'youtube', 'facebook', 'whatsapp', 'google', 'github', 'direct', 'other'] as const
export type Source = (typeof SOURCES)[number]
/** Days since the first visit of this browser. */
export const SINCE = ['new', '1', '2-6', '7-29', '30+'] as const
export const DEVICES = ['mobile', 'desktop'] as const
/** What kind of link was opened. */
export const ARRIVALS = ['menu', 'road', 'challenge', 'board', 'league'] as const
/** Things people do that are not driving. */
export const ACTIONS = [
  'board-open', 'card-seen', 'card-post', 'name', 'account', 'sign-in',
  'league-create', 'league-join', 'shop-open', 'buy-paint', 'buy-point', 'buy-engine', 'buy-rims', 'buy-tyres', 'goal-set', 'daily',
  'share-run', 'share-board', 'share-league', 'clip', 'dare-met', 'race-rival',
] as const
export type Action = (typeof ACTIONS)[number]

/** Name in a link of ours: ?from=giro. It tells one reel from another, never one person from another. */
export const TAG = /^[a-z0-9-]{1,16}$/
/** Visits with this tag are the maker's own checks: they are stored, and no report counts them. */
export const TEST = 'test'

/** Seconds a run lasted, by the first of these it did not reach. */
const LENGTHS = [15, 30, 60, 120, 300]
export const lengthOf = (ticks: number) => String(LENGTHS.find((s) => ticks < s * 60) ?? `${LENGTHS.at(-1)}+`)
const LENGTH = new Set([...LENGTHS.map(String), `${LENGTHS.at(-1)}+`])
/** Results in steps coarse enough that nobody can be found by theirs: a medal on the highway, 5,000 points in an arena, 15 seconds on a road. */
export const bandOf = (mode: ModeId, ticks: number, score?: number) =>
  mode === 'highway' ? medalFor(score ?? 0) ?? 'none' : String(mode === 'drift' ? Math.min(20, Math.floor((score ?? 0) / 5000)) * 5000 : Math.min(40, Math.floor(ticks / 900)) * 15)
const BAND = /^(none|bronze|silver|gold|legend|\d{1,6})$/

const place = (s: string) => (places as readonly string[]).includes(s)
const car = (s: string) => Object.hasOwn(cars, s)
const sound = (s: string) => sounds.some((x) => x.id === s)
const mode = (s: string) => ['attack', 'drift', 'highway', 'cruise'].includes(s)
const one = (list: readonly string[]) => (s: string) => list.includes(s)
/** First word of a sum, and what may follow it. */
const words: Record<string, readonly ((s: string) => boolean)[]> = {
  start: [place], finish: [place], crash: [place], again: [place], back: [place], respawn: [place],
  left: [place, one(['0', '1', '2', '3'])],
  drive: [place, car], hear: [sound],
  secs: [mode, (s) => LENGTH.has(s)], band: [place, (s) => BAND.test(s)],
  pick: [place], choose: [car], sound: [sound],
  do: [one(ACTIONS)], fps: [one(['low', 'mid', 'full'])],
}
export const isEvent = (key: string) => {
  const [first, ...rest] = key.split(' ')
  const slots = Object.hasOwn(words, first) ? words[first] : null
  return !!slots && slots.length === rest.length && slots.every((ok, i) => ok(rest[i]))
}

/** What one message from the browser looks like: what is new since the last one. */
export interface Beat {
  v: 2
  /** Made up when the visit began and forgotten with the tab. */
  id: string
  source: Source
  tag: string
  device: (typeof DEVICES)[number]
  via: (typeof ARRIVALS)[number]
  since: (typeof SINCE)[number]
  /** The first visit of this browser today. */
  fresh: boolean
  /** Runs of ten seconds or more, or finished. */
  races: number
  sums: Record<string, number>
}
