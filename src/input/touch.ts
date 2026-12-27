import { clamp } from '../sim/util.ts'
import type { Controls } from './controls.ts'

/** Pixels of thumb travel for full lock. */
const TRAVEL = 62

/**
 * Left thumb: put it down anywhere on the left and slide, the spot you touched is centre.
 * Right thumb: pads you can roll between without lifting. DRIFT keeps the throttle on, so
 * one thumb is enough to start and hold a slide.
 */
export class TouchInput {
  readonly root: HTMLElement
  used = false
  private steerId = -1
  private originX = 0
  private steer = 0
  private pads = new Map<number, string>()
  private stick: HTMLElement
  private knob: HTMLElement

  constructor(parent: HTMLElement, onFirst: () => void, onShift: (by: 1 | -1) => void) {
    this.root = document.createElement('div')
    this.root.className = 'touch'
    this.root.innerHTML = `
      <div class="steer-zone"><div class="stick"><i></i></div></div>
      <div class="shifter"><button data-shift="-1">−<span class="sr">gear down</span></button><button data-shift="1">+<span class="sr">gear up</span></button></div>
      <div class="pads">
        <div class="pad drift" data-pad="drift">drift</div>
        <div class="pad brake" data-pad="brake">brake</div>
        <div class="pad gas" data-pad="gas">gas</div>
      </div>`
    parent.append(this.root)
    this.stick = this.root.querySelector('.stick')!
    this.knob = this.root.querySelector('.stick i')!

    for (const b of this.root.querySelectorAll<HTMLElement>('[data-shift]')) b.addEventListener('pointerdown', () => onShift(b.dataset.shift === '1' ? 1 : -1))

    const zone = this.root.querySelector<HTMLElement>('.steer-zone')!
    zone.addEventListener('pointerdown', (e) => {
      if (this.steerId >= 0) return
      this.steerId = e.pointerId
      this.originX = e.clientX
      this.stick.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
      this.stick.classList.add('on')
      this.moveSteer(e.clientX)
    })
    const pads = this.root.querySelector<HTMLElement>('.pads')!
    pads.addEventListener('pointerdown', (e) => {
      // Touch pointers are captured by the element they land on; release to roll between pads.
      ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
      this.press(e)
    })
    addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return
      if (!this.used) {
        this.used = true
        onFirst()
      }
    }, { capture: true })
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.steerId) this.moveSteer(e.clientX)
      else if (this.pads.has(e.pointerId)) this.press(e)
    })
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.steerId) {
        this.steerId = -1
        this.steer = 0
        this.stick.classList.remove('on')
      }
      if (this.pads.delete(e.pointerId)) this.paint()
    }
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
  }

  private moveSteer(x: number) {
    const dx = clamp(x - this.originX, -TRAVEL, TRAVEL)
    // Drag past the end and the centre follows, so reversing direction is immediate.
    if (Math.abs(x - this.originX) > TRAVEL) this.originX = x - dx
    this.knob.style.transform = `translateX(${dx}px)`
    this.steer = -Math.sign(dx) * (Math.abs(dx) / TRAVEL) ** 1.35
  }

  private press(e: PointerEvent) {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-pad]')
    // Sliding off every pad keeps the last one: thumbs drift, intent does not.
    if (hit) this.pads.set(e.pointerId, hit.dataset.pad!)
    this.paint()
  }

  private paint() {
    const on = new Set(this.pads.values())
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-pad]')) el.classList.toggle('on', on.has(el.dataset.pad!))
  }

  /** On the highway the gas looks after itself and the big pad is the boost. */
  boosts = false

  release() {
    this.pads.clear()
    this.steerId = -1
    this.steer = 0
    this.stick.classList.remove('on')
    this.paint()
  }

  get active() {
    return this.steerId >= 0 || this.pads.size > 0
  }

  read(): Controls {
    const on = new Set(this.pads.values())
    if (this.boosts) return { steer: this.steer, throttle: on.has('brake') ? 0 : 1, brake: on.has('brake') ? 1 : 0, handbrake: on.has('gas') || on.has('drift'), digital: false }
    return {
      steer: this.steer,
      throttle: on.has('gas') || on.has('drift') ? 1 : 0,
      brake: on.has('brake') ? 1 : 0,
      handbrake: on.has('drift'),
      digital: false,
    }
  }
}
