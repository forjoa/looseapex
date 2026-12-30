/** What text by a player may look like where others read it, or null. Same rule in the browser and on the server. */
export function cleanText(text: unknown, most: number): string | null {
  if (typeof text !== 'string' || text.length > 200) return null
  const name = text.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim()
  // Stacked accents climb out of their row.
  return /[\p{L}\p{N}]/u.test(name) && !/\p{M}{3}/u.test(name) ? [...name].slice(0, most).join('').trim() : null
}
/** What two names have in common if people would take them for the same one: no accents, capitals or gaps. */
export const handleOf = (name: string) => name.normalize('NFKD').replace(/[\p{M} ._-]/gu, '').toLowerCase() || name
/** A name on the boards. */
export const cleanName = (text: unknown) => cleanText(text, 16)
