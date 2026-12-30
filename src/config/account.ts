/** What an account may be. The game and the server read the same numbers. */
export const account = {
  /** Characters of a password. */
  shortest: 8,
  longest: 100,
  /** Wrong passwords for one name in a quarter of an hour. */
  tries: 10,
  /** Characters of saved progress. */
  room: 60_000,
} as const
