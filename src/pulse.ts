import { SERVER } from './board.ts'
import type { Place } from './route.ts'

/** Frames are only worth counting after this many seconds of driving. */
const ENOUGH = 10

/**
 * What the game counts, all of it: runs started, finished, begun again and left on which road,
 * whether a streak brought someone back, and how smoothly it ran. One message when the page
 * closes, a hundred bytes or so. No name, no key, nothing that tells one player from another.
 */
export class Pulse {
  private place: string
  private starts = 0
  private finishes = 0
  private again = 0
  private back = 0
  private driven = 0
  private frames = 0
  /** Quarter of the road a run is in, or -1 while there is none to leave. */
  private where: () => number

  constructor(place: Place, where: () => number) {
    this.place = place.replace('-night', '')
    this.where = where
    // Working on the game is not playing it, and neither are the automated checks.
    const here = !import.meta.env.VITE_BOARD && (location.hostname === 'localhost' || navigator.webdriver)
    if (here || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl || navigator.doNotTrack === '1') return
    addEventListener('pagehide', () => this.send())
  }

  start(streak: number) {
    this.starts++
    if (streak > 1) this.back = 1
  }
  finish() {
    this.finishes++
  }
  restart() {
    this.again++
  }
  /** Two sums per frame, and only while driving. */
  frame(ms: number) {
    if (ms > 1000) return
    this.driven += ms / 1000
    this.frames++
  }

  private send() {
    if (!this.starts) return
    const fps = this.driven < ENOUGH ? '' : this.frames / this.driven < 30 ? 'low' : this.frames / this.driven < 57 ? 'mid' : 'full'
    navigator.sendBeacon?.(`${SERVER}/api/beat`, JSON.stringify({ place: this.place, starts: this.starts, finishes: this.finishes, again: this.again, left: this.where(), back: this.back, fps }))
    // Kept by the browser and shown again, the page starts counting from nothing.
    this.starts = this.finishes = this.again = this.back = this.driven = this.frames = 0
  }
}
