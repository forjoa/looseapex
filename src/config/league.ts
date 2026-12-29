/** What a league may be. The game and the server read the same numbers. */
export const league = {
  /** Letters and digits nobody mistakes for one another, and how many of them make a code. */
  letters: '23456789ABCDEFGHJKMNPQRSTUVWXYZ',
  length: 6,
  /** People in one league, and leagues for one person. */
  members: 50,
  each: 5,
  /** Longest name, characters. */
  name: 24,
  /** Seconds of driving a day that are paid, per person: more than anybody drives, less than a machine would. */
  day: 4 * 3600,
  /** Seconds of driving on top of the time since joining: runs can have been waiting for a connection. */
  grace: 1800,
  /** Days a road of the day still counts, for whoever was offline. */
  late: 7,
} as const

/** A code as somebody typed it, or null. */
export function cleanCode(text: unknown): string | null {
  if (typeof text !== 'string' || text.length > 40) return null
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return code.length === league.length && [...code].every((c) => league.letters.includes(c)) ? code : null
}

/** The Monday a week began with, UTC. */
export function weekOf(now = Date.now()) {
  const d = new Date(now)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7))).toISOString().slice(0, 10)
}
