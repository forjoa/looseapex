export interface Paint {
  id: string
  name: string
  /** null keeps the colour the car came with. */
  color: string | null
  /** Highway goals reached, or days driven in a row. */
  goals?: number
  days?: number
  /** Or bought: the id in the catalogue. */
  item?: string
}
/** Earned by driving, or bought with points. Only a colour: a painted car is not a faster one. */
export const paints: readonly Paint[] = [
  { id: 'factory', name: 'factory', color: null },
  // The crossover came in this until v3.3.0, and somebody missed it.
  { id: 'red', name: 'original red', color: '#e4471f' },
  { id: 'midnight', name: 'midnight', color: '#22356b', goals: 2 },
  { id: 'mint', name: 'mint', color: '#79d2ab', goals: 5 },
  { id: 'rose', name: 'rose', color: '#e5608f', goals: 8 },
  { id: 'graphite', name: 'graphite', color: '#4a4d57', goals: 11 },
  { id: 'lemon', name: 'lemon', color: '#ecd22f', goals: 14 },
  { id: 'glacier', name: 'glacier', color: '#9fd3ee', goals: 17 },
  { id: 'gold', name: 'gold', color: '#c8952a', goals: 21 },
  { id: 'cherry', name: 'cherry', color: '#ad1230', days: 3 },
  { id: 'racing', name: 'racing green', color: '#17573a', days: 7 },
  { id: 'violet', name: 'violet', color: '#8c4fe6', days: 14 },
  { id: 'onyx', name: 'onyx', color: '#17171c', days: 30 },
  { id: 'tangerine', name: 'tangerine', color: '#ff8a1e', item: 'paint-tangerine' },
  { id: 'sky', name: 'sky', color: '#4aa8e8', item: 'paint-sky' },
  { id: 'sand', name: 'sand', color: '#d8bd8c', item: 'paint-sand' },
  { id: 'lilac', name: 'lilac', color: '#b9a0e6', item: 'paint-lilac' },
  { id: 'petrol', name: 'petrol', color: '#0f6673', item: 'paint-petrol' },
  { id: 'lime', name: 'lime', color: '#a5d61c', item: 'paint-lime' },
  { id: 'burgundy', name: 'burgundy', color: '#5c1027', item: 'paint-burgundy' },
  { id: 'electric', name: 'electric', color: '#1f3dff', item: 'paint-electric' },
  { id: 'flamingo', name: 'flamingo', color: '#ff3d9a', item: 'paint-flamingo' },
  { id: 'copper', name: 'copper', color: '#a8532a', item: 'paint-copper' },
]
export const paintById = (id: string | null | undefined) => paints.find((p) => p.id === id) ?? paints[0]
export const earned = (p: Paint, goals: number, days: number) => !p.item && goals >= (p.goals ?? 0) && days >= (p.days ?? 0)
/** Bought or earned: this player's to use. */
export const has = (p: Paint, goals: number, days: number, wallet: { owns(id: string): boolean }) => (p.item ? wallet.owns(p.item) : earned(p, goals, days))
export const howTo = (p: Paint) => (p.goals ? `${p.goals} goals` : p.days ? `${p.days}-day streak` : 'always yours')

const CHOICE = 'looseapex:paint'
const SEEN = 'looseapex:paints'

const load = <T>(key: string, otherwise: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return v && typeof v === 'object' && Array.isArray(v) === Array.isArray(otherwise) ? v : otherwise
  } catch {
    return otherwise
  }
}
const save = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // Private mode: it lasts for this page.
  }
}

/** Every car wears its own colour. */
export const paintOf = (car: string) => paintById(load<Record<string, string>>(CHOICE, {})[car])
export const choosePaint = (car: string, id: string) => save(CHOICE, { ...load<Record<string, string>>(CHOICE, {}), [car]: id })

/** Names of the paints that have been earned since the last time somebody asked. */
export function newPaints(goals: number, days: number) {
  const seen = load<string[]>(SEEN, ['factory', 'red'])
  const fresh = paints.filter((p) => earned(p, goals, days) && !seen.includes(p.id))
  if (fresh.length) save(SEEN, [...seen, ...fresh.map((p) => p.id)])
  return fresh.map((p) => p.name)
}
