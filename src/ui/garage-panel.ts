import { cars, noPoints, spentOn, type Points } from '../config/cars.ts'
import { STATS, engineId, itemById, pointId, rimCoatId, rimCoats, rimPrices, rimsId, tyresId, weekly, workshop, type Item, type Stat } from '../config/economy.ts'
import { buildFor, chooseBuild, hasEngine, hasTyres, movePoint, pointsOf } from '../garage.ts'
import { savingFor, setGoal } from '../goal.ts'
import { chooseRims, hasCoat, hasRims, rimsFor, type Rims } from '../rims.ts'
import { choosePaint, has, howTo, paintOf, paints, type Paint } from '../paints.ts'
import { chooseSound, soundOf, sounds, type SoundId } from '../sounds.ts'
import type { Action } from '../config/events.ts'
import { legs } from '../legs.ts'
import type { Wallet } from '../wallet.ts'
import { formatScore } from './hud.ts'
import './garage.css'

export interface GarageActions {
  /** Shows the car in a colour and on some wheels, bought or not. */
  show(paint: string | null, rims: Rims): void
  /** Looks at the car from beside it. */
  beside(on: boolean): void
  /** Into the garage, or back out on the road. */
  indoors(on: boolean): void
  /** The next car, or the one before. */
  turn(by: number): string
  changed(): void
  did(what: Action): void
  sound(id: string): void
  /** Its engine, up and down once. */
  hear(): void
  hush(): void
}
/** One line per stat: what a point in it does. */
const statNames: Record<Stat, [string, string]> = {
  power: ['Power', 'pulls harder out of corners'],
  speed: ['Top speed', 'runs faster on the straights'],
  grip: ['Grip', 'corners quicker without sliding'],
  drift: ['Drift', 'slides sooner, wider and faster'],
  brakes: ['Brakes', 'stops later for every corner'],
}
/** Where to begin: shares, given out until there are no points left. */
const recipes: { id: string; name: string; order: Stat[] }[] = [
  { id: 'attack', name: 'Time attack', order: ['grip', 'power', 'grip', 'brakes', 'grip', 'speed'] },
  { id: 'drift', name: 'Drift', order: ['drift', 'drift', 'power', 'drift', 'drift', 'power'] },
]
function cook(order: Stat[], points: number): Points {
  const p: Record<Stat, number> = { ...noPoints }
  for (const s of [...order, ...order, ...order, ...order, ...STATS, ...STATS, ...STATS]) if (points && p[s] < workshop.each) { p[s]++; points-- }
  return p
}
const tyreNames: Record<string, [string, string]> = {
  drift: ['Drift', 'the back lets go sooner and a slide keeps its speed'],
  gravel: ['Gravel', 'rolls and grips better off the road, slides more on it'],
  sport: ['Sport', 'hold on tarmac, hopeless on the grass'],
}
const tabs = [['build', 'Setup'], ['engine', 'Engine'], ['wheels', 'Wheels'], ['paint', 'Paint'], ['sound', 'Sound']] as const
const title = (s: string) => s.replace(/^the /, '').replace(/^./, (l) => l.toUpperCase())

/** Paints and power for the car on show. Fetched when it is first opened. */
export class GaragePanel {
  readonly root = document.createElement('section')
  private wallet: Wallet
  private act: GarageActions
  private car: string
  private goals: number
  private days: number
  private tab: (typeof tabs)[number][0] = 'build'
  /** What the big button would buy. */
  private wish: Item | null = null
  private note = ''

  constructor(parent: HTMLElement, wallet: Wallet, car: string, goals: number, days: number, act: GarageActions) {
    this.wallet = wallet
    this.car = car
    this.goals = goals
    this.days = days
    this.act = act
    this.root.className = 'panel shop'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-label', 'Garage')
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (b) this.tap(b.dataset)
    })
    parent.append(this.root)
  }

  open(car: string) {
    this.car = car
    this.reset()
    this.root.hidden = false
    document.body.classList.add('garage-open')
    this.act.indoors(true)
    this.act.beside(this.tab === 'wheels')
    this.draw()
    this.root.querySelector<HTMLElement>('[data-tab][aria-pressed=true]')?.focus({ preventScroll: true })
  }
  /** Says whether there was anything to close. A colour that was only tried on comes off again. */
  close() {
    const open = !this.root.hidden
    this.root.hidden = true
    if (open) {
      document.body.classList.remove('garage-open')
      this.act.indoors(false)
      this.act.beside(false)
      this.reset()
      this.act.hush()
    }
    return open
  }
  private reset() {
    this.wish = null
    this.note = ''
    this.act.show(paintOf(this.car).color, rimsFor(this.car, this.wallet))
  }

  private tap(d: DOMStringMap) {
    this.note = ''
    if (d.done !== undefined) return void this.close()
    if (d.tab) {
      this.tab = d.tab as typeof this.tab
      this.act.beside(this.tab === 'wheels')
      this.reset()
    } else if (d.turn) {
      this.car = this.act.turn(Number(d.turn))
      this.reset()
    } else if (d.paint) this.paint(paints.find((p) => p.id === d.paint)!)
    else if (d.legs) {
      legs.wear(d.legs === '1')
      this.act.changed()
    } else if (d.stat) this.move(d.stat as Stat, d.by === '1' ? 1 : -1)
    else if (d.recipe) this.set(d.recipe === 'none' ? noPoints : cook(recipes.find((r) => r.id === d.recipe)!.order, pointsOf(this.car, this.wallet)))
    else if (d.more !== undefined) this.wish = itemById(pointId(this.car, pointsOf(this.car, this.wallet) + 1)) ?? null
    else if (d.engine) this.swap(d.engine)
    else if (d.tyres) this.rubber(d.tyres)
    else if (d.rims) this.rims({ from: d.rims === 'own' ? undefined : d.rims })
    else if (d.coat) this.rims({ coat: d.coat === 'own' ? undefined : d.coat })
    else if (d.goal !== undefined) this.save()
    else if (d.sound) {
      chooseSound(this.car, d.sound as SoundId)
      this.act.sound(d.sound)
      this.act.hear()
    }
    else if (d.buy !== undefined) this.buy()
    this.draw()
  }
  private paint(p: Paint) {
    const mine = has(p, this.goals, this.days, this.wallet)
    this.wish = mine ? null : itemById(p.item!)!
    if (mine) this.wear(p)
    this.act.show(p.color, rimsFor(this.car, this.wallet))
  }
  /** Other wheels, or the same ones in another colour. What is not bought is only tried on. */
  private rims(change: Rims) {
    const next = { ...rimsFor(this.car, this.wallet), ...change }
    const given = change.coat && !hasCoat(change.coat, this.wallet) && weekly.includes(change.coat)
    if (given) this.note = `Not for sale: it comes with day 7 of week ${weekly.indexOf(change.coat!) + 1}, one run a day.`
    this.wish = given ? null : change.from && !hasRims(change.from, this.wallet) ? itemById(rimsId(change.from))! : change.coat && !hasCoat(change.coat, this.wallet) ? itemById(rimCoatId(change.coat))! : null
    if (!this.wish && !given) {
      chooseRims(this.car, next)
      this.act.changed()
    }
    this.act.show(paintOf(this.car).color, next)
  }
  private rubber(kind: string) {
    this.wish = null
    const { tyres: _, ...rest } = buildFor(this.car, this.wallet)
    if (kind === 'own') chooseBuild(this.car, rest)
    else if (hasTyres(this.car, kind, this.wallet)) chooseBuild(this.car, { ...rest, tyres: kind })
    else return void (this.wish = itemById(tyresId(this.car, kind))!)
    this.act.changed()
  }
  /** What the next runs are for. */
  private save() {
    const { wish } = this
    if (!wish) return
    setGoal(wish.id)
    this.act.did('goal-set')
    this.act.changed()
    this.note = `Saving for ${wish.name}. Every run says how far it is.`
  }
  private wear(p: Paint) {
    choosePaint(this.car, p.id)
    this.act.changed()
  }
  private move(stat: Stat, by: 1 | -1) {
    this.wish = null
    if (movePoint(this.car, stat, by, this.wallet)) return this.act.changed()
    const mine = pointsOf(this.car, this.wallet)
    // Out of points: the next one is for sale.
    if (by > 0 && mine < workshop.most && spentOn(buildFor(this.car, this.wallet).points) >= mine) this.wish = itemById(pointId(this.car, mine + 1)) ?? null
  }
  private set(points: Points) {
    this.wish = null
    chooseBuild(this.car, { ...buildFor(this.car, this.wallet), points })
    this.act.changed()
  }
  private swap(engine: string) {
    this.wish = null
    const { engine: _, ...rest } = buildFor(this.car, this.wallet)
    if (engine === this.car) chooseBuild(this.car, rest)
    else if (hasEngine(this.car, engine, this.wallet)) chooseBuild(this.car, { ...rest, engine })
    else return void (this.wish = itemById(engineId(this.car, engine))!)
    this.act.changed()
    this.act.hear()
  }
  private buy() {
    const { wish } = this
    if (!wish) return
    const got = this.wallet.spend(wish)
    if (!got.ok) {
      this.note = got.why === 'short' ? 'Not enough points yet.' : got.why === 'locked' ? 'The step before it comes first.' : 'That one is yours already.'
      return
    }
    this.wish = null
    this.act.did(wish.type === 'paint' ? 'buy-paint' : wish.type === 'rims' ? 'buy-rims' : wish.id.startsWith('engine-') ? 'buy-engine' : wish.id.startsWith('tyres-') ? 'buy-tyres' : 'buy-point')
    const p = paints.find((x) => x.item === wish.id)
    this.note = p ? `${title(wish.name)} is yours.` : wish.id.startsWith('point-') ? 'One more point to give out.' : wish.id.startsWith('engine-') ? `${title(wish.name)} is in.` : `${title(wish.name)} are on.`
    if (p) this.wear(p)
    else if (wish.id.startsWith('engine-')) this.swap(wish.id.split('-')[2])
    else if (wish.id.startsWith('tyres-')) this.rubber(wish.id.split('-')[2])
    else if (wish.id.startsWith('rims-')) this.rims({ from: wish.id.split('-')[1] })
    else if (wish.id.startsWith('rimcoat-')) this.rims({ coat: wish.id.split('-')[1] })
  }

  private draw() {
    const { wallet: w, wish, tab } = this
    // The buttons are made again: whoever is on one of them stays there, and the list stays where it was.
    const at = this.root.contains(document.activeElement) ? JSON.stringify({ ...(document.activeElement as HTMLElement).dataset }) : ''
    const down = this.root.querySelector('.goods')?.scrollTop ?? 0
    const short = wish ? wish.price - w.balance : 0
    const locked = !!wish?.after && !w.owns(wish.after)
    const goal = !!wish && savingFor(w)?.id === wish.id
    this.root.innerHTML = `
      <header><button data-turn="-1" aria-label="Previous car">‹</button><h2>${title(Object.values(cars).find((c) => c.id === this.car)!.name)}</h2><button data-turn="1" aria-label="Next car">›</button><p><b>${formatScore(w.balance)}</b> AP</p></header>
      <div class="picker">${tabs.map(([t, name]) => `<button data-tab="${t}" aria-pressed="${tab === t}">${name}</button>`).join('')}</div>
      <div class="goods">${tab === 'paint' ? this.coats() : tab === 'build' ? this.build() : tab === 'engine' ? this.engines() : tab === 'wheels' ? this.wheels() : this.voices()}</div>
      <p class="note" role="status">${this.note}</p>
      <div class="deal">${wish ? short > 0 && !locked
        ? `<button class="main" data-goal ${goal ? 'disabled' : ''}><i style="width:${Math.floor((w.balance / wish.price) * 100)}%"></i><span>${goal ? 'Your goal' : 'Save for it'}, ${formatScore(short)} AP to go</span></button>`
        : `<button class="main" data-buy ${locked ? 'disabled' : ''}>${locked ? 'The step before it comes first' : `Buy ${wish.name}, ${formatScore(wish.price)} AP`}</button>` : ''}<button class="${wish ? 'second' : 'main'}" data-done>Done</button></div>`
    this.root.querySelector('.goods')!.scrollTop = down
    if (at) ([...this.root.querySelectorAll<HTMLElement>('button')].find((b) => JSON.stringify({ ...b.dataset }) === at) ?? this.root.querySelector<HTMLElement>('[data-done]'))?.focus({ preventScroll: true })
  }
  private coats() {
    const now = paintOf(this.car)
    const coat = (p: Paint) => {
      const mine = has(p, this.goals, this.days, this.wallet)
      const item = p.item ? itemById(p.item)! : null
      return `<button data-paint="${p.id}" aria-pressed="${this.wish ? this.wish.id === p.item : p === now}" ${mine || item ? '' : 'disabled'}><i style="${p.color ? `background:${p.color}` : ''}"></i><b>${p.name}</b><span>${mine ? '' : item ? `${formatScore(item.price)} AP` : howTo(p)}</span></button>`
    }
    return `<div class="coats">${paints.filter((p) => p.item).map(coat).join('')}</div>
      <h3>Earned by driving, never sold</h3><p class="sub">${this.goals} highway goals so far, longest streak ${this.days} ${this.days === 1 ? 'day' : 'days'}.</p>
      <div class="coats">${paints.filter((p) => !p.item).map(coat).join('')}</div>
      <h3>Instead of wheels</h3>${legs.got
        ? `<div class="recipes"><button data-legs="0" aria-pressed="${!legs.on}">Wheels</button><button data-legs="1" aria-pressed="${legs.on}">Bug legs</button></div><p class="sub">Every car, on any road. It drives the same.</p>`
        : '<p class="sub">There is something for those who cannot stay on the road. Spend some time on the grass.</p>'}`
  }
  private voices() {
    const now = soundOf(this.car)
    return `<div class="steps">${sounds.map((s) => `<button data-sound="${s.id}" aria-pressed="${s.id === now}"><b>${s.name}</b><span>${s.line}</span><em>${s.id === now ? 'in use' : ''}</em></button>`).join('')}</div>
      <p class="sub">Free, for every car. Only the sound changes: the car drives exactly as before.</p>`
  }
  private build() {
    if (!workshop.cars.includes(this.car)) return '<p class="sub">This one stays as it is. It falls over often enough.</p>'
    const { car, wallet } = this
    const { points, engine, tyres } = buildFor(car, wallet)
    const mine = pointsOf(car, wallet)
    const left = mine - spentOn(points)
    const next = mine < workshop.most ? itemById(pointId(car, mine + 1))! : null
    const row = (s: Stat) => {
      const n = points[s]
      const [name, line] = statNames[s]
      return `<li><b>${name}</b><span>${line}</span><button data-stat="${s}" data-by="-1" aria-label="Less ${name.toLowerCase()}" ${n ? '' : 'disabled'}>−</button><i role="img" aria-label="${n} of ${workshop.each}">${Array.from({ length: workshop.each }, (_, i) => `<u${i < n ? ' class="on"' : ''}></u>`).join('')}</i><button data-stat="${s}" data-by="1" aria-label="More ${name.toLowerCase()}" ${n < workshop.each && (left || next) ? '' : 'disabled'}>+</button></li>`
    }
    const open = spentOn(points) > workshop.free || !!engine || !!tyres
    return `<p class="left"><b>${left}</b> of ${mine} points left ${next ? `<button data-more aria-pressed="${this.wish?.id === next.id}">+1 point, ${formatScore(next.price)} AP</button>` : ''}</p>
      <div class="recipes">${recipes.map((r) => `<button data-recipe="${r.id}">${r.name}</button>`).join('')}<button data-recipe="none">Clear</button></div>
      <ul class="stats">${STATS.map(row).join('')}</ul>
      <p class="sub">${open ? '<b>Open class.</b> More than five points, another engine or other tyres: this car has boards of its own.' : 'Up to five points every car is on the same boards.'} The highway and the featured challenge use the standard car.</p>`
  }
  private engines() {
    if (!workshop.cars.includes(this.car)) return '<p class="sub">Nothing else fits in this one.</p>'
    const { car, wallet } = this
    const { engine } = buildFor(car, wallet)
    return `<div class="steps">${[car, ...Object.keys(workshop.engines).filter((e) => e !== car)].map((e) => {
      const now = e === (engine ?? car)
      const d = cars[e].drivetrain
      const heavy = e === car ? undefined : workshop.heavy[e]
      return `<button data-engine="${e}" aria-pressed="${this.wish ? this.wish.id === engineId(car, e) : now}"><b>${e === car ? 'Its own' : heavy ? 'The W16' : `From the ${title(cars[e].name).toLowerCase()}`}</b><span>${Math.round(d.power / 1000)} kW, up to ${formatScore(d.maxRpm)} rpm${heavy ? `, ${heavy.mass} kg more in the nose` : ''}</span><em>${now ? 'in use' : e === car || hasEngine(car, e, wallet) ? 'yours' : `${formatScore(workshop.engines[e])} AP`}</em></button>`
    }).join('')}</div><p class="sub">Another engine puts this car in the open class, with boards of its own.</p>`
  }
  private wheels() {
    const { car, wallet, wish } = this
    const on = rimsFor(car, wallet)
    const tag = (id: string, now: boolean) => `aria-pressed="${wish ? wish.id === id : now}"`
    const price = (id: string, now: boolean) => (now ? 'in use' : wallet.owns(id) ? 'yours' : itemById(id) ? `${formatScore(itemById(id)!.price)} AP` : 'day 7')
    const { tyres } = buildFor(car, wallet)
    const rims = !Object.hasOwn(rimPrices, car) ? '<p class="sub">This one keeps its own wheels.</p>' : `<div class="coats"><button data-rims="own" ${tag('', !on.from)}><b>Its own</b><span>${on.from ? 'yours' : 'in use'}</span></button>${Object.keys(rimPrices).filter((f) => f !== car).map((f) => `<button data-rims="${f}" ${tag(rimsId(f), on.from === f)}><b>${title(cars[f].name)}</b><span>${price(rimsId(f), on.from === f)}</span></button>`).join('')}</div>
      <h3>Their colour</h3><div class="coats"><button data-coat="own" ${tag('', !on.coat)}><b>As made</b><span>${on.coat ? 'yours' : 'in use'}</span></button>${Object.entries(rimCoats).map(([c, { color }]) => `<button data-coat="${c}" ${tag(rimCoatId(c), on.coat === c)}><i style="background:${color}"></i><b>${title(c)}</b><span>${price(rimCoatId(c), on.coat === c)}</span></button>`).join('')}</div>
      <p class="sub">Only looks. Bought once, for every car with four wheels.</p>`
    const rubber = !workshop.cars.includes(car) ? '' : `<h3>Tyres</h3><div class="steps"><button data-tyres="own" ${tag('', !tyres)}><b>Its own</b><span>the ones it came on</span><em>${tyres ? 'yours' : 'in use'}</em></button>${Object.keys(workshop.tyres).map((t) => `<button data-tyres="${t}" ${tag(tyresId(car, t), tyres === t)}><b>${tyreNames[t][0]}</b><span>${tyreNames[t][1]}</span><em>${price(tyresId(car, t), tyres === t)}</em></button>`).join('')}</div>
      <p class="sub">Tyres change how it drives: open class, with boards of its own.</p>`
    return `<h3>Rims</h3>${rims}${rubber}`
  }
}
