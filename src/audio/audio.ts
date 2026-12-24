import type { SurfaceId } from '../config/surfaces.ts'
import { clamp, lerp } from '../sim/util.ts'
import type { Vehicle } from '../sim/vehicle.ts'

/**
 * Everything is synthesised: no samples to download, and every sound can follow the
 * physics continuously. Created on the first user gesture (browser autoplay rules).
 */
export class Audio {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private engine!: { oscs: [OscillatorNode, number][]; filter: BiquadFilterNode; gain: GainNode; air: GainNode }
  private tyres!: Record<'rumble' | 'squeal' | 'stones' | 'dirt' | 'snow' | 'powder' | 'wind' | 'rain', { gain: GainNode; filter: BiquadFilterNode }>
  private noise!: AudioBuffer
  private volume = 1
  private nextPing = 0
  raining = false

  /** Safe to call on every gesture; only the first one builds the graph. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (typeof AudioContext === 'undefined') return
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
    this.master = ctx.createGain()
    this.master.gain.value = this.volume * 0.55
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 6
    this.master.connect(limiter).connect(ctx.destination)

    this.noise = this.makeNoise((_i, r) => r())
    this.buildEngine(ctx)
    const crackle = this.makeNoise((_i, r) => (Math.random() < 0.004 ? r() * 4 : r() * 0.05))
    // Packed snow creaks: dense soft grains instead of a hiss.
    let grain = 0
    const crunch = this.makeNoise((_i, r) => {
      if (Math.random() < 0.002) grain = 0.4 + Math.random() * 0.6
      grain *= 0.9935
      return r() * grain * 2
    })
    this.tyres = {
      rumble: this.noiseLayer('lowpass', 160, 0.4),
      squeal: this.noiseLayer('bandpass', 920, 14),
      stones: this.noiseLayer('bandpass', 1700, 0.8, crackle),
      dirt: this.noiseLayer('bandpass', 420, 0.6),
      snow: this.noiseLayer('bandpass', 620, 0.8, crunch),
      powder: this.noiseLayer('bandpass', 1900, 0.6),
      wind: this.noiseLayer('bandpass', 500, 0.35),
      rain: this.noiseLayer('highpass', 2600, 0.3),
    }
  }

  setVolume(v: number) {
    this.volume = v
    if (this.ctx) this.master.gain.setTargetAtTime(v * 0.55, this.ctx.currentTime, 0.03)
  }

  setPaused(paused: boolean) {
    if (!this.ctx) return
    if (paused) void this.ctx.suspend()
    else void this.ctx.resume()
  }

  private makeNoise(f: (i: number, r: () => number) => number): AudioBuffer {
    const ctx = this.ctx!
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = b.getChannelData(0)
    const r = () => Math.random() * 2 - 1
    for (let i = 0; i < d.length; i++) d[i] = f(i, r)
    return b
  }

  private noiseLayer(type: BiquadFilterType, freq: number, q: number, buffer = this.noise) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(this.master)
    src.start(0, Math.random())
    return { gain, filter }
  }

  private buildEngine(ctx: AudioContext) {
    const mix = ctx.createGain()
    mix.gain.value = 0.5
    const oscs: [OscillatorNode, number][] = []
    // Multiples of the firing frequency; the sub gives body, slight detune gives beat.
    for (const [type, mult, level] of [
      ['sawtooth', 1, 0.5],
      ['square', 0.5, 0.42],
      ['sawtooth', 1.505, 0.2],
      ['triangle', 0.25, 0.5],
    ] as const) {
      const o = ctx.createOscillator()
      o.type = type
      const g = ctx.createGain()
      g.gain.value = level
      o.connect(g).connect(mix)
      o.start()
      oscs.push([o, mult])
    }
    const drive = ctx.createWaveShaper()
    drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 2.6))
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 1.2
    const gain = ctx.createGain()
    gain.gain.value = 0
    mix.connect(drive).connect(filter).connect(gain).connect(this.master)

    const air = this.noiseLayer('bandpass', 1100, 0.7)
    this.engine = { oscs, filter, gain, air: air.gain }
  }

  /** Follow the car. Call once per frame. */
  update(v: Vehicle, running: boolean) {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const to = (p: AudioParam, value: number, tau = 0.05) => p.setTargetAtTime(value, now, tau)

    const revs = v.rpm / v.cfg.drivetrain.maxRpm
    const firing = (v.rpm / 60) * 2
    for (const [o, m] of this.engine.oscs) to(o.frequency, firing * m, 0.03)
    to(this.engine.filter.frequency, 220 + revs * 900 + v.load * 1900 * (0.35 + revs))
    to(this.engine.gain.gain, running ? 0.1 + revs * 0.09 + v.load * 0.13 : 0)
    to(this.engine.air.gain, running ? v.load * revs * 0.06 : 0)

    const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
    const pace = clamp(speed / 40, 0, 1)
    const on: Record<SurfaceId, number> = { asphalt: 0, dirt: 0, snow: 0, gravel: 0, grass: 0, deepSnow: 0, sand: 0, rock: 0, mud: 0, wet: 0, wetDirt: 0 }
    const slide = { ...on }
    for (const w of v.wheels) {
      if (!w.contact) continue
      on[w.surface] += 0.25
      slide[w.surface] += w.slip * 0.25
    }
    const loose = on.dirt + on.gravel + on.grass + on.rock + on.wetDirt
    const looseSlide = slide.dirt + slide.gravel + slide.grass + slide.rock + slide.wetDirt
    // Sand hisses like snow does, only drier.
    const snow = on.snow + on.deepSnow + on.sand + on.mud
    const snowSlide = slide.snow + slide.deepSnow + slide.sand + slide.mud
    const moving = clamp(speed / 5, 0, 1)
    const t = this.tyres
    to(t.rumble.gain.gain, ((on.asphalt + on.wet) * 0.2 + loose * 0.55 + snow * 0.25) * pace)
    to(t.rumble.filter.frequency, 110 + pace * 220)
    to(t.squeal.gain.gain, (slide.asphalt + slide.wet * 0.3) * moving * 1.5, 0.04)
    to(t.squeal.filter.frequency, lerp(780, 1080, pace) + Math.sin(now * 23) * 25)
    to(t.dirt.gain.gain, (loose * pace * 0.3 + looseSlide * 0.6) * moving)
    to(t.dirt.filter.frequency, 330 + looseSlide * 300 + pace * 200)
    to(t.stones.gain.gain, (on.dirt * 0.5 + on.rock * 0.6 + on.gravel + on.grass * 0.25) * (pace * 0.5 + looseSlide) * moving * 1.4)
    to(t.snow.gain.gain, (snow * (0.25 + pace * 0.55) + snowSlide * 0.9) * moving)
    to(t.snow.filter.frequency, 480 + pace * 260 + snowSlide * 200)
    to(t.powder.gain.gain, snowSlide * moving * 0.1 + on.deepSnow * pace * 0.06 + on.wet * pace * 0.16, 0.09)
    // Stones hitting the wheel arches, only where there are stones.
    const pings = (on.dirt * 5 + on.gravel * 16 + (slide.dirt + slide.gravel) * 26) * pace * moving
    if (running && now > this.nextPing && Math.random() < pings / 60) {
      this.nextPing = now + 0.025
      this.ping(0.05 + Math.random() * 0.13)
    }
    to(t.rain.gain.gain, this.raining ? 0.045 + pace * 0.05 : 0, 0.3)
    const air = clamp(speed / 36, 0, 1.2)
    to(t.wind.gain.gain, air * air * 0.5)
    to(t.wind.filter.frequency, 320 + air * 950 + Math.sin(now * 1.7) * 60 * air)
  }

  /** Something beside the road going by. side: 1 left, -1 right; near: 0..1. */
  whoosh(speed: number, side: number, near: number) {
    const ctx = this.ctx
    const pace = clamp((speed - 14) / 24, 0, 1)
    if (!ctx || pace * near < 0.02) return
    const t = ctx.currentTime
    const length = 0.24 - pace * 0.12
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 1.1
    // Falling pitch: it came towards you and now it is behind.
    f.frequency.setValueAtTime(900 + pace * 900, t)
    f.frequency.exponentialRampToValueAtTime(330, t + length)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.02 + pace * near * 0.42, t + length * 0.35)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    const pan = ctx.createStereoPanner()
    pan.pan.value = -side * 0.85
    src.connect(f).connect(g).connect(pan).connect(this.master)
    src.start(t, Math.random())
    src.stop(t + length)
  }

  private ping(level: number) {
    const ctx = this.ctx!
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(1300 + Math.random() * 2300, t)
    o.frequency.exponentialRampToValueAtTime(700, t + 0.04)
    g.gain.setValueAtTime(level, t)
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + 0.05)
  }

  /** All the weight coming down: a dry low thud plus whatever the ground is made of. */
  land(strength: number, surface: SurfaceId) {
    const ctx = this.ctx
    if (!ctx) return
    this.thump(strength * 1.3)
    const snowy = surface === 'snow' || surface === 'deepSnow' || surface === 'sand' || surface === 'mud'
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(snowy ? 700 : surface === 'asphalt' || surface === 'wet' ? 1600 : 2600, t)
    f.frequency.exponentialRampToValueAtTime(140, t + 0.2)
    const g = ctx.createGain()
    g.gain.setValueAtTime(clamp(strength, 0, 1) * 0.7, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + (snowy ? 0.3 : 0.16))
    src.connect(f).connect(g).connect(this.master)
    src.start(t, Math.random())
    src.stop(t + 0.32)
  }

  /** Suspension thud or bodywork knock. strength 0..1 */
  thump(strength: number, hard = false) {
    const ctx = this.ctx
    if (!ctx) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const t = ctx.currentTime
    o.type = hard ? 'square' : 'sine'
    o.frequency.setValueAtTime(hard ? 170 : 110, t)
    o.frequency.exponentialRampToValueAtTime(38, t + 0.16)
    g.gain.setValueAtTime(clamp(strength, 0, 1) * 0.8, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + 0.25)
  }

  /** Short pitched blips: countdown, gates, finish. */
  beep(freq: number, duration = 0.12, delay = 0, level = 0.25) {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + duration + 0.02)
  }
}
