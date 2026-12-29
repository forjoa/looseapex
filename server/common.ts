import { createHash } from 'node:crypto'

/** Parameterised query in, rows out. Neon in production, PGlite in tests. */
export type Sql = (text: string, params: unknown[]) => Promise<Record<string, unknown>[]>

export const KEY = /^[\w-]{20,64}$/
export const PLAYER = /^[0-9a-f]{32}$/
export const playerOf = (key: string) => createHash('sha256').update(key).digest('hex').slice(0, 32)

/** An answer that is a no. The code is for the game, which has the words. */
export class Refusal extends Error {
  status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}

/** Replays cost CPU. Best effort, per instance, in memory only: addresses are never stored. */
const recent = new Map<string, number[]>()
export function limit(who: string, most = 20, ms = 60_000) {
  const now = Date.now()
  const times = (recent.get(who) ?? []).filter((t) => now - t < ms)
  if (times.length >= most) throw new Refusal(429, 'slow down')
  recent.set(who, [...times, now])
  if (recent.size > 5000) recent.clear()
}
