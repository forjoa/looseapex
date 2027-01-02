// Touch, gamepad, small screens, pause, and adaptive quality in real browsers.
// Usage: node tools/devices.mjs [url] [outDir]
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const stage = `${url}?stage=pass`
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
  const { browser, context, page, problems } = await launch({ url: stage, ...size, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })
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
  const s = await page.evaluate(() => ({ drifting: looseapex.race.vehicle.drifting, steer: looseapex.race.vehicle.steer }))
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
  const { browser, page, problems } = await launch({ url: stage, width: 960, height: 540 })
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
  const s = await page.evaluate(() => ({ steer: looseapex.race.vehicle.steer, drifting: looseapex.race.vehicle.drifting }))
  check('gamepad: stick right steers right, A slides', s.steer < -0.5 && s.drifting, JSON.stringify(s))
  await page.evaluate(() => { pad.axes[0] = 0; hold(0, 0); hold(9, 1) })
  await page.waitForTimeout(100)
  const phase = await page.evaluate(() => looseapex.race.phase)
  check('gamepad: menu restarts', phase === 'countdown', phase)
  check('gamepad: hint matches device', (await page.locator('.hints').innerText()).includes('RT / LT'))
  check('gamepad: console clean', !problems.length, problems.join('; '))
  await browser.close()
}

/** A wheel no browser has a layout for: pedals that rest at 1 and say 0 until they move. */
async function wheel() {
  const { browser, context, page, problems } = await launch({ url: stage, width: 1100, height: 620 })
  await context.addInitScript(() => {
    const wheel = { connected: true, mapping: '', id: 'FR-TEC Turbo Cup (Vendor: 0079 Product: 189c)', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 13 }, () => ({ pressed: false, value: 0 })), timestamp: 0 }
    wheel.vibrationActuator = { playEffect: async () => { window.shaken = (window.shaken ?? 0) + 1 } }
    window.wheel = wheel
    window.press = (i, on) => (wheel.buttons[i] = { pressed: on, value: Number(on) })
    navigator.getGamepads = () => [wheel, null, null, null]
  })
  await ready(page)
  await page.reload()
  await ready(page)
  await page.waitForTimeout(400)
  check('wheel: says it was found', (await page.locator('[data-el=message]').innerText()).includes('wheel found'))
  await page.screenshot({ path: `${out}/wheel-found.png` })
  await page.keyboard.press('Escape')
  await page.click('[data-act=wheel]')
  const asks = (text) => page.waitForFunction((t) => document.querySelector('.wheel .ask')?.textContent === t, text, { timeout: 4000 })
  const axis = async (i, ...values) => { for (const v of values) { await page.evaluate(([i, v]) => (wheel.axes[i] = v), [i, v]); await page.waitForTimeout(60) } }
  const push = async (i) => { await page.evaluate((i) => press(i, true), i); await page.waitForTimeout(120); await page.evaluate((i) => press(i, false), i) }
  await asks('Press the gas')
  await page.screenshot({ path: `${out}/wheel-ask.png` })
  await axis(2, 0.9, 0, -1, -0.2, 1)
  await asks('Press the brake')
  await axis(3, 0.8, -0.4, -1, 0, 1)
  await asks('Turn left and hold')
  await axis(0, -0.3, -0.7)
  await asks('Now right, and hold')
  await axis(0, 0, 0.7)
  await asks('Handbrake and boost')
  await axis(0, 0)
  await push(2)
  await asks('Back to the last checkpoint')
  await page.click('[data-wheel=skip]')
  await asks('Left paddle')
  await push(4)
  await asks('Right paddle')
  await push(5)
  await page.waitForSelector('[data-tune=lock]')
  await axis(0, -0.35); await axis(2, 0)
  await page.screenshot({ path: `${out}/wheel-tune.png` })
  await axis(0, 0); await axis(2, 1)
  await page.click('[data-wheel=close]')
  const go = async (what) => {
    await axis(2, 0.9, -1)
    await racing(page)
    await page.waitForTimeout(2600)
    check(`wheel: ${what}, the gas starts and drives`, (await kmh(page)) > 40, `${await kmh(page)} km/h`)
  }
  await page.keyboard.press('Escape')
  await go('set up')
  await axis(0, -0.35)
  await page.waitForTimeout(400)
  const half = await page.evaluate(() => looseapex.race.vehicle.steer)
  check('wheel: half a turn is half the steering', half > 0.3 && half < 0.6, half.toFixed(2))
  check('wheel: hints speak of a wheel', (await page.locator('.hints').innerText()).includes('pedals'))
  await axis(0, 0); await axis(2, 1)
  await page.reload()
  await ready(page)
  await axis(2, 0.9, 1)
  check('wheel: nothing moves by itself after a reload', (await page.evaluate(() => looseapex.race.phase)) === 'waiting')
  await go('after a reload')
  await axis(2, 1)
  const before = page.url()
  await page.evaluate(() => press(4, true))
  await page.waitForTimeout(200)
  check('wheel: paddles do nothing while racing', page.url() === before)
  check('wheel: it shakes', await page.evaluate(() => (looseapex.race.vehicle.body.setLinvel({ x: 0, y: -9, z: 0 }, true), new Promise((r) => setTimeout(() => r((window.shaken ?? 0) > 0), 500)))))
  check('wheel: console clean', !problems.length, problems.join('; '))
  await browser.close()
}

async function pauseAndQuality() {
  const { browser, page, problems } = await launch({ url: stage, width: 1280, height: 720 })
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
  await page.click('[data-pane=Sound]')
  await page.focus('[data-set=volume]')
  await page.keyboard.press('ArrowLeft')
  const volume = await page.evaluate(() => looseapex.settings.volume)
  check('settings slider works from the keyboard', Math.abs(volume - 0.75) < 0.01, String(volume))
  await page.click('[data-pane=Picture]')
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

/** Thumbs on the highway: no gas pad to hold, one pad to boost, first person, and a tap to go again. */
async function highway(name, size) {
  const { browser, context, page, problems } = await launch({ url: `${url}?stage=highway`, ...size, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })
  await ready(page)
  check(`${name}: starts in first person`, await page.evaluate(() => looseapex.view.inside))
  await page.touchscreen.tap(size.width / 2, size.height * 0.3)
  await racing(page)
  await page.evaluate(() => { looseapex.race.traffic.step = () => {}; looseapex.race.traffic.cars = [] })
  const cdp = await context.newCDPSession(page)
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await page.waitForTimeout(1500)
  const cruise = await kmh(page)
  check(`${name}: drives without holding anything`, cruise > 115, `${cruise} km/h`)
  const b = await page.locator('[data-pad=gas]').boundingBox()
  const boost = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 }
  const left = { x: size.width * 0.2, y: size.height * 0.7, id: 1 }
  await send('touchStart', [boost])
  await page.waitForTimeout(400)
  check(`${name}: the big pad boosts`, await page.evaluate(() => looseapex.race.boosting))
  const from = await page.evaluate(() => looseapex.race.spot.lateral)
  await send('touchStart', [boost, left])
  await send('touchMove', [boost, { ...left, x: left.x - 50 }])
  await page.waitForTimeout(900)
  const moved = (await page.evaluate(() => looseapex.race.spot.lateral)) - from
  check(`${name}: slide left changes lane to the left`, moved > 1, `${moved.toFixed(1)} m`)
  await send('touchEnd', [])
  await page.locator('.buttons [data-act=camera]').tap()
  check(`${name}: the eye looks from behind`, !(await page.evaluate(() => looseapex.view.inside)))
  await page.evaluate(() => { const { race } = looseapex; race.traffic.reset(1, race.spot.s); race.crash(race.traffic.cars[0]) })
  await page.locator('.result').waitFor()
  await page.screenshot({ path: `${out}/${name}-crash.png` })
  const fits = await page.evaluate(() => { const r = document.querySelector('.result').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth })
  check(`${name}: the result fits`, fits)
  await page.locator('.result .main').tap()
  check(`${name}: go again in one tap`, (await page.evaluate(() => looseapex.race.phase)) === 'countdown')
  check(`${name}: console clean`, !problems.length, problems.join('; '))
  await browser.close()
}

/** The menu on every screen: everything in sight, nothing on top of anything, and Play plays. */
async function home([width, height]) {
  const touchy = width < 1000
  const { browser, page, problems } = await launch({ url, width, height, ...(touchy && { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }) })
  await ready(page)
  await page.evaluate(() => {
    localStorage.setItem('looseapex:feats', '[0,1,2]')
    localStorage.setItem('looseapex:rush', '{"2026-12-01":5000,"2026-12-02":7000,"2026-12-03":100}')
  })
  await page.reload()
  await ready(page)
  const misplaced = () => page.evaluate(() => {
    const all = [...document.querySelectorAll('.home button, .buttons [data-act=settings]')].filter((e) => e.offsetParent).map((e) => ({ n: e.textContent.trim().slice(0, 12), r: e.getBoundingClientRect() }))
    const out = all.filter(({ r }) => r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5).map((x) => `${x.n} outside`)
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) out.push(`${a.n} over ${b.n}`) }))
    return out
  })
  // A board without a run: one tap, whatever the road, and it fits.
  await page.route('**/api/board*', (r) => r.fulfill({ json: { total: 23, open: true, rows: Array.from({ length: 10 }, (_, i) => ({ player: String(i), name: 'Sixteen letters!', car: 'crossover', ticks: 6000 + i, score: null, place: i + 1, day: '2026-12-27' })) } }))
  /** A road by its name, on whichever shelf it stands. */
  const road = async (id) => {
    await page.click('.home [data-tab=attack]')
    for (const shelf of await page.evaluate(() => [...document.querySelectorAll('[data-shelf]')].map((b) => b.dataset.shelf))) {
      if (await page.locator(`[data-place=${id}]`).count()) break
      await page.click(`[data-shelf=${shelf}]`)
    }
    await page.click(`.cards [data-place=${id}]`)
  }
  await road('forest')
  const small = await page.evaluate(() => [...document.querySelectorAll('[data-board], [data-tab]')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 40 || r.right > innerWidth || !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }).length)
  check(`menu ${width}x${height}: the board button and every tab can be hit`, !small, String(small))
  await page.click('[data-board=forest]')
  await page.locator('.board li').nth(9).waitFor({ state: 'attached' })
  await page.screenshot({ path: `${out}/board-${width}x${height}.png` })
  const panel = await page.evaluate(() => { const r = document.querySelector('.panel.board').getBoundingClientRect(); return { fits: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, title: document.querySelector('.board h2').textContent } })
  check(`menu ${width}x${height}: a board opens over the menu and fits`, panel.fits && panel.title === 'Forest', JSON.stringify(panel))
  await page.click('.board [data-act=board]')
  for (const name of ['attack', 'drift', 'highway', 'cruise']) {
    await page.click(`.home [data-tab=${name}]`)
    const crowded = await misplaced()
    // Names cut off by their own card, and more on screen than anyone can take in.
    const seen = await page.evaluate(() => ({ cut: [...document.querySelectorAll('.cards button')].filter((c) => { const [a, b] = [c.getBoundingClientRect(), c.querySelector('b').getBoundingClientRect()]; return b.top < a.top + 2 || b.right > a.right || b.bottom > a.bottom }).map((c) => c.textContent), cards: document.querySelectorAll('.cards button').length }))
    check(`menu ${width}x${height}: ${name} fits, and is not too much`, !crowded.length && !seen.cut.length && seen.cards > 0 && seen.cards < 9, crowded.concat(seen.cut).join('; '))
  }
  await page.click('.home [data-tab=attack]')
  check(`menu ${width}x${height}: a tab remembers its road`, (await page.locator('.cards [aria-pressed=true] b').innerText()) === 'Forest')
  await road('coast')
  await page.click('[data-sky=rain]')
  await page.click('[data-turn="1"]')
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${out}/home-${width}x${height}.png` })
  const bad = await misplaced()
  check(`menu ${width}x${height}: everything fits`, !bad.length, bad.join('; '))
  await page.click('.buttons [data-act=settings]')
  const over = () => page.evaluate(() => {
    const p = document.querySelector('.settings:not(.wheel)')
    const r = p.getBoundingClientRect()
    return !p.hidden && r.top >= 0 && r.bottom <= innerHeight && [0.1, 0.5, 0.9].every((k) => p.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * k)))
  })
  check(`menu ${width}x${height}: settings open on top of it`, await over())
  await page.screenshot({ path: `${out}/settings-${width}x${height}.png` })
  await page.keyboard.press('r')
  await page.keyboard.press('Escape')
  check(`menu ${width}x${height}: and close to it again`, await page.evaluate(() => document.querySelector('.settings').hidden && !!document.querySelector('.home') && looseapex.race.phase === 'waiting'))
  // The colours: all in sight, the locked ones locked, and a new one on the car at once.
  await page.click('[data-paints]')
  await page.waitForFunction(() => looseapex.view.chase.indoors)
  for (const tab of ['build', 'engine', 'wheels', 'sound', 'paint']) {
    await page.click(`.shop [data-tab=${tab}]`)
    const over = await page.evaluate(() => { const g = document.querySelector('.shop .goods'); const p = document.querySelector('.shop').getBoundingClientRect(); return g.scrollWidth > g.clientWidth + 1 || p.top < 0 || p.bottom > innerHeight || p.left < 0 || p.right > innerWidth || [...document.querySelectorAll('.shop [data-tab]')].some((b) => b.scrollWidth > b.clientWidth + 1) })
    check(`menu ${width}x${height}: garage, ${tab} fits`, !over)
  }
  await page.locator('.shop .coats').first().waitFor()
  const coats = await page.evaluate(() => {
    const p = document.querySelector('.shop').getBoundingClientRect()
    const b = [...document.querySelectorAll('.coats button')]
    return { fits: p.top >= 0 && p.bottom <= innerHeight && p.left >= 0 && p.right <= innerWidth, open: b.filter((x) => !x.disabled && !/AP$/.test(x.textContent)).map((x) => x.dataset.paint).join() }
  })
  await page.screenshot({ path: `${out}/paints-${width}x${height}.png` })
  check(`menu ${width}x${height}: paints fit, and only the earned ones open`, coats.fits && coats.open === 'factory,red,midnight,cherry', JSON.stringify(coats))
  await page.click('[data-paint=cherry]')
  await page.click('.shop [data-done]')
  check(`menu ${width}x${height}: out of the garage, back on the road`, await page.evaluate(() => !looseapex.view.chase.indoors))
  await page.waitForTimeout(150)
  await page.screenshot({ path: `${out}/home-${width}x${height}.png` })
  await page.click('.play')
  await page.waitForFunction(() => window.looseapex?.race.phase === 'countdown', null, { timeout: 20000 })
  const now = await page.evaluate(() => `${location.search} ${looseapex.race.vehicle.cfg.id}`)
  check(`menu ${width}x${height}: Play goes there`, now === '?stage=coast&weather=rain boxer', now)
  await page.goBack()
  await page.waitForFunction(() => document.querySelector('.home'))
  check(`menu ${width}x${height}: console clean`, !problems.length, problems.join('; '))
  await browser.close()
}

// Some of it: ONLY=drive, wheel, small or large.
const only = process.env.ONLY
const some = (name) => !only || only === name
if (some('drive')) await Promise.all([
  highway('highway-landscape', { width: 844, height: 390 }),
  highway('highway-portrait', { width: 390, height: 844 }),
  touch('phone-landscape', { width: 844, height: 390 }),
  touch('phone-portrait', { width: 390, height: 844 }),
  gamepad(),
  pauseAndQuality(),
])
// On its own: the checks above are about timing, and one more browser makes them late.
if (some('wheel')) await wheel()
if (some('small')) await Promise.all([[360, 740], [390, 844], [844, 390], [740, 360]].map(home))
if (some('large')) await Promise.all([[1280, 720], [1024, 768], [1920, 1080], [820, 1180]].map(home))
process.exit(failed ? 1 : 0)
