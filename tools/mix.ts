// Runs in the page: plays the real audio graph offline, one part at a time. Used by mix.mjs.
import { Audio } from '../src/audio/audio.ts'

const rate = 48000
export interface Case { car: string; kmh: number; surface?: string; slip?: number; load?: number; rpm: number; boost?: boolean }

/** One part alone (or 'all'), at a steady speed or pulling up to it from a third of it. */
async function render(c: Case, part: string, seconds: number, pull = false) {
  const ctx = new OfflineAudioContext(1, rate * seconds, rate)
  let now = 0
  Object.defineProperty(ctx, 'currentTime', { get: () => now })
  const a = new Audio(c.car) as any
  a.setVolume(1, part === 'engine' || part === 'all' ? 1 : 0, part === 'engine' ? 0 : 1)
  a.unlock(ctx)
  await a.ready
  if (part in a.tyres || part === 'boost') for (const [k, l] of Object.entries(a.tyres) as any) if (k !== part) l.gain.disconnect()
  for (let i = 0; i < seconds * 60; i++) {
    now = i / 60
    const k = pull ? Math.min(1, 0.33 + (0.75 * i) / (seconds * 60)) : 1
    const wheel = { contact: true, surface: c.surface ?? 'asphalt', slip: c.slip ?? 0 }
    a.update({ rpm: c.rpm * (pull ? 0.5 + k / 2 : 1), load: c.load ?? 0.6, limited: false, shifts: 0, forwardSpeed: (c.kmh * k) / 3.6, sideSpeed: 0, wheels: [wheel, wheel, wheel, wheel] }, true)
    if (part === 'boost' || part === 'effects' || part === 'all') a.boost(!!c.boost && (!pull || i > seconds * 40))
  }
  return (await ctx.startRendering()).getChannelData(0)
}

/** dB: all of it, under 300 Hz, 300 to 2000, over 2000. */
export async function measure(c: Case) {
  const out: Record<string, number[]> = {}
  for (const part of ['engine', 'effects', 'wind', 'boost', 'rumble', 'dirt', 'stones', 'snow', 'squeal']) {
    const d = (await render(c, part, 3)).slice(rate)
    const band = async (...f: [BiquadFilterType, number][]) => {
      const o = new OfflineAudioContext(1, d.length, rate)
      const s = o.createBufferSource()
      s.buffer = o.createBuffer(1, d.length, rate)
      s.buffer.copyToChannel(d, 0)
      let n: AudioNode = s
      for (const [type, frequency] of f) n = n.connect(new BiquadFilterNode(o, { type, frequency }))
      n.connect(o.destination)
      s.start()
      const x = (await o.startRendering()).getChannelData(0)
      return Math.round(200 * Math.log10(Math.sqrt(x.reduce((e, y) => e + y * y, 0) / x.length) + 1e-6)) / 10
    }
    out[part] = [await band(), await band(['lowpass', 300]), await band(['highpass', 300], ['lowpass', 2000]), await band(['highpass', 2000])]
  }
  return out
}

/** Everything together, as 16 bit samples in base64. */
export async function listen(c: Case) {
  const d = await render(c, 'all', 9, true)
  const b = new Uint8Array(Int16Array.from(d, (v) => Math.max(-1, Math.min(1, v)) * 32767).buffer)
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}
