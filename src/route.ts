import type { CarConfig } from './config/car.ts'
import { carById, crossover } from './config/cars.ts'
import { cruises, isCruise, type CruiseName } from './config/cruises.ts'
import { cleanCode } from './config/league.ts'
import { current, startOf, type Everyday } from './config/periods.ts'
import type { StageConfig } from './config/stage.ts'
import { changeable, circuits, isStage, nightly, stageIn, type StageName } from './config/stages.ts'
import { isWeather, type Weather } from './config/weather.ts'
import { mineAt } from './garage.ts'
import { dailyStage, isDay, today } from './sim/daily.ts'
import { dareStage } from './sim/dare.ts'
import { rushStage } from './sim/rush.ts'

export type Place = StageName | CruiseName | Everyday
/** What changes on its own, by the name each has in links. */
const inLinks: Record<Everyday, string> = { daily: 'day', rush: 'rush', dare: 'dare' }
export const isEveryday = (place: string | null): place is Everyday => place !== null && Object.hasOwn(inLinks, place)
export const places: readonly Place[] = ['highway', 'rush', 'pass', 'dare', 'daily', 'serpent', 'coast', 'forest', 'mesa', 'bowl', 'touge', 'docks', 'xalapa', ...circuits, 'cruise-coast', 'cruise-mountain', 'cruise-forest']

/** What the address asks for. The page reloads to change stage or car: loading takes a second. */
export interface Route {
  stage: StageConfig
  place: Place
  /** The first day of the period, on whatever changes on its own. */
  day: string | null
  /** null where the player has no say in it. */
  weather: Weather | null
  car: CarConfig
  /** The car this player has chosen, whatever this place is driven in. */
  own: string
  /** Encoded run to race against, if the link carried one. */
  challenge: string | null
  /** A bare link: show the menu first. */
  home: boolean
  /** A link to a board: open it at once. */
  board: 'all' | 'tuned' | null
  /** The code of a league, if the link is an invitation. */
  league: string | null
}

const LAST = 'looseapex:last'
const CAR = 'looseapex:car'
const WEATHER = 'looseapex:weather'
const LIGHT = 'looseapex:light'

export function readRoute(url = new URL(location.href)): Route {
  const challenge = url.hash.startsWith('#r=') ? url.hash.slice(3) : null
  const car = carById(url.searchParams.get('car')) ?? carById(read(CAR)) ?? crossover
  const kind = (Object.keys(inLinks) as Everyday[]).find((k) => url.searchParams.has(inLinks[k]))
  let day = kind ? url.searchParams.get(inLinks[kind]) : null
  // Nobody gets to practise what comes next.
  if (day !== null && kind) day = isDay(day) && day <= today() ? startOf(kind, day) : current(kind)
  const asked = url.searchParams.get('stage')
  const sky = url.searchParams.get('weather')
  let weather: Weather = isWeather(sky) ? sky : 'dry'
  let place: Place = day && kind ? kind : isStage(asked) || isCruise(asked) ? asked : 'pass'
  const home = day === null && !url.searchParams.has('stage') && !challenge
  if (home) {
    // The menu stands in front of what this player drove last; a first visit gets the highway.
    place = 'highway'
    const last = read(LAST)
    if (isEveryday(last)) day = current(last)
    if (isEveryday(last) || isStage(last) || isCruise(last)) place = last
    const was = read(WEATHER)
    if (sky === null && isWeather(was)) weather = was
  }
  if (!changeable.includes(place)) weather = 'dry'
  // A link says which light it means; the menu remembers.
  if (!home && nightly.includes(place)) atNight(url.searchParams.get('light') === 'night')
  write(LAST, place)
  write(WEATHER, weather)
  const stage = stageAt(place, day ?? today(), weather)
  return { stage, place, day, weather: changeable.includes(place) ? weather : null, car: mineAt(car.id, stage), own: car.id, challenge, home, board: url.searchParams.has('board') ? (url.searchParams.get('board') === 'tuned' ? 'tuned' : 'all') : null, league: cleanCode(url.searchParams.get('league')) }
}

/** Day or night, on the roads that have both. It is light and nothing else: the board is the same. */
export const isNight = () => read(LIGHT) === 'night'
export const atNight = (dark: boolean) => write(LIGHT, dark ? 'night' : 'day')

/** What a place is on a given day: for what changes on its own, any day of its period. */
export const stageAt = (place: Place, day: string, weather: Weather): StageConfig =>
  nightly.includes(place) ? { ...stageIn(place as StageName, 'dry'), night: isNight() } : isCruise(place) ? cruises[place] : place === 'daily' ? dailyStage(startOf('daily', day)) : place === 'rush' ? rushStage(startOf('rush', day)) : place === 'dare' ? dareStage(day) : stageIn(place, changeable.includes(place) ? weather : 'dry')

export function stageUrl(place: Place, day: string | null, challenge = '', weather: Weather | null = null, board: '' | 'all' | 'tuned' = '') {
  const url = new URL(location.href)
  url.search = isEveryday(place) ? `?${inLinks[place]}=${day ?? current(place)}` : `?stage=${place}${weather && weather !== 'dry' ? `&weather=${weather}` : ''}${nightly.includes(place) && isNight() ? '&light=night' : ''}`
  if (board) url.search += board === 'tuned' ? '&board=tuned' : '&board'
  url.hash = challenge && `r=${challenge}`
  return url.href
}

/** The menu. */
export function homeUrl() {
  const url = new URL(location.href)
  url.search = url.hash = ''
  return url.href
}

/** An invitation to a league: the menu, with the code. */
export const leagueUrl = (code: string) => `${homeUrl()}?league=${code}`

const GO = 'looseapex:go'
/** The next page starts by itself: whoever pressed Play has already waited once. */
export const startNext = () => {
  try {
    sessionStorage.setItem(GO, '1')
  } catch {
    // It waits for a key instead.
  }
}
export const startsNow = () => {
  try {
    const go = sessionStorage.getItem(GO) === '1'
    sessionStorage.removeItem(GO)
    return go
  } catch {
    return false
  }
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
