import type { CarConfig } from '../config/car.ts'
import { cars } from '../config/cars.ts'
import { byNight, cruises, isCruise, type CruiseName } from '../config/cruises.ts'
import { changeable, circuits, isCircuit, stages } from '../config/stages.ts'
import { weathers, type Weather } from '../config/weather.ts'
import { loadDays, longestStreak, streak } from '../days.ts'
import { Feats } from '../feats.ts'
import { choosePaint, earned, howTo, paintOf, paints } from '../paints.ts'
import { stageAt, type Place } from '../route.ts'
import type { Settings } from '../settings.ts'
import { today } from '../sim/daily.ts'
import { bestRun } from '../sim/ghost.ts'
import { formatRun } from './hud.ts'

export interface Choice {
  place: Place
  car: string
  weather: Weather
}

const cards: [Place, string, string][] = [
  ['highway', 'Highway', 'Weave through traffic. One life.'],
  ['rush', 'Rush hour', 'New every day, same cars for all'],
  ['daily', 'Today', 'A new stage every day'],
  ['pass', 'Pass', 'Asphalt, dirt and snow'],
  ['coast', 'Coast', 'Fast road by the sea'],
  ['forest', 'Forest', 'Narrow, muddy, misty'],
  ['mesa', 'Mesa', 'Open desert, any line'],
  ['bowl', 'Bowl', 'Drift for points'],
  ['hills', 'Circuits', ''],
  ['cruise-coast', 'Cruise', ''],
]
const easy = ['cruise-coast', 'cruise-mountain', 'cruise-forest'] as const
const laps: Record<(typeof circuits)[number], string> = {
  hills: 'A blind crest, then the drop',
  proving: 'Flat, tight, all about the gas',
  ardennes: 'Seven fast kilometres',
  wood: 'Up, down and through the bowl',
  quarry: 'Asphalt, dirt and a jump',
}
const about: Record<string, string> = {
  crossover: 'White, tall, grips on anything',
  boxer: 'Gold wheels, big wing, stays calm',
  hatch: 'Costs little, turns quickly',
  coupe: 'Light, square, loves a slide',
  truck: 'Half a metre of legs, goes anywhere',
  bike: 'Leans, wheelies, whips. Good luck.',
}
const title = (s: string) => s.replace(/^the /, '').replace(/^./, (l) => l.toUpperCase())
const arrow = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`

const bars = arrow('M5 20v-7h4v7M10 20V5h4v15M15 20v-10h4v10M3 20h18')

/** The front page: what to drive, in what, and a big button. */
export class Home {
  choice: Choice
  private root = document.createElement('main')
  private settings: Settings
  private onCar: (cfg: CarConfig, paint: string | null) => void
  private colours = document.createElement('section')
  /** What the player has done so far, for the paints. */
  private goals = new Feats().done.size
  private days = longestStreak(loadDays())
  private onChange: () => void

  constructor(parent: HTMLElement, choice: Choice, settings: Settings, actions: { play(c: Choice): void; board(c: Choice): void; car(cfg: CarConfig, paint: string | null): void; change(): void }) {
    this.choice = choice
    this.settings = settings
    this.onCar = actions.car
    this.onChange = actions.change
    this.root.className = 'home'
    this.root.innerHTML = `
      <header><h1>looseapex</h1><p>Pick a road. Drive it better than last time.</p></header>
      <div class="cards" role="group" aria-label="What to drive">${cards.map(([id, name, line]) => `
        <div><button data-place="${id}" style="background-image:url(./cards/${id}.jpg)"><b>${name}</b><span>${line}</span><em></em></button>${isCruise(id) ? '' : `<button data-board="${id}" title="Leaderboard" aria-label="Leaderboard: ${name}">${bars}</button>`}</div>`).join('')}
      </div>
      <div class="garage">
        <div class="car" role="group" aria-label="Car">
          <button data-turn="-1" aria-label="Previous car">${arrow('M15 5l-7 7 7 7')}</button>
          <div><p aria-live="polite"><b></b><span></span></p><button class="paint" data-paints aria-haspopup="dialog"><i></i><em></em></button></div>
          <button data-turn="1" aria-label="Next car">${arrow('M9 5l7 7-7 7')}</button>
        </div>
        <div class="choices">
          <div class="picker" role="group" aria-label="View"><button data-inside="1">First person</button><button data-inside="">Behind</button></div>
          <div class="picker laps" role="group" aria-label="Circuit">${circuits.map((c) => `<button data-lap="${c}">${title(c)}</button>`).join('')}</div>
          <div class="picker roads" role="group" aria-label="Road">${easy.map((c) => `<button data-road="${c}">${title(c.slice(7))}</button>`).join('')}</div>
          <div class="picker sky" role="group" aria-label="Weather">${weathers.map((w) => `<button data-sky="${w}">${title(w)}</button>`).join('')}</div>
        </div>
        <button class="play">Play</button>
      </div>
      <footer>Shapes of circuits © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. No cookies, no trackers. We only add up runs started, finished and left on each road, streaks and frame rates, never who.</footer>`
    this.colours.className = 'panel paints'
    this.colours.hidden = true
    this.colours.setAttribute('role', 'dialog')
    this.colours.setAttribute('aria-label', 'Paint')
    this.colours.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (b?.dataset.paint) {
        choosePaint(this.choice.car, b.dataset.paint)
        this.showCar()
        this.draw()
      } else if (b) this.closePaints()
    })
    parent.append(this.root, this.colours)
    this.root.addEventListener('click', (e) => {
      // A touch beside the colours only puts them away.
      if (this.closePaints()) return
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      const { place, turn, inside, sky, lap, board, road } = b.dataset
      if (b.classList.contains('play')) actions.play(this.choice)
      else if (board) {
        // Of the circuits, the one already chosen.
        if (!(isCircuit(board) && isCircuit(this.choice.place))) this.pick(board as Place)
        actions.board(this.choice)
      }
      // A second tap on the chosen card means go.
      else if (place && place === this.choice.place && e.detail > 1) actions.play(this.choice)
      else if (place) this.pick(place as Place)
      else if (b.dataset.paints !== undefined) this.openPaints()
      else if (turn) this.turnCar(Number(turn))
      else if (lap) this.pick(lap as Place)
      else if (road) this.pick(byNight(road as CruiseName, this.dark))
      else if (sky) this.set({ weather: sky as Weather })
      else if (inside !== undefined) this.look(!!inside)
    })
    this.draw()
  }

  private get dark() {
    return this.choice.place.endsWith('-night')
  }
  private get group() {
    return isCruise(this.choice.place) ? 'cruise' : this.choice.place === 'highway' || this.choice.place === 'rush' ? 'highway' : 'stages'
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
    this.showCar()
  }
  private showCar() {
    const { car } = this.choice
    this.onCar(Object.values(cars).find((c) => c.id === car)!, paintOf(car).color)
  }
  private openPaints() {
    this.colours.hidden = false
    this.draw()
    this.colours.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }
  /** Says whether there was anything to close. */
  closePaints() {
    const open = !this.colours.hidden
    this.colours.hidden = true
    return open
  }
  turnPlace(by: number) {
    // The arrows go through the circuits one by one, as if each had a card.
    const all = cards.flatMap(([id]) => (isCircuit(id) ? circuits : isCruise(id) ? easy.map((c) => byNight(c, this.dark)) : [id]))
    this.pick(all[(all.indexOf(this.choice.place) + by + all.length) % all.length])
  }

  private draw() {
    const { place, car, weather } = this.choice
    const { root } = this
    const played = loadDays()
    const n = streak(played)
    const mine = paintOf(car)
    const got = paints.filter((p) => earned(p, this.goals, this.days))
    for (const b of root.querySelectorAll<HTMLElement>('[data-place]')) {
      if (isCircuit(b.dataset.place!) && isCircuit(place)) {
        b.dataset.place = place
        b.style.backgroundImage = `url(./cards/${place}.jpg)`
      }
      if (isCruise(b.dataset.place!) && isCruise(place)) {
        b.dataset.place = place
        b.style.backgroundImage = `url(./cards/${place}.jpg)`
      }
      const id = b.dataset.place as Place
      if (isCruise(id)) b.querySelector('span')!.textContent = `${isCruise(place) ? `${title(cruises[id].name)}. ` : ''}No clock, your music`
      if (isCircuit(id)) b.querySelector('span')!.textContent = isCircuit(place) ? `${title(stages[id].name)}: ${laps[id].replace(/^./, (l) => l.toLowerCase())}` : 'Flying laps against the clock'
      b.setAttribute('aria-pressed', String(id === place))
      const best = bestRun(stageAt(id, today(), weather), car)
      b.querySelector('em')!.textContent = best ? formatRun(best) : (id === 'daily' || id === 'rush') && n > 1 ? `${n} days in a row` : ''
    }
    const cfg = Object.values(cars).find((c) => c.id === car)!
    root.querySelector('.car b')!.textContent = title(cfg.name)
    root.querySelector('.car span')!.textContent = about[car] ?? ''
    root.querySelector('.paint em')!.textContent = `paints ${got.length}/${paints.length}`
    root.querySelector<HTMLElement>('.paint i')!.style.background = mine.color ?? ''
    if (!this.colours.hidden) this.drawPaints(car)
    root.querySelector<HTMLElement>('.laps')!.hidden = !isCircuit(place) || circuits.length < 2
    for (const b of root.querySelectorAll<HTMLElement>('[data-lap]')) b.setAttribute('aria-pressed', String(b.dataset.lap === place))
    root.querySelector<HTMLElement>('.roads')!.hidden = !isCruise(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-road]')) b.setAttribute('aria-pressed', String(place.startsWith(b.dataset.road!)))
    root.querySelector<HTMLElement>('.sky')!.hidden = !changeable.includes(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-sky]')) b.setAttribute('aria-pressed', String(b.dataset.sky === weather))
    for (const b of root.querySelectorAll<HTMLElement>('[data-inside]')) b.setAttribute('aria-pressed', String(!!b.dataset.inside === this.settings.inside[this.group]))
  }

  private drawPaints(car: string) {
    const now = paintOf(car)
    this.colours.innerHTML = `<h2>Paint</h2><p class="sub">Earned by driving: ${this.goals} highway goals so far, longest streak ${this.days} ${this.days === 1 ? 'day' : 'days'}.</p>
      <div class="coats">${paints.map((p) => {
        const mine = earned(p, this.goals, this.days)
        return `<button data-paint="${p.id}" aria-pressed="${p === now}" ${mine ? '' : 'disabled'}><i style="${p.color ? `background:${p.color}` : ''}"></i><b>${p.name}</b><span>${mine ? '' : howTo(p)}</span></button>`
      }).join('')}</div><button class="main">Done</button>`
  }

  close() {
    this.colours.remove()
    this.root.remove()
  }
}
