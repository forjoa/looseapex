// Listens to the master bus: silent before driving, engine at idle, louder at speed, tyres when sliding.
import { launch } from './browser.mjs'
const { browser, page, problems } = await launch({ url: process.argv[2] ?? 'http://localhost:4173/?stage=pass', width: 800, height: 450 })
await page.waitForFunction(() => window.looseapex)
await page.keyboard.press('ArrowUp')
await page.evaluate(() => {
  const { audio } = looseapex
  const a = audio.ctx.createAnalyser()
  a.fftSize = 2048
  audio.master.connect(a)
  const b = new Float32Array(2048)
  window.rms = async () => { let s = 0; for (let i = 0; i < 12; i++) { a.getFloatTimeDomainData(b); s += Math.sqrt(b.reduce((x, y) => x + y * y, 0) / 2048) / 12; await new Promise((r) => setTimeout(r, 25)) } return +s.toFixed(4) }
})
// The engine is a download: listen once it is running, not while it arrives.
await page.evaluate(() => looseapex.audio.ready)
await page.waitForTimeout(700)
const idle = await page.evaluate(() => rms())
await page.waitForFunction(() => looseapex.race.phase === 'racing')
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(3000)
const fast = await page.evaluate(() => rms())
await page.keyboard.down('ArrowLeft'); await page.keyboard.down('Space')
await page.waitForTimeout(400)
const squeal = await page.evaluate(() => looseapex.audio.tyres.squeal.gain.gain.value)
console.log({ state: await page.evaluate(() => looseapex.audio.ctx.state), idle, fast, squeal: +squeal.toFixed(2) }, problems)
await browser.close()
process.exit(idle > 0.005 && fast > idle && squeal > 0.2 && !problems.length ? 0 : 1)
