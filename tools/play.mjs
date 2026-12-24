// Plays a whole run in a real browser with real key events, and measures it.
// Usage: node tools/play.mjs [url] [outDir] [skill]
import { mkdirSync } from 'node:fs'
import { build } from 'vite'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? 'tools/out'
const skill = process.argv[4] ?? 'expert'
mkdirSync(out, { recursive: true })
const result = await build({
  configFile: false, logLevel: 'error',
  build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } },
})
const botCode = result[0].output[0].code

const t0 = Date.now()
const { browser, page, problems } = await launch({ url, width: 1920, height: 1080 })
await page.waitForFunction(() => window.looseapex)
const loaded = Date.now() - t0
await page.addScriptTag({ content: botCode })
const drive = (name) => page.evaluate((skillName) => {
  const { race, quality } = window.looseapex
  const keys = { left: 'ArrowLeft', right: 'ArrowRight', gas: 'ArrowUp', brake: 'ArrowDown', hand: 'Space' }
  const held = new Set()
  const set = (code, on) => {
    if (on === held.has(code)) return
    on ? held.add(code) : held.delete(code)
    dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }))
  }
  const bot = race.drift ? Bot.arenaBot(race, Bot.skills[skillName], 2) : Bot.keyboardBot(race, Bot.skills[skillName], 2)
  const stats = (window.stats = { frames: [], scales: [], minScale: 1 })
  let lastClock = -1
  let last = performance.now()
  const loop = (now) => {
    if (race.phase === 'racing') { stats.frames.push(now - last); stats.minScale = Math.min(stats.minScale, quality.scale) }
    last = now
    if (race.phase === 'finished') { for (const k of [...held]) set(k, false); return }
    let c = null
    for (; lastClock < race.clock; lastClock++) c = bot()
    if (c) { set(keys.left, c.steer > 0); set(keys.right, c.steer < 0); set(keys.gas, !!c.throttle); set(keys.brake, !!c.brake); set(keys.hand, c.handbrake) }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}, name)

await page.waitForTimeout(400)
await page.screenshot({ path: `${out}/00-start.png` })
await page.keyboard.press('ArrowUp')
await drive(skill)
let shot = 1
const began = Date.now()
while (Date.now() - began < 170_000) {
  await page.waitForTimeout(7000)
  await page.screenshot({ path: `${out}/${String(shot++).padStart(2, '0')}.png` })
  if (await page.evaluate(() => window.looseapex.race.phase === 'finished')) break
}
await page.waitForTimeout(600)
await page.screenshot({ path: `${out}/99-finish.png` })
const s = await page.evaluate(() => {
  const { race, quality } = window.looseapex
  const f = window.stats.frames.slice(5).sort((a, b) => a - b)
  const avg = f.reduce((a, b) => a + b, 0) / f.length
  return {
    phase: race.phase, score: race.drift?.points, time: race.clock / 60, penalties: race.penalties, best: race.best?.ticks / 60, ghostFrames: race.best?.frames.length / 8,
    fps: 1000 / avg, p99ms: f[Math.floor(f.length * 0.99)], worst: f.at(-1), over20ms: f.filter((x) => x > 20).length, frames: f.length,
    minScale: window.stats.minScale, tier: quality.tier, canvas: [view.width, view.height],
  }
})
console.log(`interactive after ${loaded} ms`, s)
// Restart must be immediate and bring the ghost along; the ghost must survive a reload.
const restart = await page.evaluate(() => {
  const { race, view } = window.looseapex
  const t = performance.now()
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }))
  dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }))
  return { ms: performance.now() - t, phase: race.phase, clock: race.clock, z: view.car.model.root.position.z }
})
await page.reload()
await page.waitForFunction(() => window.looseapex)
const kept = await page.evaluate(() => window.looseapex.race.best?.ticks / 60)
console.log('restart', restart, 'best after reload', kept)
console.log('console problems:', problems)
await browser.close()
process.exit(s.phase === 'finished' && !problems.length && kept === s.best ? 0 : 1)
