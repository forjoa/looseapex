import type { CarConfig } from '../config/car.ts'
import { cars, keyOf } from '../config/cars.ts'
import type { Action } from '../config/events.ts'
import { byNight, isCruise } from '../config/cruises.ts'
import { modes, type ModeId } from '../config/modes.ts'
import { left } from '../config/periods.ts'
import { changeable, nightly } from '../config/stages.ts'
import { weathers, type Weather } from '../config/weather.ts'
import { loadDares, loadDays, longestStreak, streak } from '../days.ts'
import { Feats } from '../feats.ts'
import { mineAt } from '../garage.ts'
import { guestName, loadPlayer } from '../player.ts'
import { paintOf } from '../paints.ts'
import { rimsFor, type Rims } from '../rims.ts'
import { savingFor } from '../goal.ts'
import { waiting } from '../daily.ts'
import { atNight, isEveryday, isNight, stageAt, type Place } from '../route.ts'
import type { Settings } from '../settings.ts'
import { current } from '../config/periods.ts'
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
/** Only the cards of one mode are on screen, and of one shelf where a mode has two: nobody has to read twenty at once. */
interface Shelf {
  /** Named only where there is another one beside it. */
  name: string
  id: string
  cards: readonly Card[]
}
const shelves: Record<ModeId, readonly Shelf[]> = {
  attack: [
    { id: 'roads', name: 'Roads', cards: [
      ['daily', 'New road', 'Another one every Monday'],
      ['touge', 'Touge 峠', 'Down a mountain in Japan, hairpin after hairpin'],
      ['pass', 'Pass', 'Asphalt, dirt and snow'],
      ['serpent', 'Serpent', 'One bend into the next'],
      ['coast', 'Coast', 'Fast road by the sea'],
      ['xalapa', 'Xalapa', 'Old streets, cloud forest, coffee'],
      ['forest', 'Forest', 'Narrow, muddy, misty'],
      ['mesa', 'Mesa', 'Open desert, any line'],
    ] },
    { id: 'circuits', name: 'Circuits', cards: [
      ['hills', 'Hills', 'A blind crest, then the drop'],
      ['ardennes', 'Ardennes', 'Seven fast kilometres'],
      ['proving', 'Proving ground', 'Flat, tight, all gas'],
      ['wood', 'Old wood', 'Through the banked bowl'],
      ['quarry', 'Quarry', 'Asphalt, dirt and a jump'],
    ] },
  ],
  drift: [{ id: 'drift', name: '', cards: [
    ['bowl', 'Bowl', 'An open arena, room for big circles'],
    ['docks', 'Docks 港', 'Tight, between containers'],
  ] }],
  highway: [{ id: 'highway', name: '', cards: [
    ['highway', 'Endless', 'As far as you last, different every time'],
    ['rush', 'Rush hour', 'The same traffic for everyone, new every Monday'],
  ] }],
  cruise: [{ id: 'cruise', name: '', cards: [
    ['cruise-coast', 'Coast road', 'Round an island, the sea on your left'],
    ['cruise-mountain', 'Mountain road', 'Up, over and down again'],
    ['cruise-forest', 'Forest road', 'Under the trees'],
  ] }],
}
/** Hardly anybody got to the end of these: 38 runs, 2 finished. Links, boards and challenges still lead there, and then they have a card. */
const quiet: readonly Place[] = ['ardennes', 'proving']
/** Day and night are the same card. */
const byDay = (place: Place) => (isCruise(place) ? byNight(place, false) : place)
const all = modes.flatMap((m) => shelves[m.id].map((shelf) => ({ mode: m, shelf })))
const names = new Map<Place, string>([['dare', 'Challenge'], ...all.flatMap(({ shelf }) => shelf.cards.map(([id, name]) => [id, name] as const))])
/** What a place is called, everywhere the same. */
export const nameOfPlace = (place: Place) => names.get(byDay(place)) ?? place
/** Of the shelf a place is on. The challenge stands above all of them: null. */
const shelfOf = (place: Place) => all.find(({ shelf }) => shelf.cards.some(([id]) => id === byDay(place))) ?? null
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
  pocket: 'Three doors, all of it turbo',
  sedan: 'Long, soft, never in a hurry',
  hyper: 'Sixteen cylinders, two tonnes',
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
  private onCar: (cfg: CarConfig, paint: string | null, rims: Rims) => void
  private actions: { hear(cfg: CarConfig): void; hush(): void; beside(on: boolean): void; indoors(on: boolean): void; did(what: Action): void; picked(what: 'pick' | 'choose' | 'sound', id: string): void }
  private garage: GaragePanel | null = null
  private parent: HTMLElement
  private trouble: () => void
  /** What the player has done so far, for the paints. */
  private goals = new Feats().done.size
  private days = longestStreak(loadDays())
  private onChange: () => void
  /** The card last picked on each shelf and in each mode, to come back to. */
  private last = new Map<string, Place>()
  /** The shelf on screen. */
  private open = all[0]
  private shown = ''
  private wallet: Wallet
  private purse: Purse

  constructor(parent: HTMLElement, choice: Choice, settings: Settings, wallet: Wallet, actions: { play(c: Choice): void; board(c: Choice): void; world(c: Choice): void; me(): void; league(): void; car(cfg: CarConfig, paint: string | null, rims: Rims): void; hear(cfg: CarConfig): void; hush(): void; beside(on: boolean): void; indoors(on: boolean): void; change(): void; did(what: Action): void; picked(what: 'pick' | 'choose' | 'sound', id: string): void; trouble(): void }) {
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
      <header><h1>looseapex</h1><button class="me" data-me title="Your profile"><b></b><span></span></button>
        <div class="pockets"><button data-world aria-haspopup="dialog" title="Everybody's points, from all driving">Ranking</button><button data-league aria-haspopup="dialog" title="A league with your friends">Friends</button><button class="purse" data-purse aria-haspopup="dialog" title="Your apex points"><b></b> AP</button></div></header>
      <nav>
        <button class="featured" data-place="dare"><b>Challenge</b><span></span><em></em></button>
        <div class="tabs" role="tablist" aria-label="How to drive">${modes.map((m) => `<button role="tab" id="tab-${m.id}" aria-controls="cards" data-tab="${m.id}">${m.name}</button>`).join('')}</div>
        <div class="line"><p></p><div class="shelves" role="group" aria-label="Which kind"></div></div>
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
        <div class="go"><button class="play">Play<small></small></button><button data-board title="Leaderboard">${bars}<span>Board</span></button></div>
      </div>
      <footer>Shapes of circuits © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. No cookies, nobody else's trackers. We add up visits and runs: what is driven, how far, in which country, on a phone or a computer, and whether somebody came from Instagram or another place. Never who. You can switch it off in the settings. Boards know the name you give them, an account adds a password we cannot read.</footer>`
    parent.append(this.root, this.purse.root)
    this.root.addEventListener('click', (e) => {
      // A touch beside a panel only puts it away.
      if (this.closePanels()) return
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      const { place, turn, inside, sky, tab, hour } = b.dataset
      if (b.classList.contains('play')) actions.play(this.choice)
      else if (b.dataset.board !== undefined) actions.board(this.choice)
      else if (b.dataset.world !== undefined) actions.world(this.choice)
      else if (b.dataset.me !== undefined) actions.me()
      else if (tab) this.openMode(tab as ModeId)
      else if (b.dataset.shelf) this.openShelf(b.dataset.shelf)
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
    this.actions.picked('pick', place)
    this.set({ place: isCruise(place) ? byNight(place, this.dark) : place })
  }
  private openMode(id: ModeId) {
    // From the challenge as well: a tab always leads to a road of its own.
    if (id !== shelfOf(this.choice.place)?.mode.id) this.pick(this.last.get(id) ?? shelves[id][0].cards[0][0])
  }
  private openShelf(id: string) {
    if (id !== shelfOf(this.choice.place)?.shelf.id) this.pick(this.last.get(id) ?? all.find((a) => a.shelf.id === id)!.shelf.cards[0][0])
  }
  turnTab(by: number) {
    const i = modes.indexOf(this.open.mode)
    this.openMode(modes[(i + by + modes.length) % modes.length].id)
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
    this.actions.picked('choose', car)
    this.set({ car })
  }
  private showCar() {
    const { id } = this.shownCar
    this.onCar(cars[id], paintOf(id).color, rimsFor(id, this.wallet))
  }
  private async openGarage() {
    try {
      const { GaragePanel } = await import('./garage-panel.ts')
      this.garage ??= new GaragePanel(this.parent, this.wallet, this.shownCar.id, this.goals, this.days, {
        show: (paint, rims) => this.onCar(cars[this.shownCar.id], paint, rims),
        turn: (by) => {
          this.turnCar(by)
          return this.shownCar.id
        },
        beside: (on) => this.actions.beside(on),
        indoors: (on) => this.actions.indoors(on),
        changed: () => this.draw(),
        did: (what) => this.actions.did(what),
        sound: (id) => this.actions.picked('sound', id),
        hear: () => this.actions.hear(cars[this.shownCar.id]),
        hush: () => this.actions.hush(),
      })
      this.garage.root.toggleAttribute('data-locked', this.choice.place === 'dare')
      this.garage.open(this.shownCar.id)
      this.actions.did('shop-open')
    } catch (e) {
      console.warn(e)
      this.trouble()
    }
  }
  /** Somebody is in the middle of something. */
  get busy() {
    return document.querySelector(':is(.panel, .shop):not([hidden])') !== null
  }
  /** Says whether there was anything to close. */
  closePanels() {
    const purse = this.purse.close()
    return !!this.garage?.close() || purse
  }
  turnPlace(by: number) {
    const ids = [...names.keys()].filter((p) => !quiet.includes(p) || p === this.choice.place)
    this.pick(ids[(ids.indexOf(byDay(this.choice.place)) + by + ids.length) % ids.length])
  }

  private draw() {
    const { place, weather } = this.choice
    const { root, shownCar } = this
    const car = shownCar.id
    const n = streak(loadDays())
    const mine = paintOf(car)
    const at = shelfOf(place)
    if (at) {
      this.open = at
      this.last.set(at.mode.id, byDay(place)).set(at.shelf.id, byDay(place))
    }
    const { mode, shelf } = this.open
    const cards = shelf.cards.filter(([id]) => !quiet.includes(id) || id === place)
    const key = `${shelf.id} ${cards.length}`
    if (key !== this.shown) {
      this.shown = key
      const list = root.querySelector<HTMLElement>('.cards')!
      list.dataset.group = shelf.id
      list.dataset.count = String(cards.length)
      list.setAttribute('aria-labelledby', `tab-${mode.id}`)
      list.innerHTML = cards.map(([id, name, line]) => `<button data-place="${id}"><b>${name}</b><span>${line}</span><em></em></button>`).join('')
      root.querySelector('nav p')!.textContent = mode.line
      const siblings = shelves[mode.id]
      root.querySelector('.shelves')!.innerHTML = siblings.length > 1 ? siblings.map((s) => `<button data-shelf="${s.id}" aria-pressed="${s === shelf}">${s.name}</button>`).join('') : ''
    }
    for (const b of root.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(!!at && b.dataset.tab === mode.id))
    for (const b of root.querySelectorAll<HTMLElement>('[data-place]')) {
      const id = b.dataset.place as Place
      const stage = stageAt(id, today(), weather)
      b.style.backgroundImage = `url(./cards/${stage.card ?? (isCruise(id) ? byNight(id, this.dark) : nightly.includes(id) && isNight() ? `${id}-night` : id)}.jpg)`
      b.setAttribute('aria-pressed', String(id === byDay(place)))
      const best = bestRun(stage, keyOf(mineAt(this.choice.car, stage)))
      if (stage.target) b.querySelector('span')!.textContent = `${title(stage.name)} in the ${cars[stage.only!].name.replace('the ', '')}, ${stage.arena ? `${formatScore(stage.target)} points` : `under ${formatTime(stage.target)}`}`
      const done = id === 'dare' && loadDares()[current('dare')] !== undefined
      b.querySelector('em')!.textContent = [done ? 'done' : best ? formatRun(best) : '', isEveryday(id) ? left(id) : ''].filter(Boolean).join(', ')
    }
    this.named(n)
    root.querySelector('.purse b')!.textContent = formatScore(this.wallet.balance)
    // A cruise pays nothing, so it opens nothing.
    const day = isCruise(place) ? null : waiting()
    root.querySelector('.play small')!.textContent = day ? `First run today: +${day.points} AP${day.coat ? ' and rims' : ''}` : ''
    const board = root.querySelector<HTMLElement>('[data-board]')!
    board.dataset.board = place
    board.hidden = isCruise(place)
    root.querySelector('.car b')!.textContent = title(shownCar.name)
    root.querySelector('.car span')!.textContent = place === 'dare' ? 'The same car for everyone' : about[car] ?? ''
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-turn]')) b.disabled = place === 'dare'
    const goal = savingFor(this.wallet)
    root.querySelector('.paint em')!.textContent = !goal ? 'Garage, parts and paint' : this.wallet.balance >= goal.price ? `Garage: ${goal.name}, ready to buy` : `Garage, ${Math.floor((this.wallet.balance / goal.price) * 100)}% of ${goal.name}`
    root.querySelector<HTMLElement>('.paint i')!.style.background = mine.color ?? ''
    root.querySelector<HTMLElement>('.sky')!.hidden = !changeable.includes(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-sky]')) b.setAttribute('aria-pressed', String(b.dataset.sky === weather))
    root.querySelector<HTMLElement>('.hour')!.hidden = !nightly.includes(place)
    for (const b of root.querySelectorAll<HTMLElement>('[data-hour]')) b.setAttribute('aria-pressed', String(!!b.dataset.hour === isNight()))
    for (const b of root.querySelectorAll<HTMLElement>('[data-inside]')) b.setAttribute('aria-pressed', String(!!b.dataset.inside === this.settings.inside[this.group]))
  }

  /** Who is driving, under the title. */
  named(days = streak(loadDays())) {
    const player = loadPlayer()
    this.root.querySelector('.me b')!.textContent = player?.name ?? guestName()
    this.root.querySelector('.me span')!.textContent = [player?.account ? '' : 'guest', days > 1 ? `${days} days in a row` : ''].filter(Boolean).join(', ')
  }
  close() {
    // Whatever way the menu goes, the garage does not stay behind it.
    document.body.classList.remove('garage-open')
    this.actions.beside(false)
    this.actions.indoors(false)
    this.garage?.root.remove()
    this.purse.root.remove()
    this.root.remove()
  }
}
