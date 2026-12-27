import { straight, turn, type Piece, type Section, type StageConfig } from '../config/stage.ts'
import type { MoodId } from '../config/moods.ts'
import { inWeather, type Weather } from '../config/weather.ts'
import { dailyFixes } from '../config/daily-fixes.ts'
import { cos, sin } from './dmath.ts'
import { buildRoad, ROAD_STEP, type Road } from './road.ts'
import { lerp, rng } from './util.ts'

/** Bump when the generator changes: every past and future day gets a different road. */
const GENERATOR = 1
/** Of the boards: the roads stay the same when only the driving changes. */
const VERSION = 3
/** Metres between centrelines of two legs of the road. */
const CLEAR = 38
/** Widest the whole route may be in any direction, metres. Terrain memory follows it. */
const EXTENT = 1000

type R = () => number
const between = (r: R, a: number, b: number) => lerp(a, b, r())
const round = (v: number, to: number) => Math.round(v / to) * to
const pick = <T>(r: R, list: readonly T[]) => list[Math.floor(r() * list.length)]

/** One day, one road. UTC, so that everyone in the world drives the same one. */
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10)
export const isDay = (s: string) => /^20\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && today(Date.parse(s)) === s

/** For people: 27 Dec. */
export const prettyDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** The first day with weather of its own. The ones before were driven dry. */
const FIRST_WEATHER = '2026-12-28'

/** Mostly dry: rain about one day in five, snow one in eight. Its own dice, so roads stay as they were. */
export function weatherOf(day: string): Weather {
  if (day < FIRST_WEATHER) return 'dry'
  const dice = rng(hash(`weather/${day}`))()
  return dice < 0.2 ? 'rain' : dice < 0.325 ? 'snow' : 'dry'
}

export const dailyStage = (day: string, salt = dailyFixes[day] ?? 0): StageConfig => inWeather(dryStage(day, salt), weatherOf(day))

function dryStage(day: string, salt: number): StageConfig {
  for (let attempt = 0; attempt < 400; attempt++) {
    const seed = hash(`${GENERATOR}/${day}/${salt}/${attempt}`)
    const r = rng(seed)
    const sections = route(r)
    if (!sections) continue
    const stage: StageConfig = {
      id: `day-${day}`, version: VERSION, name: name(r), seed: seed % 100_000,
      startAt: 40, finishBeforeEnd: 70, mood: pick<MoodId>(r, ['golden', 'noon', 'dusk', 'overcast', 'dawn']), sections,
    }
    if (roadProblem(buildRoad(stage)) === null) return stage
  }
  throw new Error(`no road found for ${day}`)
}

/** What is wrong with a finished road, or null. Measured on the real, smoothed centreline. */
export function roadProblem(road: Road): string | null {
  const timed = (road.gates[road.gates.length - 1] - road.gates[0]) * ROAD_STEP
  if (timed < 1350 || timed > 2150) return `${timed} m`
  let [xa, xb, za, zb] = [0, 0, 0, 0]
  for (let i = 0; i < road.count; i += 2) {
    xa = Math.min(xa, road.x[i]); xb = Math.max(xb, road.x[i])
    za = Math.min(za, road.z[i]); zb = Math.max(zb, road.z[i])
    for (let j = i + 50; j < road.count; j += 2) {
      const [dx, dz] = [road.x[i] - road.x[j], road.z[i] - road.z[j]]
      const gap = Math.sqrt(dx * dx + dz * dz) - road.half[i] - road.half[j]
      if (gap < 22) return `legs ${gap.toFixed(0)} m apart`
      // The hillside between two legs has to be a hillside, not a cliff.
      if (Math.abs(road.y[i] - road.y[j]) > gap * 0.62) return 'cliff between legs'
    }
  }
  return xb - xa > EXTENT || zb - za > EXTENT ? 'too large' : null
}

type Point = { x: number; z: number; s: number }

function route(r: R): Section[] | null {
  const order = pick(r, [
    ['asphalt', 'dirt', 'snow'], ['dirt', 'asphalt', 'snow'], ['snow', 'dirt', 'asphalt'],
    ['asphalt', 'snow', 'dirt'], ['snow', 'asphalt', 'dirt'], ['dirt', 'snow', 'asphalt'],
    ['dirt', 'asphalt', 'dirt'], ['snow', 'dirt', 'snow'],
  ] as const)
  const trend = pick(r, [[5, 8, 5], [-5, -7, -3], [7, 5, -6], [-6, -1, 6], [2, 7, -5]])
  const total = between(r, 1500, 1950)
  const shares = order.map(() => between(r, 0.8, 1.2))
  const sum = shares.reduce((a, b) => a + b)

  const path: Point[] = []
  const at = { x: 0, z: 0, yaw: 0, s: 0 }
  let hairpins = 0
  let jumped = false
  let lastGate = 0

  /** Lay pieces down, or refuse if they would run into road that is already there. */
  const lay = (pieces: Piece[]): boolean => {
    const p = { ...at }
    const added: Point[] = []
    for (const piece of pieces) {
      const length = 'straight' in piece ? piece.straight : (Math.abs(piece.turn) * Math.PI * piece.radius) / 180
      const k = 'straight' in piece ? 0 : Math.sign(piece.turn) / piece.radius
      const n = Math.max(1, Math.round(length / 6))
      const h = length / n
      for (let i = 0; i < n; i++) {
        p.yaw += (k * h) / 2
        p.x += sin(p.yaw) * h
        p.z += cos(p.yaw) * h
        p.yaw += (k * h) / 2
        p.s += h
        for (const q of path) {
          if (p.s - q.s < 85) break
          const [dx, dz] = [p.x - q.x, p.z - q.z]
          if (dx * dx + dz * dz < CLEAR * CLEAR) return false
        }
        added.push({ x: p.x, z: p.z, s: p.s })
      }
    }
    path.push(...added)
    Object.assign(at, p)
    return true
  }

  const sections: Section[] = []
  for (const [n, surface] of order.entries()) {
    const width = surface === 'asphalt' ? 10.5 : surface === 'dirt' ? 9.5 : 11
    const pieces: Piece[] = []
    const until = at.s + (total * shares[n]) / sum
    const grade = () => round(trend[n] + between(r, -2, 2), 1)
    const add = (phrase: Piece[], gate: boolean) => {
      const before = at.s
      if (!lay(phrase)) return false
      if (gate) {
        phrase[0].gate = true
        lastGate = before
      }
      pieces.push(...phrase)
      return true
    }

    if (n === 0) add([straight(round(between(r, 120, 150), 5), 1)], false)
    else if (!add([straight(round(between(r, 40, 60), 5), grade())], at.s - lastGate > 90)) return null

    while (at.s < until) {
      let placed = false
      for (let tries = 0; tries < 14 && !placed; tries++) {
        // Lean against the way we have been turning, so the road wanders instead of coiling.
        const side = r() < 0.5 - Math.max(-0.42, Math.min(0.42, at.yaw * 0.3)) ? 1 : -1
        const [g, dice] = [grade(), r()]
        const exit = straight(round(between(r, 35, 70), 5), grade())
        let phrase: Piece[]
        if (dice < 0.26) phrase = [turn(side * round(between(r, 30, 70), 5), round(between(r, 62, 105), 1), g), exit]
        else if (dice < 0.52) phrase = [turn(side * round(between(r, 55, 100), 5), round(between(r, 34, 50), 1), g), exit]
        else if (dice < 0.7) phrase = [turn(side * round(between(r, 40, 65), 5), round(between(r, 40, 54), 1), g), turn(-side * round(between(r, 40, 70), 5), round(between(r, 40, 54), 1), g), exit]
        else if (dice < 0.88) {
          if (hairpins >= 4) continue
          phrase = [turn(side * round(between(r, 140, 168), 1), round(between(r, 21, 26), 1), Math.max(-6, Math.min(6, g)), { width: width + 2.8 }), straight(round(between(r, 60, 90), 5), g)]
        } else if (dice < 0.95) phrase = [straight(round(between(r, 60, 90), 5), g)]
        else {
          // The jump from the pass: a short kicker, then the road falls away to land on.
          if (jumped || at.s < 300) continue
          const w = { width: Math.max(width, 11) }
          phrase = [straight(50, 5), straight(12, 16, w), straight(6, -4, w), straight(46, -10, w), straight(40, 1)]
        }
        placed = add(phrase, at.s - lastGate > 150)
        if (placed && dice >= 0.7 && dice < 0.88) hairpins++
        if (placed && dice >= 0.95) jumped = true
      }
      if (!placed) return null
    }
    if (n === order.length - 1 && !add([straight(190, round(between(r, -2, 1), 1))], at.s - lastGate > 110)) return null
    sections.push({ surface, width, pieces })
  }
  return sections
}

const name = (r: R) => `the ${pick(r, ['long', 'quiet', 'crooked', 'cold', 'broken', 'high', 'hidden', 'narrow', 'restless', 'blue', 'lost', 'western', 'old', 'hungry', 'silver', 'windy'])} ${pick(r, ['saddle', 'shoulder', 'ladder', 'ridge', 'elbow', 'shepherd', 'staircase', 'valley', 'spur', 'lantern', 'crossing', 'notch', 'shelf', 'mile', 'bend', 'balcony'])}`
