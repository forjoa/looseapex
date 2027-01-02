// Drives a cruise in a real browser: the line it opens with, a screen that empties itself, rain, a held speed, the radio.
// Usage: node tools/cruise.mjs [url]
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
let failed = 0
const check = (name, ok, more = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, more); if (!ok) failed++ }
const { browser, page, problems } = await launch({ url, width: 1280, height: 720 })
const ready = () => page.waitForFunction(() => window.looseapex)
const seen = (selector) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && [e, ...(function* () { for (let p = e.parentElement; p; p = p.parentElement) yield p })()].every((p) => Number(getComputedStyle(p).opacity) > 0.02)).map((e) => e.className || e.dataset.act), selector)
const asked = []
page.on('request', (r) => { if (r.url().includes('/api/')) asked.push(r.url()) })
// Their player, or something that talks like it: a list of which the first two may not play here.
await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: `<script>
  let n = 0
  const say = (m) => parent.postMessage(JSON.stringify(m), '*')
  const next = () => setTimeout(() => (n++ < (location.search.includes('NOTHING') ? 99 : 2) ? say({ event: 'onError', info: 150 }) : say({ event: 'infoDelivery', info: { playerState: 1 } })), 30)
  addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.func === 'addEventListener' || m.func === 'nextVideo') next(); if (m.func === 'pauseVideo') say({ event: 'infoDelivery', info: { playerState: 2 } }) })
</script>` }))

// Fits every screen, menu and opening panel both.
const sizes = Promise.all([[1280, 720], [844, 390], [740, 360], [390, 844], [360, 640]].map(async ([width, height]) => {
  const small = await launch({ url, width, height, hasTouch: width < 1000, isMobile: width < 1000 })
  await small.page.waitForFunction(() => window.looseapex)
  await small.page.click('[data-tab="cruise"]')
  const over = await small.page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.cards > button, .tabs button, .choices .picker:not([hidden])')].map((e) => e.getBoundingClientRect())
    return boxes.some((a, i) => a.right > innerWidth + 1 || boxes.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1))
  })
  check(`menu ${width}x${height}: roads to cruise fit`, !over)
  const play = await small.page.locator('.home .play').boundingBox()
  check(`menu ${width}x${height}: play is in sight`, play.y + play.height <= height, JSON.stringify(play))
  await small.page.goto(`${url}?stage=cruise-forest`)
  await small.page.waitForFunction(() => window.looseapex)
  const r = await small.page.locator('.tape').boundingBox()
  check(`panel ${width}x${height} fits`, r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, JSON.stringify(r))
  await small.page.screenshot({ path: `tools/out/cruise-${width}x${height}.png` })
  await small.browser.close()
}))

await ready()
await page.click('[data-tab="cruise"]')
check('no board for it in the menu', !(await page.locator('[data-board]').isVisible()))
await Promise.all([page.waitForEvent('load'), page.click('.play')])
await ready()
check('it opens with the line', (await page.locator('.tape h2').innerText()) === 'pon tu playlist favorita' && (await page.evaluate(() => looseapex.race.phase)) === 'waiting')
await page.fill('[data-list]', 'https://www.youtube.com/watch?v=x&list=PL0123456789abcdef')
await page.click('.tape form button')
await page.waitForFunction(() => document.querySelector('.radio').dataset.state === 'on' && looseapex.race.phase === 'racing')
check('a playlist plays, past what may not', true)
await page.click('[data-radio=toggle]')
await page.waitForFunction(() => document.querySelector('[data-radio=toggle]').textContent === 'Play')
await page.click('[data-radio=off]')
check('closing the radio takes its player away', !(await page.locator('iframe').count()))

await page.keyboard.down('KeyW')
await page.waitForFunction(() => looseapex.race.vehicle.forwardSpeed > 14)
await page.keyboard.press('KeyX')
await page.keyboard.up('KeyW')
const held = await page.evaluate(() => looseapex.race.vehicle.forwardSpeed)
check('the screen says something when asked', (await seen('.speed, .buttons')).length === 2)
await page.waitForTimeout(5600)
check('and then it is empty', !(await seen('#ui > *, .speed span, .hints div, .buttons button')).filter((c) => !/^(message|note-call|touch|earning)/.test(c)).length, (await seen('#ui > *')).join())
check('no points either', !(await page.locator('.earning').textContent()))
check('no clock, score, gate or place anywhere', !(await seen('.clock, .score, .strip, .arcade, .police, [data-act=restart], .buttons [data-act=board]')).length)
const now = await page.evaluate(() => looseapex.race.vehicle.forwardSpeed)
check('the speed holds by itself', Math.abs(now - held) < 2, `${(held * 3.6).toFixed(0)} -> ${(now * 3.6).toFixed(0)} km/h`)
await page.keyboard.press('KeyA')
check('steering does not bring it back', await page.evaluate(() => document.body.classList.contains('asleep')))
await page.keyboard.press('KeyB')
const wet = await page.evaluate(() => ({ rain: looseapex.view.country.raining, ground: looseapex.race.terrain.weather, wheel: looseapex.race.vehicle.wheels[0].surface }))
check('any other key does, and rain changes no grip', wet.rain && wet.ground === 'dry' && wet.wheel !== 'wet' && !(await page.evaluate(() => document.body.classList.contains('asleep'))), JSON.stringify(wet))
await page.waitForTimeout(400)
await page.screenshot({ path: 'tools/out/cruise-rain.png' })

await page.keyboard.press('KeyO')
const still = await page.evaluate(() => looseapex.race.vehicle.position.x)
check('a photo has nothing on it', !(await seen('#ui > *')).length)
await page.waitForTimeout(300)
check('and the world waits', still === (await page.evaluate(() => looseapex.race.vehicle.position.x)))
await page.keyboard.press('KeyO')
await page.keyboard.press('KeyL')
await page.fill('[data-list]', 'PLNOTHING0123456789')
await page.click('.tape form button')
await page.waitForFunction(() => !document.querySelector('iframe') && document.querySelector('.tape .fine').textContent.startsWith('Nothing'))
check('a list that may not play at all gives up and says so', true)
await page.keyboard.press('KeyC')
check('back on the road, without a price', await page.evaluate(() => looseapex.race.clock === 0 && looseapex.race.penalties === 0 && looseapex.race.phase === 'racing'))
await page.keyboard.press('KeyL')
await Promise.all([page.waitForEvent('load'), page.click('.tape [data-night="1"]')])
await ready()
check('the other light, same road', page.url().includes('cruise-coast-night'))
const kept = await page.evaluate(() => Object.keys(localStorage).filter((k) => !/settings|last|car|weather|guest/.test(k)))
check('nothing was kept, nothing was sent', !kept.length && !asked.length, [...kept, ...asked].join())
check('console clean', !problems.length, problems.slice(0, 3).join(' | '))
await browser.close()
await sizes
process.exit(failed ? 1 : 0)
