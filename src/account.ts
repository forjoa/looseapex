import { ask } from './board.ts'
import { itemById } from './config/economy.ts'
import { readCollected } from './daily.ts'
import { callGuest, guestName, loadPlayer, savePlayer } from './player.ts'
import { KEEP, migrate, type Entry } from './wallet.ts'

/** What travels with an account. How this device looks, sounds and steers stays here, and so do ghosts: they are large. */
const TRAVELS = ['wallet', 'build', 'paint', 'paints', 'days', 'rush', 'dares', 'feats', 'sound', 'car', 'legs', 'rims', 'goal', 'daily'] as const
type Part = (typeof TRAVELS)[number]
export type Progress = Partial<Record<Part, string>>
/** What this device and the server last agreed on. */
interface Agreed {
  rev: number
  data: Progress
  marks: string[]
}
interface Sent {
  mark: string
  data: Progress
}
const AGREED = 'looseapex:synced'
const SENT = 'looseapex:sending'
/** Marks of the last saves inside a save: whoever never heard back can see that it did arrive. */
const MARKS = 8

const json = (text: string | null | undefined): unknown => {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}
const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, text: string | null) => {
  try {
    if (text === null) localStorage.removeItem(key)
    else localStorage.setItem(key, text)
  } catch {
    // Private mode: this visit only.
  }
}
const here = (): Progress => Object.fromEntries(TRAVELS.flatMap((k) => { const v = read(`looseapex:${k}`); return v === null ? [] : [[k, v]] }))
const put = (p: Progress) => { for (const k of TRAVELS) if (p[k] !== undefined) write(`looseapex:${k}`, p[k]) }
const same = (a: Progress, b: Progress) => TRAVELS.every((k) => a[k] === b[k])

/** Two wallets that were one: what each has earned and spent since then, on top of what they had. */
function wallets(theirs?: string, mine?: string, base?: string): string | undefined {
  const [a, b, o] = [theirs, mine, base].map((t) => migrate(json(t)))
  if (theirs === undefined || !b) return mine
  if (mine === undefined || !a || !o) return theirs
  const by = { ...a.by }
  for (const r of Object.keys(by) as (keyof typeof by)[]) by[r] += Math.max(0, b.by[r] - o.by[r])
  // Bought on both: paid once.
  const twice = b.owned.filter((id) => a.owned.includes(id) && !o.owned.includes(id)).reduce((sum, id) => sum + (itemById(id)?.price ?? 0), 0)
  const fresh = b.entries.filter((e: Entry) => e.n > o.n)
  const earned = a.earned + Math.max(0, b.earned - o.earned)
  const entries = [...a.entries, ...fresh].sort((x, y) => x.at - y.at).slice(-KEEP)
  return JSON.stringify({ ...a, by, earned, spent: Math.min(earned, a.spent + Math.max(0, b.spent - o.spent - twice)), n: a.n + Math.max(0, b.n - o.n), owned: [...new Set([...a.owned, ...b.owned])], entries })
}
const lists = (a?: string, b?: string) => JSON.stringify([...new Set([json(a), json(b)].flatMap((v) => (Array.isArray(v) ? v : [])))])
const maps = (a?: string, b?: string) => JSON.stringify({ ...(json(b) as object | null), ...(json(a) as object | null) })

/** Nothing anybody earned is lost, and nothing counts twice. For a choice, whoever changed it last is right. */
export function merge(theirs: Progress, mine: Progress, base: Progress = {}): Progress {
  const out: Progress = {}
  for (const k of TRAVELS) {
    const [a, b] = [theirs[k], mine[k]]
    if (a === undefined || b === undefined) out[k] = a ?? b
    else if (k === 'wallet') out[k] = wallets(a, b, base[k])
    else if (k === 'daily') {
      const [x, y] = [readCollected(a), readCollected(b)]
      out[k] = JSON.stringify({ n: Math.max(x.n, y.n), last: x.last > y.last ? x.last : y.last })
    } else if (k === 'feats' || k === 'paints') out[k] = lists(a, b)
    else if (k === 'days' || k === 'rush' || k === 'dares') out[k] = maps(a, b)
    else out[k] = b !== base[k] && base[k] !== undefined ? b : a
    if (out[k] === undefined) delete out[k]
  }
  return out
}

interface Remote {
  rev: number
  data: string | null
}
const open = (r: Remote) => (json(r.data) ?? { marks: [] }) as { marks: string[]; parts?: Progress }

/** A player with a password: the same progress on every device. Guests have all of it too, on theirs alone. */
export class Account {
  private busy = false
  /** When it was last safe on the server, milliseconds. */
  at = 0
  onChange: () => void = () => {}

  get name() {
    return loadPlayer()?.name ?? guestName()
  }
  get on() {
    return !!loadPlayer()?.account
  }
  private do<T>(what: string, more: object = {}) {
    return ask<T>('/api/account', { do: what, key: loadPlayer()?.key, ...more }, true)
  }

  async create(name: string, password: string) {
    const old = loadPlayer()
    const key = old?.key ?? crypto.randomUUID()
    const got = await ask<{ name: string }>('/api/account', { do: 'create', key, name, password })
    savePlayer({ key, name: got.name, account: true })
    for (const k of [AGREED, SENT]) write(k, null)
    await this.sync()
  }
  /** What was done here as a guest comes along. */
  async signIn(name: string, password: string) {
    const got = await ask<{ key: string; name: string } & Remote>('/api/account', { do: 'open', name, password })
    savePlayer({ key: got.key, name: got.name, account: true })
    write(SENT, null)
    this.take(got, {})
    await this.sync()
  }
  /** All of it is on the server first; then this device begins again as a guest. */
  async signOut() {
    await this.sync()
    if (!same(here(), this.agreed.data)) throw new Error('server')
    for (const k of TRAVELS) write(`looseapex:${k}`, null)
    for (const k of [AGREED, SENT, 'looseapex:leagues', 'looseapex:outbox', 'looseapex:guest']) write(k, null)
    savePlayer(null)
  }
  /** The server does not know this account any more. */
  lost() {
    const p = loadPlayer()
    if (p) callGuest(p.name)
    for (const k of [AGREED, SENT]) write(k, null)
    savePlayer(null)
  }
  async rename(name: string) {
    const p = loadPlayer()!
    const got = await this.do<{ name: string }>('name', { name })
    savePlayer({ ...p, name: got.name })
  }
  password(password: string) {
    return this.do('password', { password })
  }

  private get agreed(): Agreed {
    const v = json(read(AGREED)) as Agreed | null
    return v && Number.isSafeInteger(v.rev) && v.data && Array.isArray(v.marks) ? v : { rev: 0, data: {}, marks: [] }
  }
  private get sent(): Sent[] {
    const v = json(read(SENT))
    return Array.isArray(v) ? v : []
  }
  /** Puts what the server has together with what is here. Says whether anything here is different now. */
  private take(r: Remote, base?: Progress) {
    const { marks, parts = {} } = open(r)
    // One of ours may have arrived without an answer: then that is what both agreed on, not what came before it.
    base ??= this.sent.findLast((s) => marks.includes(s.mark))?.data ?? this.agreed.data
    const before = here()
    const now = merge(parts, before, base)
    put(now)
    write(AGREED, JSON.stringify({ rev: r.rev, data: parts, marks }))
    write(SENT, null)
    return !same(now, before)
  }

  /** Fetches what other devices did. Says whether anything here is different now. */
  async fetch() {
    if (!this.on || this.busy) return false
    const r = await this.do<Remote>('load')
    return r.rev !== this.agreed.rev && !this.busy && this.take(r)
  }

  /** Sends what is new here, if anything, on top of what others sent. */
  async sync() {
    if (!this.on || this.busy) return
    this.busy = true
    try {
      for (let tries = 0; tries < 4; tries++) {
        const { rev, data, marks: known } = this.agreed
        const now = here()
        if (same(now, data) && rev) break
        const mark = crypto.randomUUID().slice(0, 8)
        const marks = [...known, mark].slice(-MARKS)
        write(SENT, JSON.stringify([...this.sent, { mark, data: now }].slice(-3)))
        const r = await this.do<Partial<Remote> & { behind?: true }>('save', { rev, data: JSON.stringify({ marks, parts: now }) })
        if (r.behind) {
          this.take(r as Remote)
          continue
        }
        write(AGREED, JSON.stringify({ rev: r.rev, data: now, marks }))
        write(SENT, null)
      }
      this.at = Date.now()
    } finally {
      this.busy = false
      this.onChange()
    }
  }
}

const reasons: Record<string, string> = {
  name: 'Use a name with letters or numbers.',
  taken: 'Somebody already has that name. Try another one.',
  password: 'Use at least 8 characters, and not your name.',
  wrong: 'That name and password do not go together.',
  'have one': 'This device already has an account.',
  'slow down': 'Too many tries. Wait a quarter of an hour.',
}
export const explain = (e: unknown) => reasons[(e as Error).message] ?? 'No connection right now. Your progress is safe on this device.'
