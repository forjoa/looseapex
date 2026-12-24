import type { CarConfig } from '../config/car.ts'
import { cars } from '../config/cars.ts'
import { changeable, stageIn } from '../config/stages.ts'
import { weathers, type Weather } from '../config/weather.ts'
import { loadDays, streak } from '../days.ts'
import type { Place } from '../route.ts'
import type { Settings } from '../settings.ts'
import { dailyStage, today } from '../sim/daily.ts'
import { bestRun } from '../sim/ghost.ts'
import { formatRun } from './hud.ts'

export interface Choice {
  place: Place
  car: string
  weather: Weather
}

const cards: [Place, string, string][] = [
  ['highway', 'Highway', 'Weave through traffic. One life.'],
  ['daily', 'Today', 'A new stage every day'],
  ['pass', 'Pass', 'Asphalt, dirt and snow'],
  ['coast', 'Coast', 'Fast road by the sea'],
  ['forest', 'Forest', 'Narrow, muddy, misty'],
  ['mesa', 'Mesa', 'Open desert, any line'],
  ['bowl', 'Bowl', 'Drift for points'],
]
const about: Record<string, string> = {
  crossover: 'Grips on anything',
  boxer: 'Planted and calm',
  hatch: 'Light and quick to turn',
  coupe: 'Loves a slide',
  truck: 'Heavy, soft, goes anywhere',
  bike: 'Two wheels. Good luck.',
}
const title = (s: string) => s.replace(/^the /, '').replace(/^./, (l) => l.toUpperCase())
const arrow = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`

/** The front page: what to drive, in what, and a big button. */
export class Home {
  choice: Choice
  private root = document.createElement('main')
  private settings: Settings
  private onCar: (cfg: CarConfig) => void
  private onChange: () => void

  constructor(parent: HTMLElement, choice: Choice, settings: Settings, actions: { play(c: Choice): void; car(cfg: CarConfig): void; change(): void }) {
    this.choice = choice
    this.settings = settings
    this.onCar = actions.car
    this.onChange = actions.change
    this.root.className = 'home'
    this.root.innerHTML = `
      <header><h1>looseapex</h1><p>Pick a road. Drive it better than last time.</p></header>
      <div class="cards" role="group" aria-label="What to drive">${cards.map(([id, name, line]) => `
        <button data-place="${id}" style="background-image:url(./cards/${id}.jpg)"><b>${name}</b><span>${line}</span><em></em></button>`).join('')}
      </div>
      <div class="garage">
        <div class="car" role="group" aria-label="Car">
          <button data-turn="-1" aria-label="Previous car">${arrow('M15 5l-7 7 7 7')}</button>
          <p aria-live="polite"><b></b><span></span></p>
          <button data-turn="1" aria-label="Next car">${arrow('M9 5l7 7-7 7')}</button>
        </div>
        <div class="choices">
          <div class="picker" role="group" aria-label="View"><button data-inside="1">First person</button><button data-inside="">Behind</button></div>
          <div class="picker sky" role="group" aria-label="Weather">${weathers.map((w) => `<button data-sky="${w}">${title(w)}</button>`).join('')}</div>
        </div>
        <button class="play">Play</button>
      </div>`
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      const { place, turn, inside, sky } = b.dataset
      if (b.classList.contains('play')) actions.play(this.choice)
      // A second tap on the chosen card means go.
      else if (place && place === this.choice.place && e.detail > 1) actions.play(this.choice)
      else if (place) this.pick(place as Place)
      else if (turn) this.turnCar(Number(turn))
      else if (sky) this.set({ weather: sky as Weather })
      else if (inside !== undefined) this.look(!!inside)
    })
    this.draw()
  }

  private get group() {
    return this.choice.place === 'highway' ? 'highway' : 'stages'
  }
  private look(inside: boolean) {
    this.settings.inside[this.group] = inside
    this.onChange()
    this.draw()
  }
  private pick(place: Place) {
    this.set({ place })
  }
  private set(c: Partial<Choice>) {
    this.choice = { ...this.choice, ...c }
    this.draw()
  }
  turnCar(by: number) {
    const ids = Object.keys(cars)
    const car = ids[(ids.indexOf(this.choice.car) + by + ids.length) % ids.length]
    this.set({ car })
    this.onCar(Object.values(cars).find((c) => c.id === car)!)
  }
  turnPlace(by: number) {
    const i = cards.findIndex(([id]) => id === this.choice.place)
    this.pick(cards[(i + by + cards.length) % cards.length][0])
  }

  private draw() {
    const { place, car, weather } = this.choice
    const { root } = this
    const n = streak(loadDays())
    for (const b of root.querySelectorAll<HTMLElement>('[data-place]')) {
      const id = b.dataset.place as Place
      b.setAttribute('aria-pressed', String(id === place))
      const best = bestRun(id === 'daily' ? dailyStage(today()) : stageIn(id, changeable.includes(id) ? weather : 'dry'), car)
      b.querySelector('em')!.textContent = best ? formatRun(best) : id === 'daily' && n > 1 ? `${n} days in a row` : ''
    }
    const cfg = Object.values(cars).find((c) => c.id === car)!
    root.querySelector('.car b')!.textContent = title(cfg.name)
    root.querySelector('.car span')!.textContent = about[car] ?? ''
    root.querySelector<HTMLElement>('.sky')!.hidden = !changeable.includes(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-sky]')) b.setAttribute('aria-pressed', String(b.dataset.sky === weather))
    for (const b of root.querySelectorAll<HTMLElement>('[data-inside]')) b.setAttribute('aria-pressed', String(!!b.dataset.inside === this.settings.inside[this.group]))
  }

  close() {
    this.root.remove()
  }
}
