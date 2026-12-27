export type QualityChoice = 'auto' | 'low' | 'medium' | 'high'
export interface Settings {
  volume: number
  /** On top of the volume: the engine, and everything else but the music. */
  engine: number
  effects: number
  quality: QualityChoice
  ghost: boolean
  notes: boolean
  music: boolean
  /** The driver changes gear. */
  manual: boolean
  /** First person or from behind, remembered apart for the highway and for the stages. */
  inside: { highway: boolean; stages: boolean }
}
const KEY = 'looseapex:settings'
const defaults: Settings = { volume: 0.8, engine: 1, effects: 1, quality: 'auto', ghost: true, notes: true, music: true, manual: false, inside: { highway: true, stages: false } }

export function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { ...defaults, ...s, inside: { ...defaults.inside, ...s.inside } }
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
