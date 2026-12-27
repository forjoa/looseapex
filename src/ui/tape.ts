import type { Settings } from '../settings.ts'
import { listIn, Radio } from './radio.ts'

interface Actions {
  quiet(): void
  rain(on: boolean): void
  light(night: boolean): void
  list(): void
  drive(): void
}

/** What a cruise opens with: your music, how quiet the car is under it, and the light. */
export class Tape {
  private root = document.createElement('section')
  private set: Settings['cruise']
  private night: boolean
  readonly radio: Radio

  constructor(parent: HTMLElement, set: Settings['cruise'], night: boolean, actions: Actions) {
    this.set = set
    this.night = night
    this.root.className = 'panel tape'
    this.root.hidden = true
    this.root.innerHTML = `
      <h2 lang="es">pon tu playlist favorita</h2>
      <p class="note">Put your favourite playlist on, in whatever app you use. The car stays quiet under it.</p>
      <label>Quiet car <input type="range" min="0" max="1" step="0.05" value="${set.quiet}" data-quiet /></label>
      <div class="pickers">
        <div class="picker" role="group" aria-label="Light"><button data-night="">Golden hour</button><button data-night="1">Night</button></div>
        <div class="picker" role="group" aria-label="Weather"><button data-rain="">Clear</button><button data-rain="1">Soft rain</button></div>
      </div>
      <button class="main">Drive</button>
      <form><label>Or play it here <input data-list placeholder="link to a YouTube playlist" autocomplete="off" spellcheck="false" /></label><button class="second">Play</button></form>
      <p class="fine" role="status">Their player, their ads. What may not play here is skipped.</p>`
    parent.append(this.root)
    this.radio = new Radio(parent, (text) => (this.root.querySelector('.fine')!.textContent = text))
    const field = this.root.querySelector<HTMLInputElement>('[data-list]')!
    if (set.list) field.value = `youtube.com/playlist?list=${set.list}`
    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement
      if (t.dataset.quiet === undefined) return
      set.quiet = Number(t.value)
      actions.quiet()
    })
    this.root.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault()
      const id = listIn(field.value)
      if (!id) return void (this.root.querySelector('.fine')!.textContent = 'That link has no playlist in it.')
      set.list = id
      actions.list()
      this.radio.play(id)
      actions.drive()
    })
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      if (b.dataset.rain !== undefined) actions.rain(!!b.dataset.rain)
      else if (b.dataset.night !== undefined) {
        if (!!b.dataset.night !== night) actions.light(!night)
      } else if (b.classList.contains('main')) actions.drive()
    })
    this.draw()
  }

  draw() {
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-rain]')) b.setAttribute('aria-pressed', String(!!b.dataset.rain === this.set.rain))
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-night]')) b.setAttribute('aria-pressed', String(!!b.dataset.night === this.night))
  }
  get isOpen() {
    return !this.root.hidden
  }
  open(on: boolean) {
    this.root.hidden = !on
    if (!on) (document.activeElement as HTMLElement | null)?.blur()
  }
}
