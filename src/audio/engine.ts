import { clamp, lerp } from '../sim/util.ts'
import { recorded } from './recorded.ts'
import { loops, MARKER, type Loop } from './voices/loops.ts'

const files = import.meta.glob<string>('./voices/*.mp3', { query: '?url', import: 'default', eager: true })

/** What an engine is doing, as the ear cares about it. */
export interface Running {
  rpm: number
  /** 0..1 throttle that reaches the engine. */
  load: number
  /** The limiter is cutting. */
  limited: boolean
  /** Gear changes so far. */
  shifts: number
}

/** How a car sounds beyond its recordings. Levels are gains, frequencies Hz. */
interface Voice {
  idle: number
  redline: number
  /** Loudness at idle, at full revs with the gas shut, and what the gas adds. */
  level: readonly [number, number, number]
  /** Where the top is cut: standing still, at full revs, and what the gas opens. */
  open: readonly [number, number, number]
  /** Turbo: how loud, and how it lets go: a sigh or a flutter. */
  turbo?: { level: number; flutter: boolean }
  /** Chance of a pop per tenth of a second when lifting off high up. */
  pops: number
  /** Knock of the gearbox. */
  clunk: number
}
const voices: Record<string, Voice> = {
  // Next to nothing at a steady speed, and an honest growl when floored.
  crossover: { idle: 750, redline: 6500, level: [0.09, 0.2, 0.42], open: [420, 1500, 1500], pops: 0, clunk: 0.05 },
  boxer: { idle: 750, redline: 6400, level: [0.34, 0.42, 0.34], open: [700, 1900, 1900], turbo: { level: 0.05, flutter: true }, pops: 0.3, clunk: 0.14 },
  coupe: { idle: 1050, redline: 7500, level: [0.17, 0.4, 0.42], open: [600, 2900, 2300], pops: 0.16, clunk: 0.09 },
  hatch: { idle: 900, redline: 6700, level: [0.15, 0.32, 0.34], open: [560, 2000, 1700], pops: 0, clunk: 0.08 },
  roadster: { idle: 1000, redline: 7200, level: [0.14, 0.36, 0.4], open: [580, 2600, 2100], pops: 0.08, clunk: 0.07 },
  truck: { idle: 750, redline: 4200, level: [0.32, 0.4, 0.3], open: [800, 1500, 1500], turbo: { level: 0.07, flutter: false }, pops: 0, clunk: 0.18 },
  bike: { idle: 1500, redline: 8600, level: [0.25, 0.4, 0.4], open: [700, 2500, 2200], pops: 0.3, clunk: 0.05 },
  six: { idle: 950, redline: 7800, level: [0.2, 0.4, 0.42], open: [560, 2100, 2000], turbo: { level: 0.06, flutter: true }, pops: 0.22, clunk: 0.1 },
  rotary: { idle: 1100, redline: 8600, level: [0.24, 0.4, 0.4], open: [700, 2700, 2300], turbo: { level: 0.04, flutter: false }, pops: 0.34, clunk: 0.08 },
  fastback: { idle: 800, redline: 7300, level: [0.2, 0.4, 0.42], open: [520, 2000, 2000], pops: 0.18, clunk: 0.1 },
  tourer: { idle: 850, redline: 7000, level: [0.2, 0.4, 0.42], open: [540, 2000, 2000], turbo: { level: 0.07, flutter: false }, pops: 0.24, clunk: 0.1 },
  v8: { idle: 700, redline: 6800, level: [0.3, 0.42, 0.38], open: [600, 1900, 1900], pops: 0.2, clunk: 0.1 },
  // Its revs are the speed of the road: one gear, nothing to idle and nothing to change.
  electric: { idle: 2400, redline: 17000, level: [0, 0.3, 0.26], open: [900, 2100, 700], pops: 0, clunk: 0 },
}
const voiceOf = (id: string) => (voices[id] ? id : (recorded[id] ?? 'crossover'))
/** An engine that is not this car's own runs its whole range over the car's. */
export function revsOf(voice: string, car: { drivetrain: { idleRpm: number; maxRpm: number; gears: readonly number[] } }, rpm: number, speed: number) {
  const v = voices[voiceOf(voice)]
  const { idleRpm, maxRpm, gears } = car.drivetrain
  const at = voice === 'electric' ? Math.abs(speed) / (gears[gears.length - 1] * 1.02) : (rpm - idleRpm) / (maxRpm - idleRpm)
  return v.idle + clamp(at, 0, 1.03) * (v.redline - v.idle)
}

interface Track { rpm: number; source: AudioBufferSourceNode; gain: GainNode }

/**
 * A real engine: short recordings of it at steady revs, all running at once and in step, with
 * the two nearest to the revs of the moment turned up. No loop is stretched further than half
 * way to the next one, which is what keeps the pitch from whining.
 */
export class Engine {
  private ctx: BaseAudioContext
  private voice: Voice
  private layers: { on: Track[]; off: Track[] } | null = null
  private buses: { on: GainNode; off: GainNode }
  private filter: BiquadFilterNode
  private out: GainNode
  private whistle: { osc: OscillatorNode; gain: GainNode; air: BiquadFilterNode; hiss: GainNode } | null = null
  private noise: AudioBuffer
  private spool = 0
  private was: Running = { rpm: 0, load: 0, limited: false, shifts: 0 }
  private nextPop = 0
  /** From the driver's seat: less of the exhaust's edge. */
  inside = false
  /** Higher or lower than it is: a car going by, or time going slowly. */
  pitch = 1
  /** No pops, and less of the top. */
  mellow = false

  constructor(ctx: BaseAudioContext, to: AudioNode, noise: AudioBuffer, car: string) {
    this.ctx = ctx
    this.noise = noise
    this.voice = voices[voiceOf(car)]
    this.out = ctx.createGain()
    this.out.gain.value = 0
    // Follows the revs, so that the top never hisses over a slow engine.
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.Q.value = 0.4
    const warm = ctx.createWaveShaper()
    warm.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh(((i - 256) / 256) * 1.5 + 0.08) - Math.tanh(0.08))
    this.filter.connect(warm).connect(this.out).connect(to)
    const bus = () => {
      const g = ctx.createGain()
      g.gain.value = 0
      g.connect(this.filter)
      return g
    }
    this.buses = { on: bus(), off: bus() }
    if (this.voice.turbo) this.whistle = this.buildTurbo()
  }

  static url = (car: string) => files[`./voices/${recorded[car] ?? voiceOf(car)}.mp3`]

  /** Starts every loop on the same instant: from then on they stay in step. */
  start(buffer: AudioBuffer, car: string) {
    const { ctx } = this
    // Decoders add a moment of silence of their own. A click at a known place tells how much.
    const d = buffer.getChannelData(0)
    let click = 0
    for (let i = 0; i < buffer.sampleRate * 0.14; i++) if (Math.abs(d[i]) > Math.abs(d[click])) click = i
    const late = click / buffer.sampleRate - MARKER
    const at = ctx.currentTime + 0.05
    this.layers = null
    const track = (to: AudioNode) => ([rpm, from, length]: Loop): Track => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopStart = from + late
      source.loopEnd = from + late + length
      source.playbackRate.value = this.voice.idle / rpm
      const gain = ctx.createGain()
      gain.gain.value = 0
      source.connect(gain).connect(to)
      source.start(at, source.loopStart)
      return { rpm, source, gain }
    }
    const set = loops[recorded[car] ?? voiceOf(car)]
    this.layers = { on: set.on.map(track(this.buses.on)), off: set.off.map(track(this.buses.off)) }
  }

  /** For good: another one takes its place. */
  stop() {
    for (const t of this.layers ? [...this.layers.on, ...this.layers.off] : []) t.source.stop()
    this.layers = null
    this.whistle?.osc.stop()
    this.out.disconnect()
  }

  private buildTurbo() {
    const { ctx } = this
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    gain.gain.value = 0
    osc.connect(gain).connect(this.out)
    osc.start()
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const air = ctx.createBiquadFilter()
    air.type = 'bandpass'
    air.Q.value = 3
    const hiss = ctx.createGain()
    hiss.gain.value = 0
    src.connect(air).connect(hiss).connect(this.out)
    src.start()
    return { osc, gain, air, hiss }
  }

  /** Once per frame. */
  update(r: Running, running: boolean, dt: number) {
    const { ctx, voice: v, layers } = this
    const now = ctx.currentTime
    const to = (p: AudioParam, value: number, tau = 0.04) => p.setTargetAtTime(value, now, tau)
    const revs = clamp((r.rpm - v.idle) / (v.redline - v.idle), 0, 1)
    // No engine idles like a clock.
    const rpm = Math.max(v.idle * 0.9, r.rpm) * (1 + Math.sin(now * 5.1) * Math.sin(now * 3.3) * 0.012 * (1 - revs) ** 4)
    if (layers)
      for (const set of [layers.on, layers.off]) {
        let i = 0
        while (i < set.length - 2 && rpm > set[i + 1].rpm) i++
        const [a, b] = [set[i], set[i + 1]]
        const t = clamp((rpm - a.rpm) / (b.rpm - a.rpm), 0, 1)
        // Most of the way it is one recording, and the change is short: two at once blur.
        const mix = clamp((t - 0.2) / 0.6, 0, 1)
        for (const [k, track] of set.entries()) {
          to(track.source.playbackRate, (rpm / track.rpm) * this.pitch, 0.025)
          to(track.gain.gain, k === i ? Math.cos((mix * Math.PI) / 2) ** 1.4 : k === i + 1 ? Math.sin((mix * Math.PI) / 2) ** 1.4 : 0, 0.02)
        }
      }
    const gas = clamp(r.load, 0, 1)
    to(this.buses.on.gain, Math.sqrt(gas), 0.022)
    to(this.buses.off.gain, 1 - gas * 0.85, 0.03)
    const [low, high, more] = v.level
    to(this.out.gain, running ? lerp(low, high, revs ** 0.8) + gas * more * (0.35 + 0.65 * revs) : 0, 0.035)
    const [shut, top, wide] = v.open
    to(this.filter.frequency, (lerp(shut, top, revs) + gas * wide * (0.3 + 0.7 * revs)) * (this.inside ? 0.72 : 1) * (this.mellow ? 0.7 : 1), 0.05)

    if (this.whistle && v.turbo) {
      const want = gas * clamp(revs * 1.9, 0, 1)
      this.spool += (want - this.spool) * (1 - Math.exp(-(want > this.spool ? 2.6 : 5) * dt))
      const { osc, gain, air, hiss } = this.whistle
      // It stays under the band that hurts.
      const f = (900 + this.spool * 2100) * this.pitch
      to(osc.frequency, f)
      to(air.frequency, f * 0.8)
      to(gain.gain, running ? v.turbo.level * 0.05 * this.spool ** 2 : 0)
      to(hiss.gain, running ? v.turbo.level * 1.8 * this.spool ** 2 : 0)
      if (running && this.was.load > 0.5 && gas < 0.4 && this.spool > 0.45) {
        this.letGo(this.spool * v.turbo.level, v.turbo.flutter)
        this.spool *= 0.3
      }
    }
    if (running && r.shifts !== this.was.shifts) {
      this.knock(v.clunk)
      // What was still in the cylinders burns in the pipe.
      if (v.pops && revs > 0.55 && Math.random() < v.pops * 1.6) this.pop(0.5 + revs * 0.4, 0.03)
    }
    if (running && v.pops && gas < 0.12 && revs > 0.32 && now > this.nextPop) {
      this.nextPop = now + 0.05 + Math.random() * 0.16
      if (Math.random() < v.pops) this.pop(0.25 + Math.random() * 0.55 * revs)
    }
    if (running && r.limited && !this.was.limited && v.pops) this.pop(0.35)
    this.was = { ...r, load: Math.max(gas, this.was.load - dt * 12) }
  }

  private burst(type: BiquadFilterType, from: number, down: number, q: number, level: number, length: number, delay = 0) {
    const { ctx } = this
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(down, t + length)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    src.connect(f).connect(g).connect(this.out)
    src.start(t, Math.random() * 1.5)
    src.stop(t + length + 0.02)
  }

  private pop(level: number, delay = 0) {
    if (this.mellow) return
    this.burst('lowpass', 1500, 260, 0.9, level * 1.5, 0.07 + Math.random() * 0.05, delay)
    this.burst('bandpass', 190, 90, 1.4, level * 2.2, 0.1, delay)
  }
  private knock(level: number) {
    if (level) this.burst('bandpass', 240, 110, 2, level * 3, 0.08, 0.05)
  }
  /** The pressure that has nowhere to go. */
  private letGo(level: number, flutter: boolean) {
    if (!flutter) return this.burst('bandpass', 2300, 900, 0.8, level * 4, 0.34)
    for (let i = 0; i < 6; i++) this.burst('bandpass', 1900 - i * 170, 900 - i * 60, 1.1, level * 5.5 * 0.8 ** i, 0.05, i * (0.052 + i * 0.004))
  }
}
