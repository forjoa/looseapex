/** What a name on the board may look like, or null. Same rule in the browser and on the server. */
export function cleanName(text: unknown): string | null {
  if (typeof text !== 'string' || text.length > 200) return null
  const name = text.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim()
  // Stacked accents climb out of their row.
  return /[\p{L}\p{N}]/u.test(name) && !/\p{M}{3}/u.test(name) ? [...name].slice(0, 16).join('').trim() : null
}
