/**
 * What changes on its own, and how often. A board that lasts a day is empty most of the day:
 * these last long enough for people to meet on them. UTC, the same moment everywhere.
 */
export const EVERY = { daily: 7, rush: 7, dare: 3 } as const
export type Everyday = keyof typeof EVERY
const DAY = 86_400_000
/** 5 January 1970, a Monday: whole weeks from here begin on Mondays. */
const MONDAY = 4

const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)
const number = (day: string) => Math.round(Date.parse(day) / DAY)
/** Which one it is, counted from the first, and how long each lasts. */
export const turnOf = (kind: Everyday, day: string) => Math.floor((number(day) - MONDAY) / EVERY[kind])
/** The first day of the period a day is in. It names the road, its links and its board. */
export const startOf = (kind: Everyday, day: string) => iso(turnOf(kind, day) * EVERY[kind] + MONDAY)
/** The first day that is not in it any more. */
export const endOf = (kind: Everyday, day: string) => iso((turnOf(kind, day) + 1) * EVERY[kind] + MONDAY)
/** What there is now. */
export const current = (kind: Everyday, now = Date.now()) => startOf(kind, iso(Math.floor(now / DAY)))

/** For people: how long it is still there. */
export function left(kind: Everyday, now = Date.now()) {
  const hours = Math.max(1, Math.ceil((Date.parse(endOf(kind, current(kind, now))) - now) / 3_600_000))
  return hours > 48 ? `${Math.floor(hours / 24)} days left` : `${hours} h left`
}
