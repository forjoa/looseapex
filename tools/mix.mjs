// How loud each part of the sound is next to the engine, in dB: all / under 300 Hz / 300 to 2000 / over 2000.
// Fails when the wind and the boost cover the engine. Usage: node tools/mix.mjs [url] [out.raw]
// With a file, also writes nine seconds of the coupe pulling to 220 with everything on: 16 bit, mono, 48 kHz.
import { writeFileSync } from 'node:fs'
import { build } from 'vite'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const built = await build({ logLevel: 'error', configFile: false, publicDir: false, build: { write: false, lib: { entry: 'tools/mix.ts', formats: ['iife'], name: 'mix' } } })
const code = built[0].output[0].code
const cases = [
  { car: 'coupe', kmh: 100, rpm: 5000, load: 0.4 },
  { car: 'coupe', kmh: 220, rpm: 6500 },
  { car: 'coupe', kmh: 220, rpm: 6500, boost: true },
  { car: 'crossover', kmh: 100, rpm: 3500, load: 0.4 },
  { car: 'crossover', kmh: 220, rpm: 5500 },
  { car: 'bike', kmh: 180, rpm: 7000 },
  { car: 'hatch', kmh: 80, rpm: 5000, surface: 'dirt', slip: 0.15 },
  { car: 'boxer', kmh: 100, rpm: 5000, surface: 'dirt', slip: 0.15 },
  { car: 'crossover', kmh: 80, rpm: 4000, surface: 'snow', slip: 0.2 },
]
let failed = false
await Promise.all([0, 1, 2].map(async (k) => {
  const { browser, page } = await launch({ url })
  await page.addScriptTag({ content: code })
  for (const c of cases.filter((_, i) => i % 3 === k)) {
    const r = await page.evaluate((c) => mix.measure(c), c)
    const under = r.engine[0] - r.effects[0]
    const ok = !!c.surface || under >= (c.boost ? 5 : 8)
    failed ||= !ok
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.car} ${c.kmh} km/h ${c.surface ?? 'asphalt'}${c.boost ? ' boost' : ''}: the rest is ${under.toFixed(1)} dB under the engine\n` +
      Object.entries(r).filter(([, v]) => v[0] > -55).map(([n, v]) => `       ${n.padEnd(8)}${v.map((x) => x.toFixed(1).padStart(7)).join('')}`).join('\n'))
  }
  if (k === 0 && process.argv[3]) writeFileSync(process.argv[3], Buffer.from(await page.evaluate((c) => mix.listen(c), cases[2]), 'base64'))
  await browser.close()
}))
process.exit(failed ? 1 : 0)
