import type { StageConfig } from './config/stage.ts'
import { boardOf } from './sim/board-id.ts'
import { cleanName } from './sim/player-name.ts'

/** The server that drives submitted runs again. VITE_BOARD points a build somewhere else. */
export const SERVER = import.meta.env.VITE_BOARD ?? 'https://looseapex.vercel.app'
const KEY = 'looseapex:player'

export interface Row {
  player: string
  name: string
  car: string
  ticks: number
  score: number | null
  place: number
  /** When it was driven, UTC. */
  day?: string
}
export interface Standings {
  total: number
  /** False once the day is over: still there to read and race, closed for new runs. */
  open: boolean
  rows: Row[]
  /** Bests from older versions of the game. They cannot be raced: the cars drive differently now. */
  before?: Row[]
}

interface Player {
  /** Proves these runs are mine. Never shown, never in a link. */
  key: string
  name: string
}

/** Looking from one board to the next and back should not ask twice. */
const seen = new Map<string, { at: number; standings: Standings }>()
const FRESH = 30_000

/** Leaderboard of one stage. Nothing is sent until the player has chosen a name. */
export class Board {
  readonly id: string
  /** Public half of the key: marks my own row. */
  me = ''
  private player: Player | null

  constructor(stage: StageConfig) {
    this.id = boardOf(stage)
    this.player = load()
  }

  get name() {
    return this.player?.name ?? ''
  }

  /** today: only bests set today. */
  async standings(today = false): Promise<Standings> {
    await this.identify()
    const path = `/api/board?${new URLSearchParams({ board: this.id, ...(this.me && { player: this.me }), ...(today && { today: '1' }) })}`
    const known = seen.get(path)
    if (known && Date.now() - known.at < FRESH) return known.standings
    const standings = await ask<Standings>(path)
    seen.set(path, { at: Date.now(), standings })
    return standings
  }

  async trace(player: string): Promise<string> {
    return (await ask<{ trace: string }>(`/api/run?${new URLSearchParams({ board: this.id, player })}`)).trace
  }

  /** Puts the run on the board under this name, and remembers the name for the next ones. */
  async submit(text: string, trace: string): Promise<Standings> {
    const name = cleanName(text)
    if (!name) throw new Error('name')
    const key = this.player?.key ?? crypto.randomUUID()
    const s = await ask<Standings>('/api/run', { board: this.id, key, name, trace })
    seen.clear()
    this.player = { key, name }
    try {
      localStorage.setItem(KEY, JSON.stringify(this.player))
    } catch {
      // Private mode: the name lasts for this visit.
    }
    await this.identify()
    return s
  }

  /** Takes all my runs off every board and forgets the name. */
  async leave() {
    if (!this.player) return
    await ask('/api/forget', { key: this.player.key })
    seen.clear()
    this.player = null
    this.me = ''
    localStorage.removeItem(KEY)
  }

  private async identify() {
    if (!this.player || this.me) return
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.player.key))
    this.me = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
  }
}

function load(): Player | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return p && typeof p.key === 'string' && cleanName(p.name) ? p : null
  } catch {
    return null
  }
}

async function ask<T>(path: string, body?: object): Promise<T> {
  // text/plain keeps the browser from asking the server for permission first.
  const r = await fetch(SERVER + path, { signal: AbortSignal.timeout(20_000), ...(body && { method: 'POST', body: JSON.stringify(body) }) })
  const answer = await r.json()
  if (!r.ok) throw new Error(answer.error ?? 'server')
  return answer
}

const reasons: Record<string, string> = {
  name: 'Use a name with letters or numbers.',
  closed: 'This day is over, its board is closed.',
  version: 'The game has been updated. Reload the page and drive it again.',
  invalid: 'The server could not repeat this run.',
  copy: 'That exact run is already on the board.',
  'slow down': 'Too many runs at once. Try again in a minute.',
}
export const explain = (e: unknown) => reasons[(e as Error).message] ?? 'The board cannot be reached right now. Your run is safe here.'
