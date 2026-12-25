// The police on the highway, on a laptop, a phone and with reduced motion: do they come, is it clear, do they leave.
// Usage: node tools/police.mjs [url] [outDir]
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'

const url = `${process.argv[2] ?? 'http://localhost:4173/'}?stage=highway`
const out = process.argv[3] ?? 'tools/out/police'
mkdirSync(out, { recursive: true })
let failed = false
const check = (name, ok, detail = '') => {
  if (!ok) failed = true
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`)
}

async function chase(name, size) {
  const { browser, page, problems } = await launch({ url, ...size })
  await page.waitForFunction(() => window.looseapex, null, { timeout: 30000 })
  // Steers for the player, along a line that the test picks.
  await page.evaluate(() => {
    const { race } = looseapex
    const step = race.step.bind(race)
    window.line = -8.4
    race.step = (c) => step({ ...c, throttle: 1, steer: Math.max(-1, Math.min(1, (window.line - race.spot.lateral) * 0.5)) })
    race.restart(7)
  })
  await page.waitForFunction(() => looseapex.race.phase === 'racing' && looseapex.race.spot.lateral < -8)
  check(`${name}: nothing on screen before`, !(await page.locator('.police').isVisible()))
  await page.evaluate(() => Object.assign(looseapex.race, { shoulder: 59, points: 25000 }))
  await page.waitForFunction(() => looseapex.race.police)
  await page.waitForTimeout(1300)
  await page.screenshot({ path: `${out}/${name}-1.png` })
  await page.waitForTimeout(450)
  await page.screenshot({ path: `${out}/${name}-2.png` })
  const words = await page.locator('.police p').innerText()
  check(`${name}: says what and how much`, /police/i.test(words) && /−\d/.test(words), words.replace(/\n+/g, ' / '))
  const boxes = await page.evaluate(() => ['.police p', '.score', '.speed', '.tank'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()))
  const [p, ...others] = boxes
  check(`${name}: covers no numbers`, others.every((b) => b.right <= p.left || b.left >= p.right || b.bottom <= p.top || b.top >= p.bottom))
  await page.evaluate(() => {
    looseapex.race.traffic.step = () => {}
    looseapex.race.traffic.cars = []
    window.line = -5.5
  })
  await page.waitForFunction(() => !looseapex.race.police, null, { timeout: 8000 })
  await page.waitForTimeout(100)
  check(`${name}: gone once back in a lane`, !(await page.locator('.police').isVisible()) && (await page.evaluate(() => looseapex.race.phase === 'racing')))
  check(`${name}: no errors`, !problems.length, problems.join(' | '))
  await browser.close()
}

await Promise.all([
  chase('laptop', { width: 1366, height: 768 }),
  chase('phone', { width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
  chase('portrait', { width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
  chase('calm', { width: 1024, height: 640, reducedMotion: 'reduce' }),
])
process.exit(failed ? 1 : 0)
