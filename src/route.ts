import { thePass, type StageConfig } from './config/stage.ts'
import { dailyStage, isDay, today } from './sim/daily.ts'

/** What the address asks for. The page reloads to change stage: loading takes a second. */
export interface Route {
  stage: StageConfig
  /** Set on daily stages. */
  day: string | null
  /** Encoded run to race against, if the link carried one. */
  challenge: string | null
}

const LAST = 'looseapex:last'

export function readRoute(url = new URL(location.href)): Route {
  const challenge = url.hash.startsWith('#r=') ? url.hash.slice(3) : null
  let day = url.searchParams.get('day')
  if (day === 'today') day = today()
  // Nobody gets to practise tomorrow.
  if (day !== null && (!isDay(day) || day > today())) day = today()
  if (day === null && !url.searchParams.has('stage') && !challenge) {
    // A bare link opens what this player drove last; a first visit opens the pass.
    if (read(LAST) === 'daily') day = today()
  }
  remember(day ? 'daily' : 'pass')
  return { stage: day ? dailyStage(day) : thePass, day, challenge }
}

export function stageUrl(day: string | null, challenge = '') {
  const url = new URL(location.href)
  url.search = day ? `?day=${day}` : '?stage=pass'
  url.hash = challenge && `r=${challenge}`
  return url.href
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const remember = (v: string) => {
  try {
    localStorage.setItem(LAST, v)
  } catch {
    // Private mode: a bare link simply opens the pass.
  }
}

export const prettyDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
