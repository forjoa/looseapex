export type QualityChoice = 'auto' | 'low' | 'medium' | 'high'
export interface Settings {
  volume: number
  quality: QualityChoice
  ghost: boolean
  notes: boolean
}
const KEY = 'looseapex:settings'
const defaults: Settings = { volume: 0.8, quality: 'auto', ghost: true, notes: true }

export function loadSettings(): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { ...defaults }
  }
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Private mode: settings last for this visit only.
  }
}
