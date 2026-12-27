// Surfaces are multipliers on the car, never replacements for it.
// Each wheel reads the surface under its own contact point.

export interface Surface {
  name: string
  /** Friction limit (mu) of the tyre on this surface. */
  grip: number
  /** Slip angle (rad) at which a tyre holds best. Wide = vague, sliding feel, and time to react. */
  peak: number
  /** Share of the grip left when it only slides. Loose ground piles up beside the tyre: nothing is lost there. */
  slide: number
  /** Rolling resistance as a fraction of wheel load. */
  rolling: number
  /** Height of the high-frequency roughness, metres. */
  roughness: number
  /** Not a road: tyres made for this get their bonus here. */
  offroad?: boolean
}

/** Soft enough for a tyre to dig in. */
export const isLoose = (s: Surface) => s.slide > 0.95

export const SURFACE_IDS = ['asphalt', 'dirt', 'snow', 'gravel', 'grass', 'deepSnow', 'sand', 'rock', 'mud', 'wet', 'wetDirt'] as const
export type SurfaceId = (typeof SURFACE_IDS)[number]

export const surfaces: Record<SurfaceId, Surface> = {
  asphalt: { name: 'asphalt', grip: 1.25, peak: 0.13, slide: 0.9, rolling: 0.012, roughness: 0 },
  dirt: { name: 'dirt', grip: 0.86, peak: 0.16, slide: 1.0, rolling: 0.03, roughness: 0.014, offroad: true },
  snow: { name: 'snow', grip: 0.6, peak: 0.18, slide: 1.0, rolling: 0.035, roughness: 0.005 },
  // Off the road.
  gravel: { name: 'gravel', grip: 0.82, peak: 0.17, slide: 0.98, rolling: 0.06, roughness: 0.02, offroad: true },
  grass: { name: 'grass', grip: 0.78, peak: 0.17, slide: 0.96, rolling: 0.075, roughness: 0.03, offroad: true },
  deepSnow: { name: 'deep snow', grip: 0.56, peak: 0.2, slide: 1.0, rolling: 0.11, roughness: 0.015, offroad: true },
  // Where there is no road. Sand is slow and vague, rock grips and shakes.
  sand: { name: 'sand', grip: 0.7, peak: 0.18, slide: 1.0, rolling: 0.17, roughness: 0.008, offroad: true },
  rock: { name: 'rock', grip: 1.0, peak: 0.17, slide: 0.93, rolling: 0.04, roughness: 0.03, offroad: true },
  // Pulls at the wheels and lets go sideways.
  mud: { name: 'mud', grip: 0.64, peak: 0.19, slide: 0.98, rolling: 0.16, roughness: 0.012, offroad: true },
  // Rain. Asphalt lets go earlier and more gently; dirt turns to soap on top.
  wet: { name: 'wet asphalt', grip: 0.98, peak: 0.15, slide: 0.86, rolling: 0.015, roughness: 0 },
  wetDirt: { name: 'wet dirt', grip: 0.75, peak: 0.17, slide: 0.98, rolling: 0.045, roughness: 0.013, offroad: true },
}
