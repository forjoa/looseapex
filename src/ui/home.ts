import type { CarConfig } from '../config/car.ts'
import { cars, keyOf } from '../config/cars.ts'
import { byNight, isCruise } from '../config/cruises.ts'
import { changeable, nightly } from '../config/stages.ts'
import { weathers, type Weather } from '../config/weather.ts'
import { loadDares, loadDays, longestStreak, streak } from '../days.ts'
import { Feats } from '../feats.ts'
import { mineAt } from '../garage.ts'
import { has, paintOf, paints } from '../paints.ts'
import { atNight, isNight, stageAt, type Place } from '../route.ts'
import type { Settings } from '../settings.ts'
import { today } from '../sim/daily.ts'
import { bestRun } from '../sim/ghost.ts'
import type { Wallet } from '../wallet.ts'
import type { GaragePanel } from './garage-panel.ts'
import { formatRun, formatScore, formatTime } from './hud.ts'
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
    ['dare', 'Challenge', ''],
    ['daily', 'Today', 'A new road every day, the same for everyone'],
    ['pass', 'Pass', 'Asphalt, dirt and snow'],
    ['serpent', 'Serpent', 'One bend into the next'],
    ['coast', 'Coast', 'Fast road by the sea'],
    ['forest', 'Forest', 'Narrow, muddy, misty'],
    ['mesa', 'Mesa', 'Open desert, any line'],
    ['bowl', 'Bowl', 'Drift for points'],
  ] },
  { id: 'yours', name: 'Yours', line: 'You asked for these in the comments.', cards: [
    ['touge', 'Touge 峠', 'Down a mountain in Japan, hairpin after hairpin'],
    ['docks', 'Docks 港', 'Drift between containers'],
    ['xalapa', 'Xalapa', 'Old streets, cloud forest, coffee'],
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
  six: 'Two turbos, four driven wheels',
  rotary: 'Lives for high revs, light and nervous',
  fastback: 'Short, wide, pulls from anywhere',
  tourer: 'Waits, then the turbos arrive',
  saloon: 'Four doors, eight cylinders',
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
  private actions: { hear(cfg: CarConfig): void; hush(): void }
  private garage: GaragePanel | null = null
  private parent: HTMLElement
  private trouble: () => void
  /** What the player has done so far, for the paints. */
  private goals = new Feats().done.size
  private days = longestStreak(loadDays())
  private onChange: () => void
  /** The card last picked in each tab, to come back to. */
  private last = groups.map((g) => g.cards[0][0])
  private shown = -1
  private wallet: Wallet
  private purse: Purse

  constructor(parent: HTMLElement, choice: Choice, settings: Settings, wallet: Wallet, actions: { play(c: Choice): void; board(c: Choice): void; league(): void; car(cfg: CarConfig, paint: string | null): void; hear(cfg: CarConfig): void; hush(): void; change(): void; trouble(): void }) {
    this.choice = choice
    this.settings = settings
    this.wallet = wallet
    this.purse = new Purse(wallet)
    this.onCar = actions.car
    this.actions = actions
    this.onChange = actions.change
    this.trouble = actions.trouble
    this.parent = parent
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
          <div class="picker hour" role="group" aria-label="Light"><button data-hour="">Day</button><button data-hour="1">Night</button></div>
        </div>
        <div class="go"><button class="play">Play</button><button data-board title="Leaderboard">${bars}<span>Board</span></button></div>
      </div>
      <footer>Shapes of circuits © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. No cookies, no trackers. We only add up runs started, finished and left on each road, streaks and frame rates, never who. Boards and leagues know the nickname you give them, nothing else.</footer>`
    parent.append(this.root, this.purse.root)
    this.root.addEventListener('click', (e) => {
      // A touch beside a panel only puts it away.
      if (this.closePanels()) return
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      const { place, turn, inside, sky, tab, hour } = b.dataset
      if (b.classList.contains('play')) actions.play(this.choice)
      else if (b.dataset.board !== undefined) actions.board(this.choice)
      else if (tab) this.openTab(Number(tab))
      // A second tap on the chosen card means go.
      else if (place && place === this.choice.place && e.detail > 1) actions.play(this.choice)
      else if (place) this.pick(place as Place)
      else if (b.dataset.paints !== undefined) void this.openGarage()
      else if (b.dataset.purse !== undefined) this.purse.open()
      else if (b.dataset.league !== undefined) actions.league()
      else if (turn) this.turnCar(Number(turn))
      else if (sky) this.set({ weather: sky as Weather })
      else if (hour !== undefined) {
        atNight(!!hour)
        this.set({})
      } else if (inside !== undefined) this.look(!!inside)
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
    const was = this.shownCar.id
    this.choice = { ...this.choice, ...c }
    this.draw()
    if (this.shownCar.id !== was) this.showCar()
  }
  /** The car on show: the one chosen, or the one this place is driven in. */
  private get shownCar() {
    const { place, car, weather } = this.choice
    return mineAt(car, stageAt(place, today(), weather))
  }
  turnCar(by: number) {
    // The challenge is the same car for everyone.
    if (this.choice.place === 'dare') return
    const ids = Object.keys(cars)
    const car = ids[(ids.indexOf(this.choice.car) + by + ids.length) % ids.length]
    this.set({ car })
  }
  private showCar() {
    const { id } = this.shownCar
    this.onCar(cars[id], paintOf(id).color)
  }
  private async openGarage() {
    try {
      const { GaragePanel } = await import('./garage-panel.ts')
      this.garage ??= new GaragePanel(this.parent, this.wallet, this.shownCar.id, this.goals, this.days, {
        show: (paint) => this.onCar(cars[this.shownCar.id], paint),
        turn: (by) => {
          this.turnCar(by)
          return this.shownCar.id
        },
        changed: () => this.draw(),
        hear: () => this.actions.hear(cars[this.shownCar.id]),
        hush: () => this.actions.hush(),
      })
      this.garage.root.toggleAttribute('data-locked', this.choice.place === 'dare')
      this.garage.open(this.shownCar.id)
    } catch (e) {
      console.warn(e)
      this.trouble()
    }
  }
  /** Says whether there was anything to close. */
  closePanels() {
    const purse = this.purse.close()
    return !!this.garage?.close() || purse
  }
  turnPlace(by: number) {
    const all = groups.flatMap((g) => g.cards.map(([id]) => id))
    this.pick(all[(all.indexOf(byDay(this.choice.place)) + by + all.length) % all.length])
  }

  private draw() {
    const { place, weather } = this.choice
    const { root, shownCar } = this
    const car = shownCar.id
    const dares = loadDares()
    const inARow = streak(dares)
    const played = loadDays()
    const n = streak(played)
    const mine = paintOf(car)
    const got = paints.filter((p) => has(p, this.goals, this.days, this.wallet))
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
      const stage = stageAt(id, today(), weather)
      b.style.backgroundImage = `url(./cards/${stage.card ?? (isCruise(id) ? byNight(id, this.dark) : nightly.includes(id) && isNight() ? `${id}-night` : id)}.jpg)`
      b.setAttribute('aria-pressed', String(id === byDay(place)))
      const best = bestRun(stage, keyOf(mineAt(this.choice.car, stage)))
      if (stage.target) {
        b.querySelector('span')!.textContent = `${title(stage.name)}, ${cars[stage.only!].name}, ${stage.arena ? `${formatScore(stage.target)} points` : `under ${formatTime(stage.target)}`}`
        const met = dares[today()] !== undefined
        b.querySelector('em')!.textContent = [met ? 'done' : best ? formatRun(best) : '', inARow > 1 ? `${inARow} in a row` : ''].filter(Boolean).join(', ')
      } else b.querySelector('em')!.textContent = best ? formatRun(best) : (id === 'daily' || id === 'rush') && n > 1 ? `${n} days in a row` : ''
    }
    root.querySelector('.purse b')!.textContent = formatScore(this.wallet.balance)
    const board = root.querySelector<HTMLElement>('[data-board]')!
    board.dataset.board = place
    board.hidden = isCruise(place)
    root.querySelector('.car b')!.textContent = title(shownCar.name)
    root.querySelector('.car span')!.textContent = place === 'dare' ? 'The car of the day, the same for everyone' : about[car] ?? ''
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-turn]')) b.disabled = place === 'dare'
    root.querySelector('.paint em')!.textContent = `Garage, paints ${got.length}/${paints.length}`
    root.querySelector<HTMLElement>('.paint i')!.style.background = mine.color ?? ''
    root.querySelector<HTMLElement>('.sky')!.hidden = !changeable.includes(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-sky]')) b.setAttribute('aria-pressed', String(b.dataset.sky === weather))
    root.querySelector<HTMLElement>('.hour')!.hidden = !nightly.includes(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-hour]')) b.setAttribute('aria-pressed', String(!!b.dataset.hour === isNight()))
    for (const b of root.querySelectorAll<HTMLElement>('[data-inside]')) b.setAttribute('aria-pressed', String(!!b.dataset.inside === this.settings.inside[this.group]))
  }

  close() {
    this.garage?.root.remove()
    this.purse.root.remove()
    this.root.remove()
  }
}
