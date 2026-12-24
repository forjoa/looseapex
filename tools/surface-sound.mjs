// Plays each surface through the real audio graph and prints level and brightness, so
// "dirt and snow sound different" is a number. Usage: node tools/surface-sound.mjs [url]
import { launch } from './browser.mjs'
const { browser, page, problems } = await launch({ url: process.argv[2] ?? 'http://localhost:4173/', width: 640, height: 360 })
await page.waitForFunction(() => window.looseapex)
await page.keyboard.press('KeyX')
console.log(await page.evaluate(async () => {
  const { audio, race } = looseapex
  const real = audio.update.bind(audio)
  audio.update = () => {}
  const a = audio.ctx.createAnalyser()
  a.fftSize = 4096
  audio.master.connect(a)
  const f = new Float32Array(a.frequencyBinCount)
  const out = {}
  for (const surface of ['asphalt', 'dirt', 'snow'])
    for (const slip of [0, 0.8]) {
      const v = { cfg: race.vehicle.cfg, rpm: 900, load: 0, forwardSpeed: 18, sideSpeed: slip * 8, wheels: [0, 1, 2, 3].map(() => ({ contact: true, surface, slip })) }
      let [sum, weight, n] = [0, 0, 0]
      for (let i = 0; i < 60; i++) {
        real(v, false)
        await new Promise((r) => setTimeout(r, 16))
        if (i < 25) continue
        a.getFloatFrequencyData(f)
        f.forEach((db, k) => { const p = 10 ** (db / 10); sum += p; weight += p * k * audio.ctx.sampleRate / a.fftSize })
        n++
      }
      out[`${surface} ${slip ? 'sliding' : 'rolling'}`] = { level_dB: +(10 * Math.log10(sum / n)).toFixed(1), centre_Hz: Math.round(weight / sum) }
    }
  return out
}), problems)
await browser.close()
