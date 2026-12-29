import { cleanName } from './sim/player-name.ts'

const KEY = 'looseapex:player'

/** Who is driving, as far as anybody needs to know. */
export interface Player {
  /** Proves these runs are mine. Never shown, never in a link. */
  key: string
  name: string
}

export function loadPlayer(): Player | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return p && typeof p.key === 'string' && cleanName(p.name) ? p : null
  } catch {
    return null
  }
}
export function savePlayer(p: Player | null) {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p))
    else localStorage.removeItem(KEY)
  } catch {
    // Private mode: the name lasts for this visit.
  }
}
/** The public half of the key: marks my own row. */
export async function publicId(key: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}
