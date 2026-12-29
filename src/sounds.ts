/** Engines a car can borrow in the garage. Free, and only a sound: nothing about the car changes. */
export const sounds = [
  { id: 'own', name: 'Its own', line: 'The engine this car was recorded for' },
  { id: 'v8', name: 'V8', line: 'Eight cylinders that never hurry' },
  { id: 'electric', name: 'Electric', line: 'Motor, wind and tyres' },
] as const
export type SoundId = (typeof sounds)[number]['id']

const KEY = 'looseapex:sound'
const load = (): Record<string, unknown> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}
/** Every car keeps its own choice. */
export const soundOf = (car: string): SoundId => {
  const kept = load()
  return (Object.hasOwn(kept, car) && sounds.find((s) => s.id === kept[car])?.id) || 'own'
}
export function chooseSound(car: string, id: SoundId) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), [car]: id }))
  } catch {
    // Private mode: it lasts until the page is left.
  }
}
/** The recording to play for a car, or null for the one it came with. */
export const voiceFor = (car: string) => {
  const id = soundOf(car)
  return id === 'own' ? null : id
}
