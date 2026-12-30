const KEY = 'looseapex:legs'
/** Seconds on the grass in one run until a car has had enough of its wheels. */
export const GRAZE = 12

interface Kept {
  /** Somebody grazed long enough, once. */
  got?: boolean
  /** Always on, chosen in the garage. */
  on?: boolean
}
const load = (): Kept => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}
const save = (k: Kept) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(k))
  } catch {
    // Private mode: they stay for this page.
  }
}
/** The consolation prize for whoever cannot stay on the road. Only looks: the car drives as before. */
export const legs = {
  get got() {
    return !!load().got
  },
  get on() {
    const k = load()
    return !!k.got && !!k.on
  },
  /** Says whether they are new. */
  earn() {
    const k = load()
    if (k.got) return false
    save({ ...k, got: true })
    return true
  },
  wear(on: boolean) {
    save({ ...load(), on })
  },
}
