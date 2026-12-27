import { Audio } from '../audio/audio.ts'

const RATE = 48000

/**
 * The game's own sound, played to a file. Everything in audio/ asks its context what time it is
 * and puts things down from there, so a context that says what it is told lays out the whole
 * clip first and plays it afterwards, as fast as it can. Works in every browser: pausing an
 * offline context on the way does not.
 */
export class Soundtrack {
  readonly audio: Audio
  private ctx: OfflineAudioContext
  private now = 0

  constructor(car: string, seconds: number) {
    this.ctx = new OfflineAudioContext(2, Math.ceil(RATE * seconds), RATE)
    Object.defineProperty(this.ctx, 'currentTime', { get: () => this.now })
    this.audio = new Audio(car)
    // A clip has its sound, whatever this player has turned down.
    this.audio.setVolume(1, 1, 1)
    this.audio.load()
    this.audio.unlock(this.ctx)
  }

  at(seconds: number) {
    this.now = seconds
  }

  /** The first `seconds` of it, as loud as it goes without breaking, and faded out over the last `fade`. */
  async render(seconds: number, fade: number): Promise<AudioBuffer> {
    const all = await this.ctx.startRendering()
    const length = Math.min(all.length, Math.round(seconds * RATE))
    const out = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: RATE })
    let peak = 0
    for (let c = 0; c < 2; c++) for (const v of all.getChannelData(c).subarray(0, length)) if (Math.abs(v) > peak) peak = Math.abs(v)
    const gain = Math.min(3, 0.89 / Math.max(peak, 1e-4))
    const [rise, fall] = [RATE * 0.04, RATE * fade]
    for (let c = 0; c < 2; c++) {
      const [from, to] = [all.getChannelData(c), out.getChannelData(c)]
      for (let i = 0; i < length; i++) to[i] = from[i] * gain * Math.min(1, i / rise, (length - i) / fall)
    }
    return out
  }
}
