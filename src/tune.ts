import type { Audio } from './audio/audio.ts'
import { styles } from './audio/music.ts'
import type { ModeId } from './config/modes.ts'
import type { Race } from './sim/race.ts'

/** The game's own music off the highway: the faster or the wider the car goes, the more of it there is. */
export class Tune {
  private audio: Audio
  private race: Race
  private mode: ModeId
  /** 0..1, or 0 while something else plays. */
  level = 0

  constructor(audio: Audio, race: Race, mode: ModeId) {
    this.audio = audio
    this.race = race
    this.mode = mode
  }

  frame(elapsed: number) {
    const { music } = this.audio
    if (!music) return
    const { race, level, mode } = this
    music.style = styles[mode]
    // Under the engine, not over it: here people listen to the tyres.
    music.setVolume(level * 0.8)
    music.play(level > 0 && race.phase !== 'waiting')
    const { drift, vehicle } = race
    const hot = race.phase !== 'racing' ? 0.1 : drift ? (drift.sliding ? 0.45 : 0.15) + Math.min(0.5, drift.multiplier / 12) : Math.min(1, Math.abs(vehicle.forwardSpeed) / 45)
    music.heat += (hot - music.heat) * Math.min(1, elapsed * 1.5)
  }
}
