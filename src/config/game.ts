export const game = {
  /**
   * Bump whenever a change makes the car drive differently, even slightly: runs inside links
   * are inputs, and only mean something on the physics they were driven on. A test pins it.
   */
  physics: 3,
  /** Seconds between countdown beats. Short, because it also runs on every restart. */
  countdownBeat: 0.55,
  countdownBeats: 3,
  /** Seconds added to the clock for going back to the last checkpoint. */
  respawnPenalty: 5,
  /** Gate posts stand this far outside the road edge; passing between them counts. */
  gateMargin: 3,
  /** Seconds on the roof (or stuck off the map) before the car is put back for you. */
  autoRespawn: 2,
  /** Ghosts longer than this are not saved, seconds. */
  maxGhost: 600,
} as const
