import { clamp, lerp, smoothstep } from '../sim/util.ts'
import type { FilmSet } from './set.ts'
import type { Moment, MomentKind, Point, Track } from './track.ts'

/** What the player chooses from. */
export type Camera = 'chase' | 'inside' | 'trackside' | 'static' | 'low' | 'drone' | 'auto'
/** What one shot can be. */
export type Kind = 'chase' | 'inside' | 'trackside' | 'static' | 'low' | 'drone' | 'orbit'
export interface Shot {
  kind: Kind
  /** Ticks: from the first, up to and without the second. */
  from: number
  to: number
  /** Why it is here. */
  moment: MomentKind | null
  side: number
  /** Angle to the car at its beginning and its end, 0 is right in front of it. */
  turn: readonly [number, number]
  tripod: Point | null
}
/** Where a camera is, what it looks at, and how wide (vertical, degrees). */
export interface Pose { at: Point; look: Point; fov: number }

/** Shortest and longest shot, ticks of the finished video. */
const lengths: Record<Exclude<Camera, 'chase' | 'inside'>, readonly [number, number]> = { auto: [120, 240], trackside: [150, 270], static: [240, 420], low: [210, 420], drone: [270, 540] }
/** First what suits the moment best. */
const suits: Record<MomentKind, readonly Kind[]> = {
  launch: ['orbit', 'low', 'trackside'],
  drift: ['trackside', 'low', 'orbit'],
  jump: ['trackside', 'orbit', 'low'],
  pass: ['low', 'trackside', 'chase'],
  crash: ['trackside', 'chase', 'low'],
  finish: ['trackside', 'orbit', 'low'],
}
const between: readonly Kind[] = ['drone', 'trackside', 'low', 'chase', 'inside']
/** Of the car, this much of the time, or it is no shot. */
const ENOUGH = 0.7

/** Half speed for this long, ticks of the run, easing in and out. */
const SLOW = 96
const EASE = 10
/** How much longer that makes a clip, seconds. */
export const SLOWER = SLOW / 60

export const best = (moments: readonly Moment[], from: number, to: number) =>
  moments.filter((m) => m.score > 0 && m.peak - 30 >= from && m.peak + 30 <= to).reduce<Moment | null>((a, m) => (a && a.score > m.score ? a : m), null)

/** How fast time goes by at each tick: 1, and half of it around the best moment. */
export function slowly(moments: readonly Moment[], from: number, to: number) {
  const m = best(moments, from, to)
  if (!m) return null
  const [a, b] = [m.peak - SLOW / 2, m.peak + SLOW / 2]
  const pace = (t: number) => 1 - 0.5 * smoothstep(a - EASE, a + EASE, t) * (1 - smoothstep(b - EASE, b + EASE, t))
  return { moment: { ...m, from: a - EASE - 2, to: b + EASE + 2 }, pace }
}

/** Where to cut. Every moment in one piece if it can be, and nothing too short to understand. */
export function cuts(from: number, to: number, moments: readonly Moment[], leaps: readonly number[], [short, long]: readonly [number, number], pace: (t: number) => number = () => 1) {
  // The clock of the video, which slow motion stretches.
  const clock = new Float64Array(Math.ceil(to - from) + 1)
  for (let i = 1; i < clock.length; i++) clock[i] = clock[i - 1] + 1 / pace(from + i - 0.5)
  const video = (t: number) => clock[clamp(Math.round(t - from), 0, clock.length - 1)]
  const tick = (v: number) => {
    let i = 0
    while (i < clock.length - 1 && clock[i] < v) i++
    return from + i
  }
  // Of two at once the better one.
  const kept: Moment[] = []
  for (const m of [...moments].filter((m) => m.peak >= from && m.peak <= to).sort((a, b) => rank(b) - rank(a))) if (!kept.some((k) => k.from < m.to && k.to > m.from)) kept.push(m)
  kept.sort((a, b) => a.from - b.from)

  const out: { from: number; to: number; moment: Moment | null }[] = []
  const ends = [...leaps.filter((l) => l > from && l < to), to]
  let t = from
  for (const end of ends)
    while (t < end) {
      const [now, left] = [video(t), video(end) - video(t)]
      const m = kept.find((k) => k.peak > t && k.peak < end) ?? null
      const wait = m ? video(m.from) - now : Infinity
      let mine: Moment | null = null
      let v = lerp(short, long, 0.45 + 0.25 * ((out.length * 0.618) % 1))
      if (wait < short) {
        mine = m
        v = clamp(video(m!.to) - now, short, long)
      } else if (wait <= long) v = wait
      else if (wait < short + long) v = wait / 2
      if (left <= long && (mine || !m || left < 2 * short)) v = left
      else if (left - v < short) v = left / 2 >= short ? Math.min(v, left - short) : left
      const next = v >= left ? end : Math.min(end, Math.max(t + 1, tick(now + v)))
      out.push({ from: t, to: next, moment: mine ?? kept.find((k) => k.peak >= t && k.peak < next) ?? null })
      t = next
    }
  return out
}
const rank = (m: Moment) => (m.kind === 'launch' || m.kind === 'finish' || m.kind === 'crash' ? 10 : m.score)

/** The whole edit, before a single picture is made. `size`: half the length of the car, metres. */
export function direct(camera: Camera, track: Track, set: FilmSet, from: number, to: number, size: number, slow: ReturnType<typeof slowly> = null): Shot[] {
  if (camera === 'chase' || camera === 'inside') return [{ kind: camera, from, to, moment: null, side: 1, turn: [0, 0], tripod: null }]
  const moments = track.moments.map((m) => (slow && m.peak === slow.moment.peak && m.kind === slow.moment.kind ? slow.moment : m))
  const shots: Shot[] = []
  /** When each kind was last seen. */
  const seen = new Map<Kind, number>()
  for (const [n, c] of cuts(from, to, moments, track.leaps, lengths[camera], slow?.pace).entries()) {
    const before = shots.at(-1)
    const what = c.moment?.kind ?? null
    let kinds: Kind[]
    if (camera === 'auto') {
      const fill = [...between].sort((a, b) => (seen.get(a) ?? -9) - (seen.get(b) ?? -9))
      kinds = [...(what ? suits[what] : []), ...fill].filter((k) => k !== before?.kind)
    } else if (camera === 'drone') kinds = what === 'launch' || what === 'jump' || what === 'finish' ? ['orbit', 'drone'] : ['drone', 'orbit']
    else kinds = camera === 'static' ? ['static', 'trackside'] : [camera, camera === 'low' ? 'trackside' : 'low']
    // Over a road with lamps, signs and tunnels nothing flies.
    if (set.highway) kinds = camera === 'drone' ? ['trackside', 'low'] : kinds.filter((k) => k !== 'drone' && k !== 'orbit')
    let pick: { shot: Shot; worth: number } | null = null
    for (const kind of new Set(kinds)) {
      const tried = scoutShot(kind, c.from, c.to, c.moment, before, shots.findLast((s) => s.kind === kind), track, set, size)
      if (!pick || tried.worth > pick.worth) pick = tried
      if (tried.worth >= ENOUGH) {
        pick = tried
        break
      }
    }
    // Rather the car from behind than a hill in front of it.
    const shot = pick!.worth < (camera === 'auto' ? 0.5 : 0) && before?.kind !== 'chase' ? { ...pick!.shot, kind: 'chase' as const } : pick!.shot
    shots.push(shot)
    seen.set(shot.kind, n)
  }
  return shots
}

/** The best way to make a shot of this kind here, and how much of the time it shows the car. */
function scoutShot(kind: Kind, from: number, to: number, moment: Moment | null, before: Shot | undefined, last: Shot | undefined, track: Track, set: FilmSet, size: number) {
  const base = { kind, from, to, moment: moment?.kind ?? null, side: 1, turn: [0, 0] as const, tripod: null }
  if (kind === 'chase' || kind === 'inside') return { shot: base, worth: ENOUGH }
  const options: Shot[] = []
  const launch = moment?.kind === 'launch'
  if (kind === 'trackside' || kind === 'static') {
    const pass = moment && moment.peak > from && moment.peak < to ? moment.peak : from + (to - from) * 0.6
    for (const p of set.tripods(pass)) options.push({ ...base, side: p.side, tripod: { x: p.x, y: p.y, z: p.z } })
  } else
    for (const side of [1, -1]) {
      const turns: (readonly [number, number])[] =
        kind === 'low' ? [[Math.PI - 0.55, Math.PI - 0.85], ...(launch ? [] : [[0.8, 0.55] as const])]
        : kind === 'drone' ? [[Math.PI - 0.95, Math.PI - 0.25], [0.5, 1.1]]
        : [[0.5, 0.5 + 0.0075 * (to - from)], [Math.PI - 0.3, Math.PI - 0.3 - 0.0075 * (to - from)]]
      for (const turn of turns) options.push({ ...base, side, turn: [turn[0] * side, turn[1] * side] })
    }
  let top = { shot: options[0], worth: -Infinity }
  const [a, b] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }]
  for (const shot of options) {
    let seen = 0
    const room = kind === 'low' ? 0.6 : kind === 'trackside' || kind === 'static' ? 0.4 : 1.6
    let late = 0
    const looks = kind === 'trackside' || kind === 'static' ? 10 : 20
    let near = Infinity
    for (let i = 0; i <= looks; i++) {
      const t = from + ((to - from) * i) / looks
      const p = pose(shot, track, set, t, size)
      track.at(t, a)
      b.x = a.x
      b.y = a.y + 0.45
      b.z = a.z
      const blocked = (kind === 'trackside' || kind === 'static' ? i === 0 && !set.free(p.at, moment?.peak ?? t, room) : !set.free(p.at, t, room) || (set.highway && track.crowded(t, shot.side))) || !set.sees(p.at, b)
      if (!blocked) seen++
      // A shot that opens on the back of something is spoilt.
      else if (!i) late = 0.3
    }
    if (shot.tripod) {
      // Not where the car is going to be.
      for (let t = from - 10; t <= to + 60; t += 2) {
        track.at(t, a)
        near = Math.min(near, Math.hypot(a.x - shot.tripod.x, a.z - shot.tripod.z))
      }
      if (near < size + 1.4) continue
    }
    // Something between a tripod and a car is a tree going by. In front of a camera that travels it is a wall it is stuck in.
    const hidden = looks + 1 - seen
    const worth = seen / (looks + 1) - late - (shot.tripod ? 0 : Math.max(0, hidden - 1) * 0.15)
    // Close is better than far, and the other side than the same one again.
    const taste = (shot.tripod ? -Math.max(0, near - 4) * 0.02 : 0) + (before && before.side !== shot.side ? 0.03 : 0) + (last && Math.cos(last.turn[0]) * Math.cos(shot.turn[0]) < 0 ? 0.04 : 0) + (kind === 'low' && moment?.side && Math.sign(Math.sin(shot.turn[0])) === -moment.side ? 0.1 : 0)
    if (worth + taste > top.worth) top = { shot, worth: worth + taste }
  }
  return top
}

/** Where the camera is at tick `t`. Nothing is remembered from one picture to the next, so it is the same at any rate. */
export function pose(shot: Shot, track: Track, set: FilmSet, t: number, size: number): Pose {
  const u = clamp((t - shot.from) / (shot.to - shot.from), 0, 1)
  if (shot.tripod && shot.kind === 'static') {
    // A photograph that happens to move: fixed camera, fixed frame, the car crosses it.
    const look = track.smooth(shot.from + (shot.to - shot.from) * 0.55, 5)
    look.y += 0.55
    return { at: shot.tripod, look, fov: 52 }
  }
  if (shot.tripod) {
    // It waits where the car is about to come from, goes with it, and lets it go.
    const [a, b] = [shot.from + 16, shot.to - 26]
    const s = t < a ? a - (a - t) * 0.45 : t > b ? b + (t - b) * 0.55 : t
    const look = track.smooth(s - 2, 5)
    const far = Math.hypot(look.x - shot.tripod.x, look.y - shot.tripod.y, look.z - shot.tripod.z)
    look.y += 0.55
    // As a hand on a long lens would: about as big all the way, and never quite.
    return { at: shot.tripod, look, fov: clamp(((2 * 180) / Math.PI) * Math.atan((2.6 + size * 1.35) / far), 13, 66) }
  }
  const [far, up, rise, fov, calm, lead] = shot.kind === 'low' ? [3.2 + size * 1.25, 0.02, 0.75, 74, 9, 0]
    : shot.kind === 'drone' ? [lerp(6 + size * 2.4, 13 + size * 5, smoothstep(0, 1, u)), lerp(5, 14, smoothstep(0, 1, u)), 0.4, 46, 26, 1] // reveal pull-back
    : [4.4 + size * 1.7, lerp(0.7, 2.4, u), 0.6, 60, 12, 0]
  const car = track.smooth(t, shot.kind === 'low' ? 3 : calm)
  const steady = track.smooth(t, calm)
  const h = track.heading(t, shot.kind === 'drone' ? 60 : 30)
  const turn = h + lerp(shot.turn[0], shot.turn[1], smoothstep(0, 1, u))
  const at = { x: car.x + Math.sin(turn) * far, y: steady.y + up, z: car.z + Math.cos(turn) * far }
  // The near end of it looks bigger: the middle of the picture lies on that side of the middle of the car.
  const middle = lead + (shot.kind === 'drone' ? 0 : Math.cos(turn - h) * size * 0.4)
  at.y = Math.max(at.y, set.ground(at.x, at.z, t) + (shot.kind === 'low' ? 0.42 : 1))
  return { at, look: { x: car.x + Math.sin(h) * middle, y: steady.y + rise, z: car.z + Math.cos(h) * middle }, fov }
}

/** What the camera hears of the car: how loud, up to which Hz, from where (-1 left .. 1 right), and higher or lower. */
export function hearing(shot: Shot, track: Track, set: FilmSet, t: number, size: number) {
  if (shot.kind === 'chase' || shot.kind === 'inside') return { gain: 1, open: 20000, pan: 0, pitch: 1, air: 1 }
  const { at, look } = pose(shot, track, set, t, size)
  const p = track.smooth(t, 3)
  const d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z)
  // To the right of where it looks.
  const [lx, lz] = [look.x - at.x, look.z - at.z]
  const aside = ((p.z - at.z) * -lx + (p.x - at.x) * lz) / (Math.hypot(lx, lz) * Math.max(d, 1))
  let pitch = 1
  if (shot.tripod) {
    const q = track.smooth(t + 2, 3)
    const o = track.smooth(t - 2, 3)
    const away = ((Math.hypot(q.x - at.x, q.y - at.y, q.z - at.z) - Math.hypot(o.x - at.x, o.y - at.y, o.z - at.z)) / 4) * 60
    pitch = 343 / (343 + clamp(away, -110, 110))
  }
  const still = !!shot.tripod
  return {
    gain: still ? clamp((7 / Math.max(d, 3)) ** 0.85, 0.12, 1.7) : shot.kind === 'low' ? 1.15 : shot.kind === 'drone' ? 0.5 : 0.8,
    open: still ? clamp(24000 / (1 + d / 7), 1600, 20000) : shot.kind === 'drone' ? 3200 : 20000,
    pan: clamp(-aside * 2, -0.8, 0.8),
    pitch,
    air: still ? 0 : shot.kind === 'low' ? 1 : 0.35,
  }
}
