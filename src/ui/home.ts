import type { CarConfig } from '../config/car.ts'
import { cars } from '../config/cars.ts'
import { byNight, isCruise } from '../config/cruises.ts'
import { changeable } from '../config/stages.ts'
import { weathers, type Weather } from '../config/weather.ts'
import { loadDays, longestStreak, streak } from '../days.ts'
import { Feats } from '../feats.ts'
import { choosePaint, earned, howTo, paintOf, paints } from '../paints.ts'
import { stageAt, type Place } from '../route.ts'
import type { Settings } from '../settings.ts'
import { today } from '../sim/daily.ts'
import { bestRun } from '../sim/ghost.ts'
import type { Wallet } from '../wallet.ts'
import { formatRun, formatScore } from './hud.ts'
import { Purse } from './purse.ts'

export interface Choice {
  place: Place
  car: string
  weather: Weather
}

type Card = readonly [Place, string, string]
/** One tab each. Only the cards of the open one are on screen, so that nobody has to read twenty at once. */
const groups: readonly { id: string; name: string; line: string; cards: readonly Card[] }[] = [
  { id: 'highway', name: 'Highway', line: 'Traffic, points and one life.', cards: [
    ['highway', 'Highway', 'Weave through traffic for as long as you last'],
    ['rush', 'Rush hour', 'New every day, the same cars for everyone'],
  ] },
  { id: 'roads', name: 'Roads', line: 'From one end to the other, against the clock.', cards: [
    ['daily', 'Today', 'A new road every day, the same for everyone'],
    ['pass', 'Pass', 'Asphalt, dirt and snow'],
    ['serpent', 'Serpent', 'One bend into the next'],
    ['coast', 'Coast', 'Fast road by the sea'],
    ['forest', 'Forest', 'Narrow, muddy, misty'],
    ['mesa', 'Mesa', 'Open desert, any line'],
    ['bowl', 'Bowl', 'Drift for points'],
  ] },
  { id: 'circuits', name: 'Circuits', line: 'Flying laps. Your best one counts.', cards: [
    ['hills', 'Hills', 'A blind crest, then the drop'],
    ['ardennes', 'Ardennes', 'Seven fast kilometres'],
    ['proving', 'Proving ground', 'Flat, tight, all gas'],
    ['wood', 'Old wood', 'Through the banked bowl'],
    ['quarry', 'Quarry', 'Asphalt, dirt and a jump'],
  ] },
  { id: 'cruise', name: 'Cruise', line: 'No clock, no score. Put your own music on.', cards: [
    ['cruise-coast', 'Coast road', 'Round an island, the sea on your left'],
    ['cruise-mountain', 'Mountain road', 'Up, over and down again'],
    ['cruise-forest', 'Forest road', 'Under the trees'],
  ] },
]
/** Day and night are the same card. */
const byDay = (place: Place) => (isCruise(place) ? byNight(place, false) : place)
const groupOf = (place: Place) => groups.findIndex((g) => g.cards.some(([id]) => id === byDay(place)))
const about: Record<string, string> = {
  crossover: 'White, tall, grips on anything',
  boxer: 'Gold wheels, big wing, stays calm',
  hatch: 'Costs little, turns quickly',
  coupe: 'Light, square, loves a slide',
  roadster: 'Small, red, roof is cloth',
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
  /** The card last picked in each tab, to come back to. */
  private last = groups.map((g) => g.cards[0][0])
  private shown = -1
  private wallet: Wallet
  private purse: Purse

  constructor(parent: HTMLElement, choice: Choice, settings: Settings, wallet: Wallet, actions: { play(c: Choice): void; board(c: Choice): void; league(): void; car(cfg: CarConfig, paint: string | null): void; change(): void }) {
    this.choice = choice
    this.settings = settings
    this.wallet = wallet
    this.purse = new Purse(wallet)
    this.onCar = actions.car
    this.onChange = actions.change
    this.root.className = 'home'
    this.root.innerHTML = `
      <header><h1>looseapex</h1><p>Drive it better than last time.</p>
        <div class="pockets"><button data-league aria-haspopup="dialog" title="Friends league">League</button><button class="purse" data-purse aria-haspopup="dialog" title="Your apex points"><b></b> AP</button></div></header>
      <nav>
        <div class="tabs" role="tablist" aria-label="What to drive">${groups.map((g, i) => `<button role="tab" id="tab-${g.id}" aria-controls="cards" data-tab="${i}">${g.name}<i>${g.cards.length}</i></button>`).join('')}</div>
        <p></p>
      </nav>
      <div class="cards" id="cards" role="tabpanel"></div>
      <div class="garage">
        <div class="car" role="group" aria-label="Car">
          <button data-turn="-1" aria-label="Previous car">${arrow('M15 5l-7 7 7 7')}</button>
          <div><p aria-live="polite"><b></b><span></span></p><button class="paint" data-paints aria-haspopup="dialog"><i></i><em></em></button></div>
          <button data-turn="1" aria-label="Next car">${arrow('M9 5l7 7-7 7')}</button>
        </div>
        <div class="choices">
          <div class="picker" role="group" aria-label="View"><button data-inside="1">First person</button><button data-inside="">Behind</button></div>
          <div class="picker sky" role="group" aria-label="Weather">${weathers.map((w) => `<button data-sky="${w}">${title(w)}</button>`).join('')}</div>
        </div>
        <div class="go"><button class="play">Play</button><button data-board title="Leaderboard">${bars}<span>Board</span></button></div>
      </div>
      <footer>Shapes of circuits © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. No cookies, no trackers. We only add up runs started, finished and left on each road, streaks and frame rates, never who. Boards and leagues know the nickname you give them, nothing else.</footer>`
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
    parent.append(this.root, this.colours, this.purse.root)
    this.root.addEventListener('click', (e) => {
      // A touch beside the colours only puts them away.
      if (this.closePanels()) return
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      const { place, turn, inside, sky, tab } = b.dataset
      if (b.classList.contains('play')) actions.play(this.choice)
      else if (b.dataset.board !== undefined) actions.board(this.choice)
      else if (tab) this.openTab(Number(tab))
      // A second tap on the chosen card means go.
      else if (place && place === this.choice.place && e.detail > 1) actions.play(this.choice)
      else if (place) this.pick(place as Place)
      else if (b.dataset.paints !== undefined) this.openPaints()
      else if (b.dataset.purse !== undefined) this.purse.open()
      else if (b.dataset.league !== undefined) actions.league()
      else if (turn) this.turnCar(Number(turn))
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
    this.set({ place: isCruise(place) ? byNight(place, this.dark) : place })
  }
  private openTab(i: number) {
    if (i !== groupOf(this.choice.place)) this.pick(this.last[i])
  }
  turnTab(by: number) {
    this.openTab((groupOf(this.choice.place) + by + groups.length) % groups.length)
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
  closePanels() {
    const purse = this.purse.close()
    return this.closePaints() || purse
  }
  private closePaints() {
    const open = !this.colours.hidden
    this.colours.hidden = true
    return open
  }
  turnPlace(by: number) {
    const all = groups.flatMap((g) => g.cards.map(([id]) => id))
    this.pick(all[(all.indexOf(byDay(this.choice.place)) + by + all.length) % all.length])
  }

  private draw() {
    const { place, car, weather } = this.choice
    const { root } = this
    const played = loadDays()
    const n = streak(played)
    const mine = paintOf(car)
    const got = paints.filter((p) => earned(p, this.goals, this.days))
    const open = groupOf(place)
    this.last[open] = byDay(place)
    if (open !== this.shown) {
      this.shown = open
      const { id, line, cards } = groups[open]
      const list = root.querySelector<HTMLElement>('.cards')!
      list.dataset.group = id
      list.setAttribute('aria-labelledby', `tab-${id}`)
      list.innerHTML = cards.map(([id, name, line]) => `<button data-place="${id}"><b>${name}</b><span>${line}</span><em></em></button>`).join('')
      root.querySelector('nav p')!.textContent = line
      for (const b of root.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(Number(b.dataset.tab) === open))
    }
    for (const b of root.querySelectorAll<HTMLElement>('[data-place]')) {
      const id = b.dataset.place as Place
      b.style.backgroundImage = `url(./cards/${isCruise(id) ? byNight(id, this.dark) : id}.jpg)`
      b.setAttribute('aria-pressed', String(id === byDay(place)))
      const best = bestRun(stageAt(id, today(), weather), car)
      b.querySelector('em')!.textContent = best ? formatRun(best) : (id === 'daily' || id === 'rush') && n > 1 ? `${n} days in a row` : ''
    }
    root.querySelector('.purse b')!.textContent = formatScore(this.wallet.balance)
    const board = root.querySelector<HTMLElement>('[data-board]')!
    board.dataset.board = place
    board.hidden = isCruise(place)
    const cfg = Object.values(cars).find((c) => c.id === car)!
    root.querySelector('.car b')!.textContent = title(cfg.name)
    root.querySelector('.car span')!.textContent = about[car] ?? ''
    root.querySelector('.paint em')!.textContent = `paints ${got.length}/${paints.length}`
    root.querySelector<HTMLElement>('.paint i')!.style.background = mine.color ?? ''
    if (!this.colours.hidden) this.drawPaints(car)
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
    this.purse.root.remove()
    this.root.remove()
  }
}
