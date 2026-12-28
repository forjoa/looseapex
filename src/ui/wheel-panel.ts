import { nameOf, optional, STEPS, type Step, type WheelMap } from '../input/wheel.ts'
import type { GamepadInput } from '../input/gamepad.ts'

const ask: Record<Step, [string, string]> = {
  gas: ['Press the gas', 'All the way down, then let go.'],
  brake: ['Press the brake', 'All the way down, then let go.'],
  left: ['Turn left and hold', 'As far as you want to turn for full steering. It does not have to be the end.'],
  right: ['Now right, and hold', 'Just as far to the other side.'],
  handbrake: ['Handbrake and boost', 'Press the button, paddle or lever you want for it.'],
  respawn: ['Back to the last checkpoint', 'A button you will not hit by accident.'],
  place: ['Left paddle', 'One gear down, if you change them yourself. Between runs, the next road.'],
  car: ['Right paddle', 'One gear up. Between runs, the next car.'],
}

/** Setting up a steering wheel: one question at a time, then a place to try it and tune it. */
export class WheelPanel {
  private root: HTMLElement
  private pad: GamepadInput
  private bars: Record<string, HTMLElement> = {}
  private shown = ''
  private onClose: () => void

  constructor(parent: HTMLElement, pad: GamepadInput, onClose: () => void) {
    this.pad = pad
    this.onClose = onClose
    this.root = document.createElement('section')
    this.root.className = 'panel settings wheel'
    this.root.hidden = true
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-wheel]')?.dataset.wheel
      if (act === 'skip') pad.calibration?.skip()
      if (act === 'again') pad.calibrate()
      if (act === 'forget') pad.forget()
      if (act === 'close' || act === 'forget') this.close()
      else if (act) this.frame()
    })
    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement
      const m = pad.map
      if (!m || !t.dataset.tune) return
      if (t.dataset.tune === 'rumble' || t.dataset.tune === 'invert') m[t.dataset.tune] = t.checked
      else m[t.dataset.tune as 'lock' | 'dead' | 'curve' | 'sens' | 'pedal'] = Number(t.value)
      pad.keep()
    })
  }

  get isOpen() {
    return !this.root.hidden
  }

  open() {
    if (!this.pad.id) return
    if (!this.pad.map) this.pad.calibrate()
    this.shown = ''
    this.root.hidden = false
    this.frame()
  }

  close() {
    if (this.root.hidden) return
    this.pad.calibration = null
    this.root.hidden = true
    this.onClose()
  }

  /** Every frame while it is open. */
  frame() {
    if (this.root.hidden) return
    const { calibration, map, id } = this.pad
    if (!id) return this.close()
    const now = calibration?.step ?? (map ? 'tune' : '')
    if (!now) return this.close()
    if (now !== this.shown) {
      this.shown = now
      const name = document.createElement('p')
      name.className = 'note'
      name.textContent = nameOf(id)
      this.root.innerHTML = calibration?.step ? this.question(calibration.step) : this.tune(map!)
      this.root.querySelector('h2')!.after(name)
      this.bars = Object.fromEntries([...this.root.querySelectorAll<HTMLElement>('[data-bar]')].map((b) => [b.dataset.bar!, b]))
    }
    const c = this.pad.now
    if (!c || !this.bars.steer) return
    this.bars.steer.style.transform = `translateX(${(-c.steer * 50).toFixed(1)}%)`
    if (this.bars.raw) this.bars.raw.style.transform = `translateX(${(-this.pad.raw * 50).toFixed(1)}%)`
    this.bars.gas.style.transform = `scaleX(${c.throttle.toFixed(3)})`
    this.bars.brake.style.transform = `scaleX(${c.brake.toFixed(3)})`
  }

  private question(step: Step) {
    const [title, how] = ask[step]
    return `
      <h2>Steering wheel</h2>
      <p class="count-steps">${STEPS.indexOf(step) + 1} of ${STEPS.length}</p>
      <p class="ask" role="status">${title}</p>
      <p class="note">${how}</p>
      ${optional(step) ? '<button class="second" data-wheel="skip">Skip this one</button>' : ''}
      <button class="second" data-wheel="close">Cancel</button>`
  }

  private tune(m: WheelMap) {
    const slide = (label: string, key: 'lock' | 'dead' | 'curve' | 'sens' | 'pedal', min: number, max: number, step: number) =>
      `<label>${label} <input type="range" min="${min}" max="${max}" step="${step}" data-tune="${key}" value="${m[key] ?? 1}" /></label>`
    return `
      <h2>Steering wheel</h2>
      <div class="meter turn raw"><i data-bar="raw"></i><span>your hands</span></div>
      <div class="meter turn"><i data-bar="steer"></i><span>the car</span></div>
      <div class="meter"><i data-bar="gas"></i><span>gas</span></div>
      <div class="meter stop"><i data-bar="brake"></i><span>brake</span></div>
      ${slide('Steering sensitivity', 'sens', 0.5, 2, 0.05)}
      ${slide('Turn for full steering', 'lock', 0.3, 1, 0.05)}
      ${slide('Dead zone', 'dead', 0, 0.15, 0.01)}
      ${slide('Calm around the middle', 'curve', 1, 2.2, 0.1)}
      ${slide('Pedal sensitivity', 'pedal', 0.5, 2, 0.05)}
      <label>Steering backwards <input type="checkbox" data-tune="invert" ${m.invert ? 'checked' : ''} /></label>
      <label>Vibration <input type="checkbox" data-tune="rumble" ${m.rumble ? 'checked' : ''} /></label>
      <div class="row">
        <button class="second" data-wheel="again">Set up again</button>
        <button class="second" data-wheel="forget">Forget it</button>
      </div>
      <button class="main" data-wheel="close">Done</button>`
  }
}
