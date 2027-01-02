import { rimCoatId, week, weekly } from './config/economy.ts'
import { today } from './sim/daily.ts'
import type { Wallet } from './wallet.ts'

const KEY = 'looseapex:daily'
/** Days collected, ever, and the last of them. A day missed moves nothing back: the next one is the next one. */
export interface Collected { n: number; last: string }

export function readCollected(text: string | null | undefined): Collected {
  try {
    const v = JSON.parse(text ?? 'null') as Collected | null
    if (v && Number.isSafeInteger(v.n) && v.n >= 0 && typeof v.last === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.last)) return { n: v.n, last: v.last }
  } catch {
    // Nothing anybody can read: from the beginning.
  }
  return { n: 0, last: '' }
}
function load() {
  try {
    return readCollected(localStorage.getItem(KEY))
  } catch {
    return readCollected(null)
  }
}

export interface Reward {
  /** 1 to 7. */
  day: number
  points: number
  /** A colour for the rims that no shop has, on the seventh day of the first weeks. */
  coat?: string
}
const reward = (n: number): Reward => {
  const coat = (n + 1) % week.length === 0 ? weekly[(n + 1) / week.length - 1] : undefined
  return { day: (n % week.length) + 1, points: week[n % week.length], ...(coat && { coat }) }
}

/** What the first run of today pays, or null once it has. A clock turned back does not open a day again. */
export function waiting(now = Date.now()): Reward | null {
  const { n, last } = load()
  return last >= today(now) ? null : reward(n)
}
/** The one after that. */
export const following = () => reward(load().n)
/** The seven days on show, and how many of them are collected. */
export function thisWeek(now = Date.now()) {
  const { n } = load()
  const open = waiting(now) !== null
  // A full week stays in sight until the next one begins.
  const start = n && n % week.length === 0 && !open ? n - week.length : n - (n % week.length)
  return { days: week.map((_, i) => reward(start + i)), got: n - start, open }
}

/** After a run that paid something. Returns what it was, or null if today is collected already. */
export function collect(wallet: Wallet, now = Date.now()): Reward | null {
  const r = waiting(now)
  if (!r) return null
  const { n } = load()
  try {
    localStorage.setItem(KEY, JSON.stringify({ n: n + 1, last: today(now) }))
  } catch {
    // Nowhere to remember it: every run would be the first one.
    return null
  }
  wallet.earn({ daily: r.points }, `day ${r.day} of 7`)
  if (r.coat) wallet.grant(rimCoatId(r.coat))
  return r
}
