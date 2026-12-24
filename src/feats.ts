/** What a run on the highway leaves behind, for the goals. */
export interface Tally {
  score: number
  distance: number
  /** km/h. */
  top: number
  multiplier: number
  passes: number
  razor: number
  threaded: number
}
interface Feat {
  text: string
  key: keyof Tally
  need: number
}
/** In order of difficulty. Three at a time are open; each one done opens the next. */
export const feats: Feat[] = [
  { text: 'Pass 5 cars up close', key: 'passes', need: 5 },
  { text: 'Drive 2 km', key: 'distance', need: 2000 },
  { text: 'Score 3,000', key: 'score', need: 3000 },
  { text: 'Reach x3', key: 'multiplier', need: 3 },
  { text: 'Shave 3 cars', key: 'razor', need: 3 },
  { text: 'Hit 260 km/h', key: 'top', need: 260 },
  { text: 'Score 10,000', key: 'score', need: 10_000 },
  { text: 'Thread between two cars', key: 'threaded', need: 1 },
  { text: 'Drive 5 km', key: 'distance', need: 5000 },
  { text: 'Reach x6', key: 'multiplier', need: 6 },
  { text: 'Pass 40 cars up close', key: 'passes', need: 40 },
  { text: 'Score 30,000', key: 'score', need: 30_000 },
  { text: 'Shave 12 cars', key: 'razor', need: 12 },
  { text: 'Hit 290 km/h', key: 'top', need: 290 },
  { text: 'Drive 10 km', key: 'distance', need: 10_000 },
  { text: 'Reach x12', key: 'multiplier', need: 12 },
  { text: 'Thread 5 gaps in one run', key: 'threaded', need: 5 },
  { text: 'Score 100,000', key: 'score', need: 100_000 },
  { text: 'Pass 150 cars up close', key: 'passes', need: 150 },
  { text: 'Drive 20 km', key: 'distance', need: 20_000 },
  { text: 'Score 300,000', key: 'score', need: 300_000 },
]
const KEY = 'looseapex:feats'

export class Feats {
  done: Set<number>
  constructor() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
      this.done = new Set(Array.isArray(v) ? v.filter((i) => Number.isInteger(i) && i >= 0 && i < feats.length) : [])
    } catch {
      this.done = new Set()
    }
  }
  get open() {
    return feats.map((f, i) => ({ ...f, i })).filter((f) => !this.done.has(f.i)).slice(0, 3)
  }
  /** Those of the open ones this run has just met. */
  check(t: Tally) {
    const met = this.open.filter((f) => t[f.key] >= f.need)
    if (!met.length) return met
    for (const f of met) this.done.add(f.i)
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.done]))
    } catch {
      // Private mode: they last for this visit.
    }
    return met
  }
}
