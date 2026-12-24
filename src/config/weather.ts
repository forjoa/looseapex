import type { Section, StageConfig } from './stage.ts'
import type { SurfaceId } from './surfaces.ts'

/** Weather is another version of a stage: other ground, other light, a board of its own. */
export const weathers = ['dry', 'rain', 'snow'] as const
export type Weather = (typeof weathers)[number]
export const isWeather = (w: string | null): w is Weather => weathers.includes(w as Weather)

/** What the sky does to the road. The rest of the ground follows in Terrain. */
const turns: Record<Exclude<Weather, 'dry'>, Partial<Record<SurfaceId, Section['surface']>>> = {
  // High up, where there is snow already, it does not melt for a shower.
  rain: { asphalt: 'wet', dirt: 'wetDirt' },
  snow: { asphalt: 'snow', dirt: 'snow', mud: 'snow' },
}

export function inWeather(stage: StageConfig, weather: Weather): StageConfig {
  if (weather === 'dry') return stage
  return {
    ...stage,
    // The daily stage is one a day whatever the sky does: it keeps its name and its board.
    id: stage.id.startsWith('day-') ? stage.id : `${stage.id}-${weather}`,
    name: `${stage.name} in the ${weather}`,
    title: stage.name,
    weather,
    mood: weather === 'rain' ? 'rain' : 'snowfall',
    sections: stage.sections.map((s) => ({ ...s, surface: turns[weather][s.surface] ?? s.surface })),
  }
}
