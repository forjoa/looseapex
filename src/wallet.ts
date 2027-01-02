import { EARNED, economy, type Item, type Reason } from './config/economy.ts'
import { sumOf, type Earnings } from './sim/meter.ts'

/** One line of the ledger. Amounts are whole points: plus is earned, minus is spent. */
export interface Entry {
  n: number
  /** Milliseconds, this device's clock. */
  at: number
  amount: number
  /** What it was earned with, 'spend', or 'refund' for something that is not sold any more. */
  why: Earnings | 'spend' | 'refund'
  /** The road and the car, or the id of what was bought. */
  what: string
}
interface Saved {
  version: number
  /** The name on the boards, if there is one: the wallet belongs to whoever drives here. */
  name: string
  earned: number
  spent: number
  /** Number of the last entry. */
  n: number
  /** Lifetime sums: these stay when the old lines go. */
  by: Record<Reason, number>
  /** The newest lines, oldest first. */
  entries: Entry[]
  /** Ids of what has been bought. */
  owned: string[]
}

export const VERSION = 2
/** Lines kept. The sums know about the rest. */
export const KEEP = 60
const KEY = 'looseapex:wallet'

const none = () => Object.fromEntries(EARNED.map((r) => [r, 0])) as Record<Reason, number>
const empty = (): Saved => ({ version: VERSION, name: '', earned: 0, spent: 0, n: 0, by: none(), entries: [], owned: [] })
const whole = (v: unknown) => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : 0)

/** What each version needs to become the next one. A new shape of the wallet adds a line here, and nobody loses a point. */
const steps: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  // Before there was a ledger there was nothing but the player's name.
  0: (old) => ({ ...empty(), name: typeof old.name === 'string' ? old.name : '', version: 1 }),
  // The steps of power became points to give out: whoever had bought one gets back what it cost.
  1: (old) => {
    const owned = Array.isArray(old.owned) ? old.owned.filter((id) => typeof id === 'string') : []
    const cost: Record<string, number> = { 1: 4000, 2: 10_000, 3: 22_000 }
    const back = [...new Set(owned)].reduce((sum, id) => sum + (cost[id.match(/^power-[a-z]+-([123])$/)?.[1] ?? ''] ?? 0), 0)
    const n = whole(old.n) + (back ? 1 : 0)
    return {
      ...old, version: 2, n,
      spent: Math.max(0, whole(old.spent) - back),
      owned: owned.filter((id) => !id.startsWith('power-')),
      entries: [...(Array.isArray(old.entries) ? old.entries : []), ...(back ? [{ n, at: Date.now(), amount: back, why: 'refund', what: 'power steps, now points' }] : [])],
    }
  },
}

/** Any older wallet in today's shape. One from a newer version of the game is left alone: null. */
export function migrate(v: unknown): Saved | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return empty()
  let s = v as Record<string, unknown>
  let at = whole(s.version)
  if (at > VERSION) return null
  for (; at < VERSION; at++) s = steps[at](s)
  const by = none()
  for (const r of EARNED) by[r] = whole((s.by as Record<string, unknown> | undefined)?.[r])
  const earned = whole(s.earned)
  return {
    version: VERSION, name: typeof s.name === 'string' ? s.name : '', by, earned, n: whole(s.n),
    // Never below nothing, whatever somebody has done to the file.
    spent: Math.min(earned, whole(s.spent)),
    entries: Array.isArray(s.entries) ? s.entries.filter((e) => e && Number.isSafeInteger(e.amount) && Number.isFinite(e.at)).slice(-KEEP) : [],
    owned: Array.isArray(s.owned) ? [...new Set(s.owned.filter((id) => typeof id === 'string'))] : [],
  }
}

export type Bought = { ok: true; balance: number } | { ok: false; why: 'short' | 'owned' | 'locked' }

/**
 * The player's points on this device. A ledger: every change is a line with a reason, and the
 * balance is what was earned minus what was spent, never a number of its own. It is a wallet for
 * the garage and not a score: leagues count points on the server, from the runs themselves.
 */
export class Wallet {
  private s: Saved
  /** Set when the stored wallet is from a newer version: nothing is written over it. */
  private foreign = false
  onChange: () => void = () => {}

  constructor() {
    this.s = empty()
    this.read()
  }

  /** Another tab may have earned something since. */
  private read() {
    let raw: string | null
    try {
      raw = localStorage.getItem(KEY)
    } catch {
      // Private mode: what is in memory is all there is.
      return
    }
    if (!raw) return
    try {
      const s = migrate(JSON.parse(raw))
      this.foreign = !s
      if (s) this.s = s
    } catch {
      // Not readable at all. Keep the remains for whoever wants to look, and begin again.
      this.store(`${KEY}:broken`, raw)
    }
  }
  private store(key: string, text: string) {
    try {
      localStorage.setItem(key, text)
    } catch {
      // Full or private: it lasts for this visit.
    }
  }
  private write(amount: number, why: Entry['why'], what: string) {
    const { s } = this
    s.entries = [...s.entries, { n: ++s.n, at: Date.now(), amount, why, what }].slice(-KEEP)
    if (!this.foreign) this.store(KEY, JSON.stringify(s))
    this.onChange()
  }

  get balance() {
    return this.s.earned - this.s.spent
  }
  get earned() {
    return this.s.earned
  }
  get spent() {
    return this.s.spent
  }
  /** Lifetime points per reason. */
  get by(): Readonly<Record<Reason, number>> {
    return this.s.by
  }
  /** Newest first. */
  get entries(): readonly Entry[] {
    return [...this.s.entries].reverse()
  }
  get name() {
    return this.s.name
  }
  owns(id: string) {
    return this.s.owned.includes(id)
  }

  setName(name: string) {
    this.read()
    if (this.s.name === name) return
    this.s.name = name
    if (!this.foreign) this.store(KEY, JSON.stringify(this.s))
  }

  /** Pays a run in. what: road and car. Returns what was added. */
  earn(e: Earnings, what: string) {
    const clean: Earnings = {}
    for (const r of EARNED) if (whole(e[r])) clean[r] = e[r]
    const amount = sumOf(clean)
    if (!amount) return 0
    this.read()
    this.s.earned += amount
    for (const [r, n] of Object.entries(clean)) this.s.by[r as Reason] += n
    this.write(amount, clean, what)
    return amount
  }

  /** Buys one item, once. Nothing changes unless all of it does. */
  spend(item: Item): Bought {
    this.read()
    if (!Number.isSafeInteger(item.price) || item.price < 0) throw new Error(`price of ${item.id}`)
    if (this.owns(item.id)) return { ok: false, why: 'owned' }
    if (item.after && !this.owns(item.after)) return { ok: false, why: 'locked' }
    if (this.balance < item.price) return { ok: false, why: 'short' }
    this.s.spent += item.price
    this.s.owned = [...this.s.owned, item.id]
    this.write(-item.price, 'spend', item.id)
    return { ok: true, balance: this.balance }
  }

  /** Something that is earned and never sold. */
  grant(id: string) {
    this.read()
    if (this.owns(id)) return
    this.s.owned = [...this.s.owned, id]
    if (!this.foreign) this.store(KEY, JSON.stringify(this.s))
    this.onChange()
  }

  /** Points for what was done before there were any, once per device. */
  welcome(points: number) {
    this.read()
    if (this.s.n || !points) return 0
    return this.earn({ welcome: points }, 'before there were points')
  }
}

/** The wallet of this device. Goals and days from before there were points are paid the first time. */
export function openWallet(goals: number, days: number) {
  const w = new Wallet()
  const { goal, day, most } = economy.welcome
  w.welcome(Math.min(most, goals * goal + days * day))
  return w
}
