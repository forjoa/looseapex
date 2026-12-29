import { cleanName } from './sim/player-name.ts'

const KEY = 'looseapex:player'

/** Who is driving, as far as anybody needs to know. */
export interface Player {
  /** Proves these runs are mine. Never shown, never in a link. */
  key: string
  name: string
  /** Known to a league of friends only: nothing goes on the public boards until they post there themselves. */
  friends?: true
}

/** For where nothing can be stored: the name lasts for this visit. */
let visitor: Player | null = null

export function loadPlayer(): Player | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return p && typeof p.key === 'string' && cleanName(p.name) ? p : visitor
  } catch {
    return visitor
  }
}
export function savePlayer(p: Player | null) {
  visitor = p
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p))
    else localStorage.removeItem(KEY)
  } catch {
    // Private mode.
  }
}
/** The public half of the key: marks my own row. */
export async function publicId(key: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}
