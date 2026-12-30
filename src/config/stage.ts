// The Pass. The whole route as a co-driver would read it: straights and corners in order.
// Angles: positive turns left. Grade in percent. Lengths and radii in metres.
import type { ArenaConfig } from './arena.ts'
import type { MoodId } from './moods.ts'
import type { SurfaceId } from './surfaces.ts'
import type { Weather } from './weather.ts'

export interface Section {
  surface: Extract<SurfaceId, 'asphalt' | 'dirt' | 'snow' | 'sand' | 'rock' | 'mud' | 'wet' | 'wetDirt'>
  width: number
  pieces: Piece[]
}
export type Piece = {
  grade: number
  width?: number
  /** A checkpoint gate stands at the start of this piece. */
  gate?: boolean
} & ({ straight: number } | { turn: number; radius: number })

export const straight = (length: number, grade: number, extra: Partial<Piece> = {}) => ({ straight: length, grade, ...extra }) as Piece
export const turn = (deg: number, radius: number, grade: number, extra: Partial<Piece> = {}) =>
  ({ turn: deg, radius, grade, ...extra }) as Piece

export interface StageConfig {
  /** Storage key for ghosts. */
  id: string
  name: string
  /** What stands on the banner, where it is shorter than the name. */
  title?: string
  weather?: Weather
  /** Bump when the route changes: saved ghosts from another layout are discarded. */
  version: number
  seed: number
  /** Start line and finish line, metres from the beginning and end of the road. */
  startAt: number
  finishBeforeEnd: number
  mood: MoodId
  sections: readonly Section[]
  /** Present on drift arenas, which have a bowl instead of a finish line. */
  arena?: ArenaConfig
  /** Present where there is no road, only a course between gates. Heights of what is in the way, metres. */
  wild?: WildConfig
  /** Present where the left side of the road is water. */
  sea?: SeaConfig
  /** No route and no finish: a motorway made up as it goes, until the player hits something. */
  endless?: boolean
  /** On such a road, where everyone is to meet the same traffic: the number that decides it. */
  cars?: number
  /** Present where the things beside the road belong to one place in the world. */
  land?: LandConfig
  /** Present where trees line the road from start to finish. */
  woods?: WoodsConfig
  /** No clock, no gates, no end: a loop to drive for its own sake. */
  cruise?: boolean
  /** On the challenge of a day: the only car it is driven in, the ticks or points to reach, and the road it borrows. */
  only?: string
  target?: number
  card?: string
  /** The same place by moonlight. */
  night?: boolean
  /** Present where the road follows a drawn line instead of sections. */
  circuit?: CircuitConfig
}

/** A road drawn as points, once round or from end to end. Metres along it count from the start line. */
export interface CircuitConfig {
  /** Control points of a uniform cubic b-spline: x, z, height, in decimetres. */
  line: readonly number[]
  /** Laps start flying: this many metres before the line. Without it, the road has two ends. */
  runUp?: number
  width: number
  /** Where another width or surface begins. */
  widths?: readonly (readonly [number, number])[]
  surfaces: readonly (readonly [number, Section['surface']])[]
  /** Corners steeper than the usual few percent: from, to, height lost per metre towards the inside. */
  banks?: readonly (readonly [number, number, number])[]
  /** Where sectors end. */
  sectors: readonly number[]
  /** Hills around the road, as a share of a mountain stage. Trees, as a share of its forest. */
  hills: number
  trees: number
}

/** Shares are of the length of the road, sides 1 for left and -1 for right. */
export interface LandConfig {
  kind: 'japan' | 'port' | 'xalapa'
  /** Gates of a shrine over the road. */
  torii?: readonly number[]
  /** Samples of the road between street lamps. */
  lamps?: number
  /** How much higher the hills beside the road are than elsewhere, and how many trees grow on them. */
  hills?: number
  trees?: number
  /** Where houses stand along both sides. */
  town?: readonly [from: number, to: number]
  /** How far one can see, as a share of a clear day, and how hard it drizzles. */
  mist?: number
  drizzle?: number
  lake?: { at: number; side: 1 | -1; out: number; radius: number }
  signs?: readonly (readonly [at: number, side: 1 | -1, text: string, small: string])[]
}

export interface WoodsConfig {
  /** How far one can see, as a share of a clear day. */
  mist: number
  /** Metres between the edge of the road and the first trunks. */
  room: number
}

export interface SeaConfig {
  /** Height of the water, metres. The start line is at 0. */
  level: number
  /** Where things stand, as shares of the road. */
  lighthouse: number
  houses: readonly number[]
}

export interface WildConfig {
  /** Rows of waves across the sand. */
  whoops: number
  /** Humps in the dirt. */
  lumps: number
  /** Steps in the rock. */
  ledges: number
}

export const thePass: StageConfig = {
  id: 'the pass',
  name: 'the pass',
  mood: 'golden',
  version: 4,
  seed: 7,
  startAt: 40,
  finishBeforeEnd: 70,
  sections: [
    {
      surface: 'asphalt',
      width: 10.5,
      pieces: [
        straight(130, 1),
        turn(-50, 95, 2),
        straight(50, 4),
        turn(75, 62, 4, { gate: true }),
        straight(105, 5),
        turn(-168, 21, 5, { width: 13, gate: true }),
        straight(90, 7),
        turn(165, 20, 6, { width: 13, gate: true }),
        straight(60, 7),
        turn(-35, 70, 7),
      ],
    },
    {
      surface: 'dirt',
      width: 9.5,
      pieces: [
        straight(50, 7, { gate: true }),
        turn(-60, 42, 7),
        turn(75, 40, 8),
        straight(55, 10),
        turn(-50, 48, 9, { gate: true }),
        straight(50, 11),
        // The jump: a short kicker, then the road falls away to a downhill landing.
        straight(12, 16, { width: 11 }),
        straight(6, -4, { width: 11 }),
        straight(46, -10, { width: 11 }),
        straight(40, 2),
        turn(100, 30, 5, { width: 11.5, gate: true }),
        straight(45, 9),
      ],
    },
    {
      surface: 'snow',
      width: 11,
      pieces: [
        turn(-45, 65, 8, { gate: true }),
        straight(55, 9),
        turn(60, 48, 6),
        straight(40, 1),
        turn(-80, 45, -4, { gate: true }),
        straight(65, -8),
        turn(150, 25, -6, { width: 14, gate: true }),
        straight(65, -8),
        turn(-55, 65, -5),
        straight(180, -2),
      ],
    },
  ],
}
