import { isCruise } from './cruises.ts'

/** Four ways to drive, and what each one asks for: said in the menu and again before the start. */
export type ModeId = 'attack' | 'drift' | 'highway' | 'cruise'
export interface Mode {
  id: ModeId
  name: string
  /** What it is, one line, in the menu. */
  line: string
}
export const modes: readonly Mode[] = [
  { id: 'attack', name: 'Time attack', line: 'You against the clock. The fastest time wins.' },
  { id: 'drift', name: 'Drift', line: 'Slide sideways for points before the time runs out.' },
  { id: 'highway', name: 'Highway', line: 'Weave through traffic. One crash and it is over.' },
  { id: 'cruise', name: 'Cruise', line: 'Just drive. No clock, no score, your music.' },
]

const highway = ['highway', 'rush']
/** Everywhere that is not a mode of its own is a road against the clock. */
export const modeOf = (place: string, arena: boolean): ModeId => (isCruise(place) ? 'cruise' : highway.includes(place) ? 'highway' : arena ? 'drift' : 'attack')

/** What to do, while the lights count down. */
export const goalOf = (mode: ModeId, circuit = false) =>
  ({
    attack: circuit ? 'One clean lap, as fast as you can' : 'Reach the finish as fast as you can',
    drift: 'Slide around inside the ring, a full circle fills it',
    highway: 'Pass cars as close as you dare, do not crash',
    cruise: '',
  })[mode]
