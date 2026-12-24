import type { QualityChoice } from '../settings.ts'
import type { View } from './view.ts'

type Tier = 'low' | 'medium' | 'high'
const TIERS: Tier[] = ['low', 'medium', 'high']
const tiers: Record<Tier, { pixelRatio: number; shadow: number; distance: number; particles: number }> = {
  low: { pixelRatio: 1, shadow: 0, distance: 300, particles: 0.45 },
  medium: { pixelRatio: 1.25, shadow: 512, distance: 390, particles: 0.75 },
  high: { pixelRatio: 2, shadow: 1024, distance: 480, particles: 1 },
}

const MIN_SCALE = 0.6
/** Frame budget, ms: 60 fps with a little slack for timer noise. */
const SLOW = 18.4
const FINE = 17.4
const WINDOW = 40

/** First guess from what the browser tells us; the frame clock corrects it within seconds. */
function guess(renderer: string): Tier {
  const mobile = matchMedia('(pointer: coarse)').matches
  const weak = /swiftshader|llvmpipe|software|mali-[t4]|mali-g[357][12]\b|adreno \(tm\) [3-5]|powervr|hd graphics [2-5]\d{3}\b|hd graphics$|videocore/i
  if (weak.test(renderer) || (navigator.hardwareConcurrency ?? 4) <= 2) return 'low'
  return mobile ? 'medium' : 'high'
}

/**
 * Keeps the frame rate by giving up pixels first (render scale 1.0 to 0.6), then a whole
 * tier (shadows, draw distance, particle count). Physics never notices any of it.
 */
export class Quality {
  scale = 1
  tier: Tier
  /** Average frame time over the last window, ms. */
  frameMs = 16.7
  private auto = true
  private view: View
  private sum = 0
  private frames = 0
  private calm = 0
  /** Raising the scale again is retried less and less often after it fails. */
  private patience = 6
  private raisedAt = -1
  private beforeDrop = 0
  private futile = false
  private guessed: Tier

  constructor(view: View, choice: QualityChoice) {
    this.view = view
    const gl = view.renderer.getContext()
    // Firefox names the GPU directly; the others hide it behind an extension.
    let name = String(gl.getParameter(gl.RENDERER))
    if (/^webkit/i.test(name)) {
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    }
    this.guessed = guess(name)
    this.tier = this.guessed
    this.set(choice)
  }

  set(choice: QualityChoice) {
    this.auto = choice === 'auto'
    this.tier = choice === 'auto' ? this.guessed : choice
    this.scale = 1
    this.futile = false
    this.patience = 6
    this.beforeDrop = 0
    this.apply()
  }

  apply() {
    const t = tiers[this.tier]
    const { view } = this
    view.drawDistance = t.distance
    view.particles.density = t.particles
    view.setShadows(t.shadow)
    view.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, t.pixelRatio) * this.scale)
    this.sum = this.frames = this.calm = 0
  }

  /** Feed the real time between frames, ms. */
  frame(ms: number) {
    // Tab switches and one-off hitches say nothing about the device.
    if (ms > 120) return
    this.sum += ms
    if (++this.frames < WINDOW) return
    this.frameMs = this.sum / this.frames
    this.sum = this.frames = 0
    if (this.futile) return

    if (this.frameMs > SLOW) {
      this.calm = 0
      if (this.raisedAt >= 0) this.patience = Math.min(this.patience * 2, 120)
      this.raisedAt = -1
      this.lower()
    } else if (this.frameMs < FINE && this.scale < 1) {
      if (this.raisedAt >= 0 && ++this.raisedAt > 4) this.raisedAt = -1
      if (++this.calm * WINDOW * 0.0167 > this.patience) {
        this.calm = 0
        this.raisedAt = 0
        this.scale = Math.min(1, this.scale + 0.1)
        this.apply()
      }
    } else if (this.frameMs < FINE) this.beforeDrop = 0
  }

  private lower() {
    if (!this.beforeDrop) this.beforeDrop = this.frameMs
    if (this.scale > MIN_SCALE + 0.01) {
      // Fill cost follows the square of the scale, so aim straight for the budget.
      const wanted = this.scale * Math.sqrt(16.7 / this.frameMs)
      this.scale = Math.max(MIN_SCALE, Math.min(this.scale - 0.1, Math.round(wanted * 20) / 20))
    } else if (this.auto && this.tier !== 'low') {
      this.tier = TIERS[TIERS.indexOf(this.tier) - 1]
    } else if (this.frameMs > this.beforeDrop * 0.92) {
      // Nothing helped: a 30 Hz display or battery saver, not a slow GPU. Give the pixels back.
      this.futile = true
      this.scale = 1
    } else return
    this.apply()
  }
}
