import type { QualityChoice } from '../settings.ts'
import { Governor, guessTier, TIERS, type Tier } from './governor.ts'
import { groundDetail } from './ground-detail.ts'
import type { View } from './view.ts'

const tiers: Record<Tier, { pixelRatio: number; shadow: number; distance: number; particles: number }> = {
  minimal: { pixelRatio: 1, shadow: 0, distance: 220, particles: 0.3 },
  low: { pixelRatio: 1, shadow: 0, distance: 300, particles: 0.45 },
  medium: { pixelRatio: 1.25, shadow: 512, distance: 390, particles: 0.75 },
  high: { pixelRatio: 2, shadow: 1024, distance: 480, particles: 1 },
}

const KEY = 'looseapex:tier'
/** What this machine settled on, days it stays valid. Drivers and batteries change. */
const DAYS = 14
interface Known { tier: Tier; scale: number; at: number }

function recall(): Known | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Known | null
    return k && TIERS.includes(k.tier) && k.scale >= 0.5 && k.scale <= 1 && Date.now() - k.at < DAYS * 864e5 ? k : null
  } catch {
    return null
  }
}

function gpuName() {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return ''
  // Firefox names the GPU directly; the others hide it behind an extension.
  let name = String(gl.getParameter(gl.RENDERER))
  if (/^webkit/i.test(name)) {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}

/** Where to begin: what this machine settled on last time, or else a guess. */
export function firstTier(choice: QualityChoice): { tier: Tier; scale: number } {
  if (choice !== 'auto') return { tier: choice, scale: 1 }
  return recall() ?? { tier: guessTier(gpuName(), matchMedia('(pointer: coarse)').matches, navigator.hardwareConcurrency ?? 4), scale: 1 }
}

/** Applies what the governor decides to the picture. Physics never notices any of it. */
export class Quality {
  private governor: Governor
  private auto: boolean
  private view: View
  private kept = false

  constructor(view: View, choice: QualityChoice, first: { tier: Tier; scale: number }) {
    this.view = view
    this.auto = choice === 'auto'
    this.governor = new Governor(first.tier, this.auto, first.scale)
    this.apply()
  }

  get tier() {
    return this.governor.tier
  }
  get scale() {
    return this.governor.scale
  }
  get frameMs() {
    return this.governor.frameMs
  }

  set(choice: QualityChoice) {
    this.auto = choice === 'auto'
    const { tier, scale } = firstTier(choice)
    this.governor = new Governor(tier, this.auto, scale)
    this.apply()
  }

  apply() {
    const t = tiers[this.tier]
    const { view } = this
    view.drawDistance = t.distance
    view.particles.density = t.particles
    groundDetail.value = this.tier === 'minimal' ? 0.35 : this.tier === 'low' ? 0.6 : 1
    view.setShadows(t.shadow)
    view.car.lacquer = t.shadow > 0
    view.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, t.pixelRatio) * this.scale)
    this.governor.reset()
  }

  /** Feed the real time between frames, ms. */
  frame(ms: number) {
    if (this.governor.frame(ms)) {
      this.kept = false
      this.apply()
    } else if (this.auto && !this.kept && this.governor.steady > 15) {
      this.kept = true
      // The clock keeps running from the first time, or one bad day would last for ever.
      const old = recall()
      const at = old?.tier === this.tier ? old.at : Date.now()
      try {
        localStorage.setItem(KEY, JSON.stringify({ tier: this.tier, scale: this.scale, at } satisfies Known))
      } catch {
        // Private mode: worked out again next time.
      }
    }
  }
}
