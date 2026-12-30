import { ask } from './board.ts'
import { RATES } from './config/economy.ts'
import { loadPlayer, publicId, savePlayer } from './player.ts'
import { cleanName } from './sim/player-name.ts'
import { encodeTrace, type Trace } from './sim/trace.ts'

export interface Member {
  player: string
  name: string
  points: number
  runs: number
}
export interface Best {
  board: string
  player: string
  car: string
  ticks: number
  score: number | null
}
export interface League {
  code: string
  name: string
  /** Points begin at nothing every Monday, UTC. */
  weekly: boolean
  /** Mine to change. */
  own: boolean
  /** The first day that counts, UTC. */
  since: string
  members: Member[]
  bests: Best[]
}
export interface Invitation {
  name: string
  members: number
  weekly: boolean
}
interface Waiting {
  board: string
  trace: string
  /** From before joining: a time to show, no points. */
  old?: true
}

const CACHE = 'looseapex:leagues'
const OUTBOX = 'looseapex:outbox'
/** Runs that wait for a connection: how many, and how many characters in all. The oldest go first. */
const MOST = 40
const ROOM = 400_000
/** No connection, or a server that is busy: these runs are sent again. Any other no is final. */
const later = (e: unknown) => !(e instanceof Error) || e.name !== 'Error' || ['server', 'slow down'].includes(e.message)

const read = <T>(key: string, otherwise: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return v && typeof v === 'object' && Array.isArray(v) === Array.isArray(otherwise) ? v : otherwise
  } catch {
    return otherwise
  }
}

/**
 * The leagues of this player. What was last seen is kept, so there is something to look at without
 * a connection, and finished runs wait in an outbox until the server has driven them again.
 */
export class Leagues {
  list: League[]
  /** When that was, milliseconds. */
  at: number
  /** Public half of the key: marks my own row. */
  me = ''
  private outbox: Waiting[]
  private busy = false
  private again = 0
  private wait = 0
  onChange: () => void = () => {}

  constructor() {
    const { at, list } = read<{ at?: number; list?: League[] }>(CACHE, {})
    this.list = Array.isArray(list) ? list : []
    this.at = Number(at) || 0
    this.outbox = read<Waiting[]>(OUTBOX, [])
    addEventListener('online', () => void this.send())
    void this.send()
  }

  get waiting() {
    return this.outbox.length
  }
  get name() {
    return loadPlayer()?.name ?? ''
  }

  private keep(key: string, v: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {
      // Private mode or full: it lasts for this visit.
    }
  }
  private async act(what: string, more: object = {}, as = '') {
    const old = loadPlayer()
    const key = old?.key ?? crypto.randomUUID()
    const name = as ? cleanName(as) : old?.name
    if (!name) throw new Error('name')
    const { leagues } = await ask<{ leagues: League[] }>('/api/league', { do: what, key, name, ...more })
    // Only now: a name nobody took is not a name yet.
    if (!old || old.name !== name) savePlayer({ key, name, ...(old?.account && { account: true as const }), ...((!old || old.friends) && { friends: true as const }) })
    this.me = await publicId(key)
    this.list = leagues
    this.at = Date.now()
    this.keep(CACHE, { at: this.at, list: leagues })
    this.onChange()
  }

  /** Runs first, so that the table already has them. */
  async refresh() {
    const player = loadPlayer()
    if (!player) return
    this.me = await publicId(player.key)
    await this.send()
    await this.act('mine')
  }
  look(code: string) {
    return ask<Invitation>(`/api/league?${new URLSearchParams({ code })}`)
  }
  create(name: string, title: string, weekly: boolean) {
    return this.act('create', { title, weekly }, name)
  }
  join(name: string, code: string) {
    return this.act('join', { code }, name)
  }
  leave(code: string) {
    return this.act('leave', { code })
  }
  setWeekly(code: string, weekly: boolean) {
    return this.act('weekly', { code, weekly })
  }
  remove(code: string, player: string) {
    return this.act('remove', { code, player })
  }

  /** Everything here is gone as well: the player has left the boards. */
  forget() {
    this.list = []
    this.outbox = []
    try {
      for (const k of [CACHE, OUTBOX]) localStorage.removeItem(k)
    } catch {
      // Nothing was kept.
    }
  }

  /** A finished run, for the global board and every league. True once it is counted, false while it waits, null where nobody has given a name yet. */
  async drove(board: string, trace: Trace, old = false): Promise<boolean | null> {
    if (!loadPlayer()) return null
    this.outbox.push({ board, trace: await encodeTrace(trace), ...(old && { old }) })
    let size = 0
    for (let i = this.outbox.length - 1; i >= 0; i--) {
      size += this.outbox[i].trace.length
      if (size > ROOM || this.outbox.length - i > MOST) {
        this.outbox = this.outbox.slice(i + 1)
        break
      }
    }
    this.keep(OUTBOX, this.outbox)
    await this.send()
    return !this.outbox.length
  }

  /** One at a time, oldest first, until the box is empty or the connection is gone. */
  private async send() {
    const player = loadPlayer()
    if (this.busy || !player || !this.outbox.length) return
    this.busy = true
    clearTimeout(this.again)
    try {
      while (this.outbox.length) {
        const run = this.outbox[0]
        try {
          await ask('/api/drive', { key: player.key, rates: RATES, ...run })
        } catch (e) {
          if (later(e)) {
            this.wait = Math.min(600, this.wait * 2 || 30)
            this.again = window.setTimeout(() => void this.send(), this.wait * 1000)
            return
          }
          // Counted already, or never going to be.
          console.info('league:', (e as Error).message)
        }
        this.wait = 0
        this.outbox = this.outbox.filter((w) => w !== run)
        this.keep(OUTBOX, this.outbox)
      }
    } finally {
      this.busy = false
      this.onChange()
    }
  }
}

const reasons: Record<string, string> = {
  name: 'Use a nickname with letters or numbers.',
  taken: 'Somebody already has that name. Try another one.',
  title: 'Give the league a name with letters or numbers.',
  'no league': 'There is no league with that code.',
  full: 'That league is full.',
  'too many': 'You are in five leagues already. Leave one first.',
  'not yours': 'Only the one who made the league can do that.',
  'slow down': 'Too many tries at once. Wait a minute.',
}
export const explain = (e: unknown) => reasons[(e as Error).message] ?? 'No connection to the leagues right now. Your runs wait here and are sent later.'
