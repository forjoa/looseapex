export type Tier = 'minimal' | 'low' | 'medium' | 'high'
export const TIERS: Tier[] = ['minimal', 'low', 'medium', 'high']

export const MIN_SCALE = 0.5
/** Frame budget, ms: 60 fps with a little slack for timer noise. */
const BUDGET = 16.7
const SLOW = 18.4
const FINE = 17.4
/** A verdict needs this many frames, or this much time on a machine too slow to draw them. */
const FRAMES = 40
const TIME = 700

/**
 * Decides how much to draw from nothing but the time between frames. Gives up pixels first,
 * then a whole tier; far over budget it does both at once. No DOM in here, so it can be tested.
 */
export class Governor {
  tier: Tier
  scale = 1
  /** Typical frame time over the last window, ms. */
  frameMs = BUDGET
  /** Seconds without having to give anything up. */
  steady = 0
  private start: Tier
  private auto: boolean
  private window: number[] = []
  private time = 0
  private hitches = 0
  private calm = 0
  /** Raising the scale again is retried less and less often after it fails. */
  private patience = 6
  private raisedAt = -1
  private beforeDrop = 0
  /** Set when nothing helped: the frame time to live with. */
  private futile = 0
  /** Giving everything back was tried and made it worse: it is a slow GPU after all. */
  private proven = false

  constructor(tier: Tier, auto: boolean, scale = 1) {
    this.tier = this.start = tier
    this.auto = auto
    this.scale = scale
  }

  /** Forget the frames measured so far, e.g. after a resize. */
  reset() {
    this.window = []
    this.time = this.calm = 0
  }

  /** Feed the real time between frames, ms. True when tier or scale changed. */
  frame(ms: number): boolean {
    // One long gap is a tab switch or a hiccup. Several in a row are a machine that is drowning.
    if (ms > 120 && ++this.hitches < 3) return false
    if (ms <= 120) this.hitches = 0
    // Back from another tab or from sleep.
    if (ms > 2000) return false
    this.window.push(ms)
    this.time += ms
    if (this.window.length < FRAMES && (this.time < TIME || this.window.length < 5)) return false

    // Leave out the slowest few: a hiccup says nothing about the pixels.
    const w = this.window.sort((a, b) => a - b)
    const n = Math.ceil(w.length * 0.92)
    this.frameMs = w.slice(0, n).reduce((a, b) => a + b, 0) / n
    const seconds = this.time / 1000
    this.window = []
    this.time = 0

    if (this.futile) {
      if (this.frameMs < this.futile * 1.25) return false
      this.futile = this.beforeDrop = 0
      this.proven = true
    }
    if (this.frameMs > SLOW) {
      this.calm = this.steady = 0
      if (this.raisedAt >= 0) this.patience = Math.min(this.patience * 2, 120)
      this.raisedAt = -1
      return this.lower()
    }
    this.steady += seconds
    if (this.frameMs > FINE) return false
    if (this.scale >= 1) {
      this.beforeDrop = 0
      return false
    }
    if (this.raisedAt >= 0 && ++this.raisedAt > 4) this.raisedAt = -1
    this.calm += seconds
    if (this.calm <= this.patience) return false
    this.calm = this.raisedAt = 0
    this.scale = Math.min(1, this.scale + 0.1)
    return true
  }

  private lower() {
    if (!this.beforeDrop) this.beforeDrop = this.frameMs
    const canDrop = this.auto && this.tier !== 'minimal'
    const canShrink = this.scale > MIN_SCALE + 0.01
    if (!canDrop && !canShrink) {
      if (this.proven || this.frameMs <= this.beforeDrop * 0.92) return false
      // Nothing helped: a 30 Hz display or battery saver, not a slow GPU. Give it all back.
      this.futile = this.frameMs
      this.scale = 1
      if (this.auto) this.tier = this.start
      return true
    }
    const far = this.frameMs > 2 * BUDGET
    if (canDrop && (far || !canShrink || this.scale < 0.71)) this.tier = TIERS[TIERS.indexOf(this.tier) - 1]
    // Fill cost follows the square of the scale, so aim straight for the budget.
    if (canShrink) this.scale = Math.max(MIN_SCALE, Math.min(this.scale - 0.1, Math.round(this.scale * Math.sqrt(BUDGET / this.frameMs) * 20) / 20))
    return true
  }
}

/** First guess from the name of the GPU; the frame clock corrects it within seconds. */
export function guessTier(gpu: string, mobile: boolean, cores: number): Tier {
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'minimal'
  const weak = /mali-[t4]|mali-g[357][12]\b|adreno \(tm\) [3-5]|powervr|videocore|hd graphics [2-5]\d{3}\b|hd graphics (4|5)0\d\b|uhd graphics 60\d\b|gma |hd graphics(?! *p?\d)(?=[ ,)]|$)/i
  // "UHD Graphics" without a number is a recent, decent chip.
  if ((weak.test(gpu) && !/uhd graphics(?! *\d)/i.test(gpu)) || cores <= 2) return 'low'
  const modest = /hd graphics (p?[56][1-6]\d)\b|radeon\(?t?m?\)? r[2-5]\b/i
  return mobile || modest.test(gpu) ? 'medium' : 'high'
}
