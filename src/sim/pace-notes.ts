import type { Road } from './road.ts'
import { ROAD_STEP } from './road.ts'

/**
 * What a co-driver reads out: corners from 1 (hairpin) to 6 (barely one), crests and mud.
 * Worked out from the road itself, so every stage has them, tomorrow's included.
 */
export interface Note {
  kind: 'corner' | 'jump' | 'mud'
  /** Road samples. */
  from: number
  to: number
  /** Corners only. 1 is left. */
  side: 1 | -1
  grade: number
  extra: '' | 'tightens' | 'opens' | 'long'
}

/** Tightest radius, metres, of each grade from 1 up. */
const RADII = [26, 40, 55, 78, 120]
/** Below this curvature the road is as good as straight. */
const STRAIGHT = 1 / 240

export function paceNotes(road: Road): Note[] {
  const notes: Note[] = []
  const { curvature: k, y, surface, count } = road
  for (let i = 0; i < count; i++) {
    const side = Math.sign(k[i])
    if (Math.abs(k[i]) < STRAIGHT) continue
    const from = i
    while (i + 1 < count && Math.sign(k[i + 1]) === side && Math.abs(k[i + 1]) >= STRAIGHT) i++
    const bend = Array.from(k.subarray(from, i + 1), Math.abs)
    const angle = (bend.reduce((a, b) => a + b, 0) * ROAD_STEP * 180) / Math.PI
    if (angle < 14) continue
    const radius = 1 / Math.max(...bend)
    const steps = RADII.findIndex((r) => radius <= r)
    const grade = steps < 0 ? 6 : steps + 1
    const third = Math.ceil(bend.length * 0.4)
    const change = Math.max(...bend.slice(-third)) / Math.max(...bend.slice(0, third))
    notes.push({ kind: 'corner', from, to: i, side: side as 1 | -1, grade, extra: change > 1.35 ? 'tightens' : change < 0.74 ? 'opens' : angle > 95 && grade > 1 ? 'long' : '' })
  }
  const slope = (a: number, b: number) => (y[Math.min(b, count - 1)] - y[Math.max(a, 0)]) / ((b - a) * ROAD_STEP)
  for (let i = 6; i < count - 8; i++) {
    if (slope(i - 5, i) - slope(i, i + 5) > 0.11) {
      notes.push({ kind: 'jump', from: i, to: i + 6, side: 1, grade: 0, extra: '' })
      i += 25
    }
  }
  for (let i = 1; i < count; i++)
    if (surface[i] === 'mud' && surface[i - 1] !== 'mud') {
      let to = i
      while (to + 1 < count && surface[to + 1] === 'mud') to++
      notes.push({ kind: 'mud', from: i, to: Math.min(to, i + 8), side: 1, grade: 0, extra: '' })
    }
  return notes.sort((a, b) => a.from - b.from)
}

/** Seconds of warning: enough to read it and still brake. */
const WARNING = 2.8

/** The note to act on now, and the one right behind it if there is no time to breathe. */
export function currentNotes(notes: readonly Note[], index: number, speed: number): Note[] {
  const ahead = index + Math.max(40, speed * WARNING) / ROAD_STEP
  // Half way round, a corner is old news.
  const i = notes.findIndex((n) => index < n.from + (n.to - n.from) * 0.55)
  if (i < 0 || notes[i].from > ahead) return []
  const next = notes[i + 1]
  return next && next.from - notes[i].to < 30 / ROAD_STEP ? [notes[i], next] : [notes[i]]
}
