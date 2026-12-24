// Touch, gamepad, small screens, pause, and adaptive quality in real browsers.
// Usage: node tools/devices.mjs [url] [outDir]
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? 'tools/out/devices'
mkdirSync(out, { recursive: true })
const kmh = (page) => page.evaluate(() => Math.round(Math.hypot(looseapex.race.vehicle.forwardSpeed, looseapex.race.vehicle.sideSpeed) * 3.6))
const ready = (page) => page.waitForFunction(() => window.looseapex)
const racing = (page) => page.waitForFunction(() => looseapex.race.phase === 'racing')
let failed = false
const check = (name, ok, detail = '') => {
  if (!ok) failed = true
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`)
}

async function touch(name, size) {
  const { browser, context, page, problems } = await launch({ url, ...size, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })
  await ready(page)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-start.png` })
  await page.touchscreen.tap(size.width / 2, size.height / 2)
  await racing(page)
  const cdp = await context.newCDPSession(page)
  const center = async (pad) => {
    const b = await page.locator(`[data-pad=${pad}]`).boundingBox()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const [gas, driftPad, brake] = [await center('gas'), await center('drift'), await center('brake')]
  const left = { x: size.width * 0.2, y: size.height * 0.7, id: 1 }
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [{ ...gas, id: 2 }])
  await page.waitForTimeout(3300)
  const fast = await kmh(page)
  check(`${name}: gas pad drives`, fast > 45, `${fast} km/h`)
  await send('touchStart', [{ ...gas, id: 2 }, left])
  await send('touchMove', [{ ...driftPad, id: 2 }, { ...left, x: left.x - 60 }])
  await page.waitForTimeout(650)
  const s = await page.evaluate(() => ({ drifting: looseapex.race.vehicle.arcade.drifting, steer: looseapex.race.vehicle.steer }))
  await page.screenshot({ path: `${out}/${name}-drift.png` })
  check(`${name}: slide left steers left, rolling onto drift slides`, s.steer > 0.5 && s.drifting, JSON.stringify(s))
  await send('touchMove', [{ ...brake, id: 2 }, left])
  await page.waitForTimeout(1500)
  const slow = await kmh(page)
  check(`${name}: brake pad stops`, slow < fast * 0.5, `${slow} km/h`)
  await send('touchEnd', [])
  await page.locator('.buttons [data-act=restart]').tap()
  const again = await page.evaluate(() => looseapex.race.phase)
  check(`${name}: restart in one tap`, again === 'countdown', again)
  check(`${name}: console clean`, !problems.length, problems.join('; '))
  await browser.close()
}

async function gamepad() {
  const { browser, page, problems } = await launch({ url, width: 960, height: 540 })
  await ready(page)
  await page.evaluate(() => {
    const pad = { connected: true, mapping: 'standard', id: 'test pad', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 }
    window.pad = pad
    window.hold = (i, v) => (pad.buttons[i] = { pressed: v > 0.1, value: v })
    navigator.getGamepads = () => [pad, null, null, null]
  })
  await page.evaluate(() => hold(7, 1))
  await racing(page)
  await page.waitForTimeout(3200)
  const fast = await kmh(page)
  check('gamepad: trigger starts and drives', fast > 45, `${fast} km/h`)
  await page.evaluate(() => { pad.axes[0] = 1; hold(0, 1) })
  await page.waitForTimeout(600)
  const s = await page.evaluate(() => ({ steer: looseapex.race.vehicle.steer, drifting: looseapex.race.vehicle.arcade.drifting }))
  check('gamepad: stick right steers right, A slides', s.steer < -0.5 && s.drifting, JSON.stringify(s))
  await page.evaluate(() => { pad.axes[0] = 0; hold(0, 0); hold(9, 1) })
  await page.waitForTimeout(100)
  const phase = await page.evaluate(() => looseapex.race.phase)
  check('gamepad: menu restarts', phase === 'countdown', phase)
  check('gamepad: hint matches device', (await page.locator('.hints').innerText()).includes('RT / LT'))
  check('gamepad: console clean', !problems.length, problems.join('; '))
  await browser.close()
}

async function pauseAndQuality() {
  const { browser, page, problems } = await launch({ url, width: 1280, height: 720 })
  await ready(page)
  await page.keyboard.press('ArrowUp')
  await racing(page)
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(800)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${out}/settings.png` })
  const a = await page.evaluate(() => looseapex.race.clock)
  await page.waitForTimeout(500)
  const b = await page.evaluate(() => looseapex.race.clock)
  check('settings pause the clock', a === b, `${a} ${b}`)
  await page.focus('[data-set=volume]')
  await page.keyboard.press('ArrowLeft')
  const volume = await page.evaluate(() => looseapex.settings.volume)
  check('settings slider works from the keyboard', Math.abs(volume - 0.75) < 0.01, String(volume))
  await page.selectOption('[data-set=quality]', 'low')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/low.png` })
  await page.keyboard.press('Escape')
  await page.selectOption('[data-set=quality]', 'auto')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  // Feed the controller fake frame times: 26 ms must cost pixels, then a tier; 16.6 gives them back.
  const q = await page.evaluate(() => {
    const { quality } = looseapex
    const real = quality.frame.bind(quality)
    quality.frame = () => {}
    const trace = []
    let ms = 30
// A machine that needs 40 ms for the full picture, and less for fewer pixels.
    for (let i = 0; i < 40 * 5; i++) { real(Math.max(16.7, 40 * (0.2 + 0.8 * quality.scale ** 2))); if (i % 40 === 39) trace.push(`${quality.tier}@${quality.scale.toFixed(2)}`) }
    const lowest = { tier: quality.tier, scale: quality.scale }
    for (let i = 0; i < 40 * 120; i++) real(16.6)
    return { trace, lowest, after: quality.scale, width: document.querySelector('canvas').width }
  })
  check('slow frames lower resolution, fast frames restore it', q.lowest.scale <= 0.61 && q.after === 1, JSON.stringify(q))
  await page.evaluate(() => localStorage.setItem('looseapex:tier', JSON.stringify({ tier: 'low', scale: 0.7, at: Date.now() })))
  await page.reload()
  await page.waitForFunction(() => window.looseapex)
  const back = await page.evaluate(() => ({ tier: looseapex.quality.tier, scale: looseapex.quality.scale, smooth: looseapex.view.renderer.getContext().getContextAttributes().antialias }))
  check('starts at what this machine settled on last time', back.tier === 'low' && back.scale === 0.7 && !back.smooth, JSON.stringify(back))
  check('pause and quality: console clean', !problems.length, problems.join('; '))
  await browser.close()
}

await Promise.all([
  touch('phone-landscape', { width: 844, height: 390 }),
  touch('phone-portrait', { width: 390, height: 844 }),
  gamepad(),
  pauseAndQuality(),
])
process.exit(failed ? 1 : 0)
