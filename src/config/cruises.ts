// Cruise: roads that never end and never ask for anything. Each is one long loop, by day's end
// or by night, driven without a clock. Nothing here has a board, a ghost or a version to keep.
import type { StageConfig } from './stage.ts'

const TURN = Math.PI * 2
/** Waves round the loop: how many, how much, where they begin (as a share of one). */
type Waves = readonly (readonly [number, number, number])[]
const sum = (waves: Waves, a: number) => waves.reduce((s, [n, size, at]) => s + size * Math.sin(n * a + at * TURN), 0)

/** A circle pulled out of shape, as control points in decimetres. The outside is always on the left. */
const loop = (points: number, radius: number, long: number, bends: Waves, hills: Waves) =>
  Array.from({ length: points }, (_, i) => {
    const a = (i / points) * TURN
    const r = radius * (1 + sum(bends, a))
    return [r * Math.cos(a), r * long * Math.sin(a), sum(hills, a) - sum(hills, 0)].map((v) => Math.round(v * 10))
  }).flat()

const road = (c: Pick<StageConfig, 'id' | 'mood' | 'seed'> & Partial<StageConfig>, line: number[], width: number, hills = 1): StageConfig => ({
  name: c.id, version: 1, startAt: 0, finishBeforeEnd: 0, sections: [], cruise: true, ...c,
  circuit: { line, runUp: 20, width, surfaces: [[0, 'asphalt']], sectors: [], hills, trees: 1 },
})

const coast = road(
  // An island: the water stays on the left all the way round.
  { id: 'the coast road', mood: 'coast', seed: 141, sea: { level: -9, lighthouse: 0.3, houses: [0.04, 0.06, 0.2, 0.23, 0.47, 0.5, 0.71, 0.9] } },
  loop(44, 520, 1.5, [[2, 0.07, 0.1], [3, 0.09, 0.35], [5, 0.045, 0.7], [8, 0.024, 0.15]], [[2, 7, 0.8], [3, 4, 0.2], [5, 2, 0.5]]), 11, 0.5)
const mountain = road(
  { id: 'the mountain road', mood: 'golden', seed: 107 },
  loop(44, 520, 1.35, [[2, 0.12, 0.6], [3, 0.1, 0.1], [5, 0.055, 0.45], [9, 0.04, 0.8]], [[1, 16, 0.75], [3, 7, 0.1], [5, 3, 0.4]]), 10)
const forest = road(
  { id: 'the forest road', mood: 'amber', seed: 163, woods: { mist: 0.62, room: 4 } },
  loop(48, 430, 1.4, [[2, 0.1, 0.3], [3, 0.11, 0.8], [5, 0.06, 0.2], [9, 0.03, 0.55]], [[2, 7, 0.4], [4, 4, 0.9], [7, 1.5, 0.3]]), 8.5)

const night = (s: StageConfig): StageConfig => ({ ...s, id: `${s.id}-night`, name: `${s.name} at night`, night: true })

export const cruises = {
  'cruise-coast': coast, 'cruise-mountain': mountain, 'cruise-forest': forest,
  'cruise-coast-night': night(coast), 'cruise-mountain-night': night(mountain), 'cruise-forest-night': night(forest),
} as const satisfies Record<string, StageConfig>
export type CruiseName = keyof typeof cruises
export const isCruise = (name: string | null): name is CruiseName => name !== null && Object.hasOwn(cruises, name)
/** The same road, by the other light. */
export const byNight = (name: CruiseName, dark: boolean) => (name.replace('-night', '') + (dark ? '-night' : '')) as CruiseName
