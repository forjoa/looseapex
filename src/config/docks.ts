// The docks. Drifting where it is flat, wide and nobody sleeps: a container terminal in a Japanese
// port. The rules of the bowl, asphalt from wall to wall, and steel boxes to go round.
import { straight, type StageConfig } from './stage.ts'

export const theDocks: StageConfig = {
  id: 'the docks',
  name: 'the docks',
  title: 'docks 港',
  version: 1,
  seed: 35,
  startAt: 34,
  finishBeforeEnd: 4,
  mood: 'harbour',
  sections: [{ surface: 'asphalt', width: 12, pieces: [straight(70, 0)] }],
  land: { kind: 'port' },
  sea: { level: -4.5, lighthouse: 0, houses: [] },
  arena: {
    x: 0, z: 146, radius: 82, asphalt: 82, seconds: 60,
    zones: [[0, -6], [44, 26], [-42, 30], [-46, -30], [46, -30], [0, 54]],
    zoneRadius: 15, barrel: 1.3,
  },
}
