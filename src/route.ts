import { theBowl } from './config/arena.ts'
import type { CarConfig } from './config/car.ts'
import { carById, crossover } from './config/cars.ts'
import { thePass, type StageConfig } from './config/stage.ts'
import { dailyStage, isDay, today } from './sim/daily.ts'

export type Place = 'pass' | 'daily' | 'bowl'
export const places: readonly Place[] = ['pass', 'daily', 'bowl']

/** What the address asks for. The page reloads to change stage or car: loading takes a second. */
export interface Route {
  stage: StageConfig
  place: Place
  /** Set on daily stages. */
  day: string | null
  car: CarConfig
  /** Encoded run to race against, if the link carried one. */
  challenge: string | null
}

const LAST = 'looseapex:last'
const CAR = 'looseapex:car'

export function readRoute(url = new URL(location.href)): Route {
  const challenge = url.hash.startsWith('#r=') ? url.hash.slice(3) : null
  const car = carById(url.searchParams.get('car')) ?? carById(read(CAR)) ?? crossover
  let day = url.searchParams.get('day')
  if (day === 'today') day = today()
  // Nobody gets to practise tomorrow.
  if (day !== null && (!isDay(day) || day > today())) day = today()
  let place: Place = day ? 'daily' : url.searchParams.get('stage') === 'bowl' ? 'bowl' : 'pass'
  if (day === null && !url.searchParams.has('stage') && !challenge) {
    // A bare link opens what this player drove last; a first visit opens the pass.
    const last = read(LAST)
    if (last === 'daily') day = today()
    if (last === 'daily' || last === 'bowl') place = last
  }
  write(LAST, place)
  return { stage: day ? dailyStage(day) : place === 'bowl' ? theBowl : thePass, place, day, car, challenge }
}

export function stageUrl(place: Place, day: string | null, challenge = '') {
  const url = new URL(location.href)
  url.search = place === 'daily' ? `?day=${day ?? today()}` : `?stage=${place}`
  url.hash = challenge && `r=${challenge}`
  return url.href
}

/** Remembered for next time. The address must stop insisting on another one. */
export function chooseCar(id: string) {
  write(CAR, id)
  const url = new URL(location.href)
  url.searchParams.delete('car')
  // Without storage the address is the only memory there is.
  if (read(CAR) !== id) url.searchParams.set('car', id)
  history.replaceState(null, '', url)
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    // Private mode: a bare link simply opens the pass, in the crossover.
  }
}

export const prettyDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
