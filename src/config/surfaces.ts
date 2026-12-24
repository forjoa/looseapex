// Surfaces are multipliers on the car, never replacements for it.
// Each wheel reads the surface under its own contact point.

export interface Surface {
  name: string
  /** Friction limit (mu) of the tyre on this surface. */
  grip: number
  /** How quickly side force builds with slip. Low = vague, sliding feel. */
  lateralStiffness: number
  /** Rolling resistance as a fraction of wheel load. */
  rolling: number
  /** Scales drift angles: loose surfaces slide wider. */
  driftAngle: number
  /** Height of the high-frequency roughness, metres. */
  roughness: number
}

export const SURFACE_IDS = ['asphalt', 'dirt', 'snow', 'gravel', 'grass', 'deepSnow'] as const
export type SurfaceId = (typeof SURFACE_IDS)[number]

export const surfaces: Record<SurfaceId, Surface> = {
  asphalt: { name: 'asphalt', grip: 1.25, lateralStiffness: 0.75, rolling: 0.012, driftAngle: 0.8, roughness: 0 },
  dirt: { name: 'dirt', grip: 0.86, lateralStiffness: 0.24, rolling: 0.03, driftAngle: 1.0, roughness: 0.014 },
  snow: { name: 'snow', grip: 0.6, lateralStiffness: 0.13, rolling: 0.035, driftAngle: 1.18, roughness: 0.005 },
  // Off the road.
  gravel: { name: 'gravel', grip: 0.82, lateralStiffness: 0.2, rolling: 0.06, driftAngle: 1.0, roughness: 0.02 },
  grass: { name: 'grass', grip: 0.78, lateralStiffness: 0.2, rolling: 0.075, driftAngle: 1.0, roughness: 0.03 },
  deepSnow: { name: 'deep snow', grip: 0.56, lateralStiffness: 0.12, rolling: 0.11, driftAngle: 1.1, roughness: 0.015 },
}
