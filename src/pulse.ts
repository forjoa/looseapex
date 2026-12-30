import { SERVER } from './board.ts'
import { bandOf, lengthOf, TAG, type Action, type Beat, type Source } from './config/events.ts'
import { loadDays } from './days.ts'
import type { ModeId } from './config/modes.ts'
import type { Place } from './route.ts'
import { today } from './sim/daily.ts'

/** Frames are only worth counting after this many seconds of driving, and a run after this many. */
const ENOUGH = 10
/** A tab that comes back after this long is another visit, milliseconds. */
const PAUSE = 30 * 60_000
/** With a result on screen a message may go out, but not more often than this, milliseconds. */
const EVERY = 20_000
const VISIT = 'looseapex:visit'
const SEEN = 'looseapex:seen'

type Visit = Pick<Beat, 'id' | 'source' | 'tag' | 'device' | 'via' | 'since' | 'fresh'> & { at: number }

const hosts: [RegExp, Source][] = [
  [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(facebook\.com|fb\.com)$/, 'facebook'], [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'], [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)github\.com$/, 'github'],
]
/** Only which of a few places it was. The address stays here. */
export function sourceOf(referrer: string, agent: string, own: string): Source {
  // The browser inside the app often keeps quiet about where it is.
  if (/\bInstagram\b/.test(agent)) return 'instagram'
  if (/\b(musical_ly|TikTok|BytedanceWebview)/.test(agent)) return 'tiktok'
  if (/\bFBA[NV]\b/.test(agent)) return 'facebook'
  try {
    const { hostname } = new URL(referrer)
    if (hostname === own) return 'direct'
    return hosts.find(([is]) => is.test(hostname))?.[1] ?? 'other'
  } catch {
    return 'direct'
  }
}
export const sinceOf = (first: string, now: string): Beat['since'] => {
  const days = Math.round((Date.parse(now) - Date.parse(first)) / 86_400_000)
  return !(days > 0) ? 'new' : days === 1 ? '1' : days < 7 ? '2-6' : days < 30 ? '7-29' : '30+'
}

const read = (s: () => Storage, key: string) => {
  try {
    return JSON.parse(s().getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const write = (s: () => Storage, key: string, v: unknown) => {
  try {
    s().setItem(key, JSON.stringify(v))
  } catch {
    // Private mode: every page is a visit of its own.
  }
}

/** Switched off: nothing of it stays on this device either. */
export function forgetVisit() {
  try {
    sessionStorage.removeItem(VISIT)
    localStorage.removeItem(SEEN)
  } catch {
    // There was nothing.
  }
}

/**
 * What the game counts, all of it. Sums in memory while people drive, one small message when there
 * is nothing to disturb: on arrival, behind a result, and when the page goes away. No name, no key,
 * no address; the number of a visit is made up and gone with the tab.
 */
export class Pulse {
  private place: string
  private mode: ModeId
  private sums: Record<string, number> = {}
  private races = 0
  private driven = 0
  private frames = 0
  /** Seconds of the run that is on, or -1 once it has been counted. */
  private run = -1
  private sent = 0
  private visit: Visit | null = null
  /** Quarter of the road a run is in, or -1 while there is none to leave. */
  private where: () => number
  private wanted: () => boolean

  /** wanted: the player has not switched it off. */
  constructor(place: Place, mode: ModeId, via: Beat['via'], where: () => number, wanted: () => boolean) {
    this.place = place.replace('-night', '')
    this.mode = mode
    this.where = where
    this.wanted = wanted
    // Working on the game is not playing it, and neither are the automated checks.
    const here = !import.meta.env.VITE_BOARD && (location.hostname === 'localhost' || navigator.webdriver)
    if (here || !wanted() || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl || navigator.doNotTrack === '1') return
    this.arrive(via)
    // Phones often never say goodbye: going out of sight is the last thing they tell.
    document.addEventListener('visibilitychange', () => document.hidden && this.send())
    addEventListener('pagehide', () => {
      const q = this.where()
      if (q >= 0) this.add(`left ${this.place} ${q}`)
      this.send()
    })
  }

  private arrive(via: Beat['via']) {
    const now = Date.now()
    const kept = read(() => sessionStorage, VISIT) as Visit | null
    if (kept?.id && now - kept.at < PAUSE) {
      this.visit = kept
      return
    }
    const day = today()
    const seen = read(() => localStorage, SEEN) as { first?: string; last?: string } | null
    // Whoever drove here before this was counted is not new.
    const first = seen?.first ?? Object.keys(loadDays()).sort()[0] ?? day
    write(() => localStorage, SEEN, { first, last: day })
    const from = new URLSearchParams(location.search).get('from') ?? ''
    const tag = TAG.test(from) ? from : ''
    this.visit = {
      id: crypto.randomUUID(), at: now, tag, via, fresh: seen?.last !== day, since: sinceOf(first, day),
      source: sourceOf(document.referrer, navigator.userAgent, location.hostname),
      device: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop',
    }
    // The visit counts even if nobody drives. It waits until the page has nothing better to do.
    setTimeout(() => this.send(true), 2500)
  }

  private add(key: string, n = 1) {
    this.sums[key] = (this.sums[key] ?? 0) + n
  }
  did(what: Action) {
    this.add(`do ${what}`)
  }
  picked(what: 'pick' | 'choose' | 'sound', id: string) {
    this.add(`${what} ${id.replace('-night', '')}`)
  }

  start(car: string, sound: string, streak: number) {
    this.run = 0
    this.add(`start ${this.place}`)
    this.add(`drive ${this.place} ${car}`)
    this.add(`hear ${sound}`)
    if (streak > 1) this.sums[`back ${this.place}`] = 1
  }
  finish(ticks: number, score?: number) {
    this.real()
    this.add(`finish ${this.place}`)
    this.add(`secs ${this.mode} ${lengthOf(ticks)}`)
    this.add(`band ${this.place} ${bandOf(this.mode, ticks, score)}`)
    // The result has just come up: a moment later nothing is moving, and nobody is steering.
    setTimeout(() => this.idle() && Date.now() - this.sent > EVERY && this.send(), 1500)
  }
  crash() {
    this.add(`crash ${this.place}`)
  }
  respawn() {
    this.add(`respawn ${this.place}`)
  }
  restart() {
    this.add(`again ${this.place}`)
  }
  /** Set by the page: nobody is driving right now. */
  idle: () => boolean = () => false

  /** A run worth the name: finished, or ten seconds long. */
  private real() {
    if (this.run < 0) return
    this.run = -1
    this.races++
  }
  /** Two sums per frame, and only while driving. */
  frame(ms: number) {
    if (ms > 1000) return
    this.driven += ms / 1000
    this.frames++
    if (this.run >= 0 && (this.run += ms / 1000) >= ENOUGH) this.real()
  }

  private send(hello = false) {
    const { visit } = this
    if (!visit || !this.wanted()) return
    if (this.driven >= ENOUGH) this.sums[`fps ${this.frames / this.driven < 30 ? 'low' : this.frames / this.driven < 57 ? 'mid' : 'full'}`] = 1
    if (!hello && !this.races && !Object.keys(this.sums).length) return
    const { at: _, ...who } = visit
    const beat: Beat = { v: 2, ...who, races: this.races, sums: this.sums }
    navigator.sendBeacon?.(`${SERVER}/api/beat`, JSON.stringify(beat))
    this.sent = Date.now()
    write(() => sessionStorage, VISIT, { ...visit, at: this.sent })
    // Only what is new goes into the next one.
    this.sums = {}
    this.races = this.driven = this.frames = 0
  }
}
