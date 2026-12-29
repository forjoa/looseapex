import { today } from './sim/daily.ts'

type Days = Record<string, number>
/** Best result per day: ticks on the daily stage, points in the rush hour. Small enough to keep forever, unlike ghosts. */
const STAGE = 'looseapex:days'
const RUSH = 'looseapex:rush'
/** Only days on which the mark of the challenge was reached. */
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

/** Every day with a run in it. Any of the three will do: a streak is about turning up. */
export const loadDays = (): Days => ({ ...load(DARE), ...load(RUSH), ...load(STAGE) })
export const loadDares = (): Days => load(DARE)

export function saveDay(day: string, ticks: number) {
  const days = load(STAGE)
  if (!(days[day] <= ticks)) save(STAGE, { ...days, [day]: ticks })
}
export function saveRush(day: string, score: number) {
  const days = load(RUSH)
  if (!(days[day] >= score)) save(RUSH, { ...days, [day]: score })
}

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
