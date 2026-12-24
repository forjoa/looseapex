import { today } from './sim/daily.ts'

const KEY = 'looseapex:days'

/** Best time per daily stage, in ticks. Small enough to keep forever, unlike ghosts. */
export function loadDays(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

export function saveDay(day: string, ticks: number) {
  const days = loadDays()
  if (days[day] !== undefined && days[day] <= ticks) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...days, [day]: ticks }))
  } catch {
    // Private mode: the streak lasts for this visit only.
  }
}

/** Days in a row with a finished daily, ending today or, if today is still open, yesterday. */
export function streak(days: Record<string, number>, now = Date.now()) {
  let t = now
  if (days[today(t)] === undefined) t -= 86_400_000
  let n = 0
  for (; days[today(t)] !== undefined; t -= 86_400_000) n++
  return n
}
