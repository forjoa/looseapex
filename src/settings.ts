export type QualityChoice = 'auto' | 'low' | 'medium' | 'high'
export type LookChoice = 'cozy' | 'classic'
export interface Settings {
  volume: number
  /** On top of the volume: the engine, and everything else but the music. */
  engine: number
  effects: number
  quality: QualityChoice
  /** Warm light and the sun in the paint, or as it was before v4.25. */
  look: LookChoice
  ghost: boolean
  notes: boolean
  /** The game's own music, 0..1. */
  tune: number
  /** The driver changes gear. */
  manual: boolean
  /** First person or from behind, remembered apart for the highway and for the stages. */
  inside: { highway: boolean; stages: boolean; cruise: boolean }
  /** How much the car makes way for the music, 0..1, the weather, the last playlist, and whether music comes from somewhere else. */
  cruise: { quiet: number; rain: boolean; list: string; own: boolean }
  /** Whether the picture of a playlist is on screen, or only its buttons. */
  video: boolean
  /** Visits and runs are added up, without a name. See docs/analytics.md. */
  counted: boolean
}
const KEY = 'looseapex:settings'
const defaults: Settings = { volume: 0.8, engine: 1, effects: 1, quality: 'auto', look: 'cozy', ghost: true, notes: true, tune: 0.55, manual: false, inside: { highway: true, stages: false, cruise: true }, cruise: { quiet: 0.5, rain: false, list: '', own: false }, video: true, counted: true }

export function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    // It used to be a switch, and for the highway only.
    if (s.music === false) s.tune ??= 0
    delete s.music
    return { ...defaults, ...s, inside: { ...defaults.inside, ...s.inside }, cruise: { ...defaults.cruise, ...s.cruise } }
  } catch {
    return structuredClone(defaults)
  }
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Private mode: settings last for this visit only.
  }
}
