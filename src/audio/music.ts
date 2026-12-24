/** Four chords, two bars each, as semitones from A. */
const chords = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]]
const TEMPO = 112
const SIXTEENTH = 60 / TEMPO / 4
const hz = (semitones: number) => 110 * 2 ** (semitones / 12)

/**
 * The highway's own tune, made up on the spot. It has layers, and the multiplier turns them
 * on: a bass line to begin with, everything at full tilt. A handful of short notes at a time,
 * so it costs next to nothing.
 */
export class Music {
  private ctx: AudioContext
  private out: GainNode
  private filter: BiquadFilterNode
  private noise: AudioBuffer
  private timer = 0
  private at = 0
  private step = 0
  /** 0..1 */
  heat = 0

  constructor(ctx: AudioContext, to: AudioNode, noise: AudioBuffer) {
    this.ctx = ctx
    this.noise = noise
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.frequency.value = 900
    this.out = ctx.createGain()
    this.out.gain.value = 0
    this.filter.connect(this.out).connect(to)
  }

  setVolume(v: number) {
    this.out.gain.setTargetAtTime(v * 0.75, this.ctx.currentTime, 0.1)
  }

  play(on: boolean) {
    if (on === !!this.timer) return
    if (!on) {
      clearInterval(this.timer)
      this.timer = 0
      return
    }
    this.step = 0
    this.at = this.ctx.currentTime + 0.08
    this.timer = window.setInterval(() => this.ahead(), 60)
  }

  /** The crash takes the top off everything. */
  muffle() {
    this.filter.frequency.cancelScheduledValues(this.ctx.currentTime)
    this.filter.frequency.setTargetAtTime(260, this.ctx.currentTime, 0.06)
    this.heat = 0
  }

  private ahead() {
    const { ctx } = this
    if (ctx.state !== 'running') return
    if (this.at < ctx.currentTime) this.at = ctx.currentTime + 0.05
    while (this.at < ctx.currentTime + 0.2) {
      this.note(this.step++, this.at)
      this.at += SIXTEENTH
    }
  }

  private note(step: number, t: number) {
    const { heat } = this
    const beat = step % 16
    const chord = chords[Math.floor(step / 32) % chords.length]
    this.filter.frequency.setTargetAtTime(700 + heat * 5200, t, 0.4)
    if (beat % 4 === 0) this.kick(t)
    if (beat % 2 === 0 || heat > 0.6) this.tone('sawtooth', hz(chord[0] - 12 + (beat % 8 === 6 ? 12 : 0)), t, 0.13, 0.2)
    if (heat > 0.12 && beat % 8 === 4) this.hiss(t, 1700, 0.13, 0.2)
    if (heat > 0.25 && beat % 4 === 2) this.hiss(t, 8000, 0.05, 0.09)
    if (heat > 0.4) this.tone('square', hz(chord[(step * 2 + (step >> 2)) % 3] + 24 + (step % 6 === 5 ? 12 : 0)), t, 0.1, 0.045)
    if (heat > 0.7 && beat === 0) for (const n of chord) this.tone('sawtooth', hz(n + 12), t, SIXTEENTH * 14, 0.035)
  }

  private envelope(t: number, length: number, level: number) {
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    g.connect(this.filter)
    return g
  }
  private tone(type: OscillatorType, freq: number, t: number, length: number, level: number) {
    const o = this.ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    o.connect(this.envelope(t, length, level))
    o.start(t)
    o.stop(t + length + 0.01)
  }
  private kick(t: number) {
    const o = this.ctx.createOscillator()
    o.frequency.setValueAtTime(130, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.09)
    o.connect(this.envelope(t, 0.2, 0.55))
    o.start(t)
    o.stop(t + 0.21)
  }
  private hiss(t: number, freq: number, length: number, level: number) {
    const s = this.ctx.createBufferSource()
    s.buffer = this.noise
    const f = this.ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = freq
    s.connect(f).connect(this.envelope(t, length, level))
    s.start(t, Math.random())
    s.stop(t + length + 0.01)
  }
}
