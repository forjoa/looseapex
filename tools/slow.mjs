// Approximates weak devices and reports the frame rate over ~25 s of driving.
// rate: CPU slowdown. gpu: every frame is drawn that many times; 'software' draws without a GPU at all.
// Usage: node tools/slow.mjs url rate [phone|laptop] [gpu|software]
import { build } from 'vite'
import { launch } from './browser.mjs'
const [url, rate, phone] = [process.argv[2], Number(process.argv[3]), process.argv[4] === 'phone' && 'phone']
const software = process.argv[5] === 'software'
const gpu = software ? 1 : Number(process.argv[5] ?? 1)
const r = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } })
const { browser, context, page, problems } = await launch({ url: 'about:blank', software, ...(phone ? { width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1366, height: 768 }) })
const cdp = await context.newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate', { rate })
const t0 = Date.now()
await page.goto(url)
await page.waitForFunction(() => window.looseapex, null, { timeout: 60000 })
const load = Date.now() - t0
await page.addScriptTag({ content: r[0].output[0].code })
const s = await page.evaluate(async (gpu) => {
  const { race, quality, view } = looseapex
  const draw = view.renderer.render.bind(view.renderer)
  view.renderer.render = (...a) => { for (let i = 0; i < gpu; i++) draw(...a) }
  const bot = race.terrain ? Bot.keyboardBot(race, Bot.skills.expert, 2) : Bot.highwayBot(race, 0.7, 3, 2)
  const step = race.step.bind(race)
  race.step = () => step(race.phase === 'racing' ? bot() : { steer: 0, throttle: 0, brake: 0, handbrake: false, digital: true })
  looseapex.cruise?.tape.open(false)
  race.restart(11)
  const f = []
  const log = []
  let was = ''
  const began = performance.now()
  let last = performance.now()
  const end = last + 25000
  await new Promise((done) => {
    const loop = (now) => { f.push(now - last); last = now; const is = `${quality.tier} ${quality.scale.toFixed(2)}`; if (is !== was) log.push(`${((now - began) / 1000).toFixed(1)}s ${was = is}`); now < end ? requestAnimationFrame(loop) : done() }
    requestAnimationFrame(loop)
  })
  const late = f.slice(f.length >> 1)
  const sorted = [...f].sort((a, b) => a - b)
  return { log: log.join(' > '), settledFps: +(1000 * late.length / late.reduce((a, b) => a + b, 0)).toFixed(1), fps: +(1000 * f.length / f.reduce((a, b) => a + b, 0)).toFixed(1), p95ms: +sorted[Math.floor(f.length * 0.95)].toFixed(1), tier: quality.tier, scale: quality.scale, metres: Math.round(race.distance ?? race.roadIndex * 2) }
}, gpu)
console.log(`${rate}x slower CPU ${phone || 'laptop 1366x768'}, gpu ${software ? 'none' : `${gpu}x slower`}: drivable after ${load} ms`, s, problems)
await browser.close()
