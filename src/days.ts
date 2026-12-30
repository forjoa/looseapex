import { today } from './sim/daily.ts'

type Days = Record<string, number>
/** Days on which something was finished. The second list is from when the rush hour kept its own. */
const STAGE = 'looseapex:days'
const RUSH = 'looseapex:rush'
/** Challenges whose mark was reached. */
const DARE = 'looseapex:dares'

function load(key: string): Days {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
function save(key: string, days: Days) {
  try {
    localStorage.setItem(key, JSON.stringify(days))
  } catch {
    // Private mode: the streak lasts for this visit only.
  }
}

/** The first day on which the challenge lasts longer than a day: from here on its marks are no days. */
const THREE_DAYS = '2026-12-31'

/** Every day with a finished run in it, whatever it was: a streak is about turning up. */
export const loadDays = (): Days => ({ ...Object.fromEntries(Object.entries(load(DARE)).filter(([day]) => day < THREE_DAYS)), ...load(RUSH), ...load(STAGE) })
export const loadDares = (): Days => load(DARE)

export function saveToday(now = Date.now()) {
  const [days, day] = [load(STAGE), today(now)]
  if (days[day] === undefined) save(STAGE, { ...days, [day]: 1 })
}

/** By the first day of the challenge: its mark was reached. */
export function saveDare(day: string, result: number) {
  const days = load(DARE)
  if (days[day] === undefined) save(DARE, { ...days, [day]: result })
}

/** Days in a row, ending today or, if today is still open, yesterday. */
export function streak(days: Days, now = Date.now()) {
  let t = now
  if (days[today(t)] === undefined) t -= 86_400_000
  let n = 0
  for (; days[today(t)] !== undefined; t -= 86_400_000) n++
  return n
}

/** The longest there has ever been: what a streak has earned is not lost with it. */
export function longestStreak(days: Days) {
  let [best, n, last] = [0, 0, NaN]
  for (const day of Object.keys(days).sort()) {
    const t = Date.parse(day)
    n = t - last === 86_400_000 ? n + 1 : 1
    last = t
    best = Math.max(best, n)
  }
  return best
}
