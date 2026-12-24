// Approximates weak devices with CPU throttling and reports frame rate over ~25 s of driving.
// Usage: node tools/slow.mjs url rate [phone]
import { build } from 'vite'
import { launch } from './browser.mjs'
const [url, rate, phone] = [process.argv[2], Number(process.argv[3]), process.argv[4]]
const r = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } })
const { browser, context, page, problems } = await launch({ url: 'about:blank', ...(phone ? { width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1366, height: 768 }) })
const cdp = await context.newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate', { rate })
const t0 = Date.now()
await page.goto(url)
await page.waitForFunction(() => window.looseapex, null, { timeout: 60000 })
const load = Date.now() - t0
await page.addScriptTag({ content: r[0].output[0].code })
const s = await page.evaluate(async () => {
  const { race, quality } = looseapex
  const bot = Bot.keyboardBot(race, Bot.skills.expert, 2)
  const step = race.step.bind(race)
  race.step = () => step(race.phase === 'racing' ? bot() : { steer: 0, throttle: 0, brake: 0, handbrake: false, digital: true })
  race.restart()
  const f = []
  let last = performance.now()
  const end = last + 25000
  await new Promise((done) => {
    const loop = (now) => { f.push(now - last); last = now; now < end ? requestAnimationFrame(loop) : done() }
    requestAnimationFrame(loop)
  })
  f.splice(0, 60)
  const sorted = [...f].sort((a, b) => a - b)
  return { fps: +(1000 * f.length / f.reduce((a, b) => a + b, 0)).toFixed(1), p95ms: +sorted[Math.floor(f.length * 0.95)].toFixed(1), tier: quality.tier, scale: quality.scale, metres: Math.round(race.roadIndex * 2) }
})
console.log(`${rate}x slower CPU ${phone ?? 'laptop 1366x768'}: drivable after ${load} ms`, s, problems)
await browser.close()
