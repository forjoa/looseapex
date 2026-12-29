import { cars } from '../config/cars.ts'
import { itemById, powerId, tuning, type Item } from '../config/economy.ts'
import { chooseStep, stepOf, stepsOwned } from '../garage.ts'
import { choosePaint, has, howTo, paintOf, paints, type Paint } from '../paints.ts'
import { chooseSound, soundOf, sounds, type SoundId } from '../sounds.ts'
import type { Wallet } from '../wallet.ts'
import { formatScore } from './hud.ts'
import './garage.css'

export interface GarageActions {
  /** Shows the car in a colour, bought or not. */
  show(paint: string | null): void
  /** The next car, or the one before. */
  turn(by: number): string
  changed(): void
  /** Its engine, up and down once. */
  hear(): void
  hush(): void
}
const title = (s: string) => s.replace(/^the /, '').replace(/^./, (l) => l.toUpperCase())

/** Paints and power for the car on show. Fetched when it is first opened. */
export class GaragePanel {
  readonly root = document.createElement('section')
  private wallet: Wallet
  private act: GarageActions
  private car: string
  private goals: number
  private days: number
  private tab: 'paint' | 'power' | 'sound' = 'paint'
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
    this.draw()
    this.root.querySelector<HTMLElement>('[data-tab][aria-pressed=true]')?.focus({ preventScroll: true })
  }
  /** Says whether there was anything to close. A colour that was only tried on comes off again. */
  close() {
    const open = !this.root.hidden
    this.root.hidden = true
    if (open) {
      this.reset()
      this.act.hush()
    }
    return open
  }
  private reset() {
    this.wish = null
    this.note = ''
    this.act.show(paintOf(this.car).color)
  }

  private tap(d: DOMStringMap) {
    this.note = ''
    if (d.done !== undefined) return void this.close()
    if (d.tab) {
      this.tab = d.tab as typeof this.tab
      this.reset()
    } else if (d.turn) {
      this.car = this.act.turn(Number(d.turn))
      this.reset()
    } else if (d.paint) this.paint(paints.find((p) => p.id === d.paint)!)
    else if (d.step) this.power(Number(d.step))
    else if (d.sound) {
      chooseSound(this.car, d.sound as SoundId)
      this.act.hear()
    }
    else if (d.buy !== undefined) this.buy()
    this.draw()
  }
  private paint(p: Paint) {
    const mine = has(p, this.goals, this.days, this.wallet)
    this.wish = mine ? null : itemById(p.item!)!
    if (mine) this.wear(p)
    this.act.show(p.color)
  }
  private wear(p: Paint) {
    choosePaint(this.car, p.id)
    this.act.changed()
  }
  private power(step: number) {
    const mine = stepsOwned(this.car, this.wallet)
    this.wish = null
    if (step <= mine) {
      chooseStep(this.car, step)
      this.act.changed()
    } else this.wish = itemById(powerId(this.car, step))!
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
    this.note = `${title(wish.name)} is yours.`
    const p = paints.find((x) => x.item === wish.id)
    if (p) this.wear(p)
    else {
      chooseStep(this.car, stepsOwned(this.car, this.wallet))
      this.act.changed()
    }
  }

  private draw() {
    const { wallet: w, wish, tab } = this
    // The buttons are made again: whoever is on one of them stays there, and the list stays where it was.
    const at = this.root.contains(document.activeElement) ? JSON.stringify({ ...(document.activeElement as HTMLElement).dataset }) : ''
    const down = this.root.querySelector('.goods')?.scrollTop ?? 0
    const short = wish ? wish.price - w.balance : 0
    const locked = !!wish?.after && !w.owns(wish.after)
    this.root.innerHTML = `
      <header><button data-turn="-1" aria-label="Previous car">‹</button><h2>${title(Object.values(cars).find((c) => c.id === this.car)!.name)}</h2><button data-turn="1" aria-label="Next car">›</button><p><b>${formatScore(w.balance)}</b> AP</p></header>
      <div class="picker"><button data-tab="paint" aria-pressed="${tab === 'paint'}">Paint</button><button data-tab="power" aria-pressed="${tab === 'power'}">Power</button><button data-tab="sound" aria-pressed="${tab === 'sound'}">Sound</button></div>
      <div class="goods">${tab === 'paint' ? this.coats() : tab === 'power' ? this.steps() : this.engines()}</div>
      <p class="note" role="status">${this.note}</p>
      <div class="deal">${wish ? `<button class="main" data-buy ${short > 0 || locked ? 'disabled' : ''}>${locked ? 'The step before it comes first' : short > 0 ? `${formatScore(short)} AP to go` : `Buy ${wish.name}, ${formatScore(wish.price)} AP`}</button>` : ''}<button class="${wish ? 'second' : 'main'}" data-done>Done</button></div>`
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
      <div class="coats">${paints.filter((p) => !p.item).map(coat).join('')}</div>`
  }
  private engines() {
    const now = soundOf(this.car)
    return `<div class="steps">${sounds.map((s) => `<button data-sound="${s.id}" aria-pressed="${s.id === now}"><b>${s.name}</b><span>${s.line}</span><em>${s.id === now ? 'in use' : ''}</em></button>`).join('')}</div>
      <p class="sub">Free, for every car. Only the sound changes: the car drives exactly as before.</p>`
  }
  private steps() {
    if (!tuning.cars.includes(this.car)) return '<p class="sub">This one stays as it is. It falls over often enough.</p>'
    const mine = stepsOwned(this.car, this.wallet)
    const now = stepOf(this.car, this.wallet)
    return `<div class="steps">${[1, ...tuning.power].map((k, i) => {
      const state = i <= mine ? (i === now ? 'in use' : 'yours') : `${formatScore(tuning.price[i - 1])} AP`
      return `<button data-step="${i}" aria-pressed="${this.wish ? this.wish.id === powerId(this.car, i) : i === now}"><b>${i ? `Power +${i}` : 'Standard'}</b><span>${i ? `${Math.round((k - 1) * 100)} % more` : 'as it came'}</span><em>${state}</em><i style="width:${Math.round((k / tuning.power[tuning.power.length - 1]) * 100)}%"></i></button>`
    }).join('')}</div>
      <p class="sub">For fun, not for places. Tuned cars have boards of their own, and are paid a little less for the same road. On the highway and in the daily challenge everybody drives the standard car.</p>`
  }
}
