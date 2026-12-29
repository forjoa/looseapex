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
  private ear: { open: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode } | null = null

  constructor(car: string, seconds: number, voice: string | null = null) {
    this.ctx = new OfflineAudioContext(2, Math.ceil(RATE * seconds), RATE)
    Object.defineProperty(this.ctx, 'currentTime', { get: () => this.now })
    this.audio = new Audio(car, voice)
    // A clip has its sound, whatever this player has turned down.
    this.audio.setVolume(1, 1, 1)
    this.audio.load()
    this.audio.unlock(this.ctx)
  }

  at(seconds: number) {
    this.now = seconds
  }

  /** From now on it is heard from beside the road, or from up in the air. `cut`: at once, with the picture. */
  hear(h: { gain: number; open: number; pan: number; pitch: number; air: number }, cut: boolean) {
    const { ctx, audio, now } = this
    if (!this.ear) {
      const ear = (this.ear = { open: new BiquadFilterNode(ctx, { frequency: h.open, Q: 0.3 }), gain: new GainNode(ctx, { gain: h.gain }), pan: new StereoPannerNode(ctx, { pan: h.pan }) })
      ear.open.connect(ear.gain).connect(ear.pan)
      audio.via(ear.open, ear.pan)
    }
    // Quick enough for a cut, slow enough not to click.
    const tau = cut ? 0.006 : 0.03
    this.ear.open.frequency.setTargetAtTime(h.open, now, tau)
    this.ear.gain.gain.setTargetAtTime(h.gain, now, tau)
    this.ear.pan.pan.setTargetAtTime(h.pan, now, tau)
    audio.engine!.pitch = h.pitch
    audio.air = h.air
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
