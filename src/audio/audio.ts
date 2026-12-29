import type { CarConfig } from '../config/car.ts'
import type { SurfaceId } from '../config/surfaces.ts'
import { clamp, lerp } from '../sim/util.ts'
import type { Vehicle } from '../sim/vehicle.ts'
import { Engine, revsOf } from './engine.ts'
import { Music } from './music.ts'

/** Seconds. */
const DEMO = 4.2
const heard = ({ load, limited, shifts }: Vehicle) => ({ load, limited, shifts })

/**
 * The engines are recordings (engine.ts); tyres, wind and everything around them is
 * synthesised, so it can follow the physics continuously. Created on the first user gesture (browser autoplay rules).
 */
export class Audio {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private effects!: GainNode
  private engineBus!: GainNode
  engine: Engine | null = null
  private file: Promise<ArrayBuffer | null> | null = null
  private car: string
  private levels = { engine: 1, effects: 1 }
  private tyres!: Record<'rumble' | 'squeal' | 'stones' | 'dirt' | 'snow' | 'powder' | 'wind' | 'rain', { gain: GainNode; filter: BiquadFilterNode }>
  private noise!: AudioBuffer
  private volume = 1
  private nextPing = 0
  private last = 0
  raining = false
  /** null until the first gesture. */
  music: Music | null = null
  /** Warm and low: a cruise keeps the engine and leaves out its edges. */
  mellow = false
  /** 1: the ear travels with the car. 0: it stands beside the road, where nothing blows and nothing rushes past. */
  air = 1
  private rush: { gain: GainNode; filter: BiquadFilterNode } | null = null

  /** Another engine than its own, if somebody chose one in the garage. */
  private voice: string

  constructor(car: string, voice: string | null = null) {
    this.car = car
    this.voice = voice ?? car
  }

  /** Fetches the engine of the car in use, and no other. Before the first gesture, so it is there for it. */
  load() {
    this.file ??= fetch(Engine.url(this.voice)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
  }

  /** Safe to call on every gesture; only the first one builds the graph. */
  unlock(into?: BaseAudioContext) {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (typeof AudioContext === 'undefined') return
    const ctx = (this.ctx = (into as AudioContext) ?? new AudioContext({ latencyHint: 'interactive' }))
    this.master = ctx.createGain()
    this.master.gain.value = this.volume * 0.55
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 6
    this.master.connect(limiter).connect(ctx.destination)

    const bus = (level: number) => {
      const g = ctx.createGain()
      g.gain.value = level
      g.connect(this.master)
      return g
    }
    this.engineBus = bus(this.levels.engine)
    this.effects = bus(this.levels.effects)
    this.noise = this.makeNoise((_i, r) => r())
    this.fit()
    this.music = new Music(ctx, this.master, this.noise)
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
      wind: this.noiseLayer('lowpass', 200, 0),
      rain: this.noiseLayer('highpass', 2600, 0.3),
    }
  }

  private fit() {
    const { ctx, voice } = this
    if (!ctx) return
    const engine = (this.engine = new Engine(ctx, this.engineBus, this.noise, voice))
    this.load()
    // Whoever was changed in the meantime stays silent.
    this.ready = this.file!.then((data) => data && ctx.decodeAudioData(data)).then((b) => { if (b && this.engine === engine) engine.start(b, voice) }).catch(() => {})
  }
  /** Another engine, or another car's. */
  change(car: string, voice: string | null) {
    if (car === this.car && (voice ?? car) === this.voice) return
    this.car = car
    this.voice = voice ?? car
    this.file = null
    this.engine?.stop()
    if (this.ctx) this.fit()
    else this.load()
  }
  /** Seconds left of a rev for whoever is choosing. */
  private taste = 0
  /** Lets it be heard once: up through the revs, and down again. */
  demo(cfg: CarConfig) {
    this.unlock()
    void this.ready?.then(() => {
      this.sample = cfg
      this.taste = DEMO
    })
  }
  private sample: CarConfig | null = null
  silence() {
    this.taste = 0
  }

  /** The engine is running: null until the first gesture. */
  ready: Promise<unknown> | null = null

  setVolume(v: number, engine = this.levels.engine, effects = this.levels.effects) {
    this.volume = v
    this.levels = { engine, effects }
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(v * 0.55, t, 0.03)
    this.engineBus.gain.setTargetAtTime(engine, t, 0.03)
    this.effects.gain.setTargetAtTime(effects, t, 0.03)
  }

  /** Puts all of it through something on its way out: a clip is heard from where it is seen. */
  via(input: AudioNode, output: AudioNode) {
    for (const b of [this.engineBus, this.effects]) {
      b.disconnect()
      b.connect(input)
    }
    output.connect(this.master)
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
    src.connect(filter).connect(gain).connect(this.effects)
    src.start(0, Math.random())
    return { gain, filter }
  }

  /** Follow the car. Call once per frame. */
  update(v: Vehicle, running: boolean) {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const to = (p: AudioParam, value: number, tau = 0.05) => p.setTargetAtTime(value, now, tau)

    if (this.engine) this.engine.mellow = this.mellow
    const revs = this.voice === this.car ? v : { ...heard(v), rpm: revsOf(this.voice, v.cfg, v.rpm, v.forwardSpeed) }
    const dt = Math.min(0.1, now - this.last)
    if (this.sample) {
      this.taste -= dt
      const at = clamp(1 - this.taste / DEMO, 0, 1)
      const { idleRpm, maxRpm, gears } = this.sample.drivetrain
      const up = at < 0.12 ? 0 : at < 0.62 ? (at - 0.12) / 0.5 : 1 - (at - 0.62) / 0.38
      const rpm = idleRpm + (maxRpm * 0.96 - idleRpm) * up ** 1.3
      const gas = at > 0.12 && at < 0.62 ? 1 : 0
      this.engine?.update({ rpm: this.voice === this.car ? rpm : revsOf(this.voice, this.sample, rpm, up * gears[gears.length - 1]), load: gas, limited: false, shifts: 0 }, this.taste > 0, dt)
      if (this.taste < -0.6) this.sample = null
      this.last = now
      return
    }
    this.engine?.update(this.voice === 'electric' ? { ...revs, limited: false, shifts: 0 } : revs, running, dt)
    this.last = now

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
    // Low, and always under the engine: with its top left in, wind is only white noise.
    to(t.wind.gain.gain, air * air * 0.24 * this.air)
    to(t.wind.filter.frequency, 180 + air * 260 + Math.sin(now * 1.7) * 40 * air)
  }

  /** Boost: the roar of it. Call once per frame on the highway. */
  boost(on: boolean) {
    if (!this.ctx) return
    this.rush ??= this.noiseLayer('lowpass', 260, 3)
    const t = this.ctx.currentTime
    this.rush.gain.gain.setTargetAtTime(on ? 0.36 : 0, t, on ? 0.05 : 0.12)
    this.rush.filter.frequency.setTargetAtTime(on ? 620 : 260, t, 0.25)
  }

  /** Passing someone: a chime that climbs with the chain. */
  chime(step: number, bright: boolean) {
    const scale = [0, 3, 5, 7, 10]
    const n = Math.min(step, 14)
    const f = 440 * 2 ** ((scale[n % 5] + 12 * Math.floor(n / 5)) / 12)
    this.beep(f, 0.16, 0, 0.16)
    if (bright) this.beep(f * 1.5, 0.24, 0.05, 0.15)
  }

  /** The driver who was shaved has an opinion. */
  horn(side: number) {
    const { ctx } = this
    if (!ctx) return
    const t = ctx.currentTime + 0.05
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.03)
    g.gain.setValueAtTime(0.1, t + 0.2)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
    const pan = ctx.createStereoPanner()
    pan.pan.value = -side * 0.7
    g.connect(pan).connect(this.effects)
    for (const f of [415, 523]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.5)
      o.connect(g)
      o.start(t)
      o.stop(t + 0.72)
    }
  }

  /** A hello, not a complaint. */
  toot() {
    this.beep(349, 0.32, 0, 0.09)
    this.beep(440, 0.32, 0, 0.07)
  }

  /** Metal, glass, and a long low end. */
  crash() {
    const { ctx } = this
    if (!ctx) return
    this.thump(1, true)
    this.thump(1)
    const t = ctx.currentTime
    for (const [freq, length, level] of [[900, 0.5, 1], [4200, 0.9, 0.35], [130, 1.3, 1]] as const) {
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      const f = ctx.createBiquadFilter()
      f.type = freq > 4000 ? 'highpass' : 'lowpass'
      f.frequency.value = freq
      const g = ctx.createGain()
      g.gain.setValueAtTime(level, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + length)
      src.connect(f).connect(g).connect(this.effects)
      src.start(t, Math.random() * 0.5)
      src.stop(t + length)
    }
  }

  /** Something beside the road going by. side: 1 left, -1 right; near: 0..1. */
  whoosh(speed: number, side: number, near: number) {
    const ctx = this.ctx
    const pace = clamp((speed - 14) / 24, 0, 1)
    near *= this.air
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
    src.connect(f).connect(g).connect(pan).connect(this.effects)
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
    o.connect(g).connect(this.effects)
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
    src.connect(f).connect(g).connect(this.effects)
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
    o.connect(g).connect(this.effects)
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
    o.connect(g).connect(this.effects)
    o.start(t)
    o.stop(t + duration + 0.02)
  }
}
