// The daily loop across browsers: finish a stage in one, open the challenge link in another,
// and check the other engine drives the very same run. Usage: node tools/loop.mjs [url] [outDir]
import { mkdirSync } from 'node:fs'
import { build } from 'vite'
import { firefox } from 'playwright'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? 'tools/out/loop'
mkdirSync(out, { recursive: true })
let failed = false
const check = (name, ok, detail = '') => {
  if (!ok) failed = true
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`)
}
const bot = (await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } }))[0].output[0].code
const ready = (page) => page.waitForFunction(() => window.looseapex, null, { timeout: 30000 })
const day = new Date().toISOString().slice(0, 10)

const a = await launch({ url, permissions: ['clipboard-read', 'clipboard-write'] })
await ready(a.page)
check('a first visit opens the pass', (await a.page.locator('.where').innerText()) === 'the pass')
await a.page.screenshot({ path: `${out}/pass.png` })
await a.page.keyboard.press('KeyT')
await a.page.waitForURL(`**/?day=${day}`)
await ready(a.page)
const where = await a.page.locator('.where').innerText()
check("T opens today's stage", where.includes("today's stage"), where)
await a.page.waitForTimeout(400)
await a.page.screenshot({ path: `${out}/daily.png` })
await a.page.addScriptTag({ content: bot })
// Same rules, same steps, just not waiting for the clock on the wall.
const mine = await a.page.evaluate(() => {
  const { race } = looseapex
  race.restart()
  const drive = Bot.keyboardBot(race, Bot.skills.average, 3)
  let missed = 0
  for (let i = 0; i < 60 * 300 && race.phase !== 'finished'; i++) race.step(drive())
  return { phase: race.phase, ticks: race.clock, frames: Array.from(race.best.frames.slice(-8)) }
})
check('the daily can be finished', mine.phase === 'finished', `${(mine.ticks / 60).toFixed(2)} s`)
await a.page.waitForTimeout(300)
await a.page.screenshot({ path: `${out}/result.png` })
await a.page.click('[data-act=share]')
await a.page.waitForFunction(() => document.querySelector('[data-el=share]').textContent === 'Link copied')
const text = await a.page.evaluate(() => navigator.clipboard.readText())
const link = text.match(/https?:\S+/)[0]
check('sharing copies a link with the run inside', link.includes('#r='), `${text.length} characters: ${text.slice(0, 110)}...`)
await a.page.goto('about:blank')
await a.page.goto(url)
await ready(a.page)
check('a bare link returns to the daily', (await a.page.locator('.where').innerText()).includes("today's stage"))
check('the best time is still there', (await a.page.evaluate(() => looseapex.race.best?.ticks)) === mine.ticks)
await a.page.goto(`${url}?stage=bowl`)
await ready(a.page)
await a.page.keyboard.press('KeyV')
await a.page.waitForFunction(() => window.looseapex?.race.vehicle.cfg.id === 'boxer', null, { timeout: 30000 })
check('V changes the car and it is remembered', (await a.page.locator('.intro [aria-pressed=true]').allInnerTexts()).join() === 'Bowl,Boxer')
await a.page.addScriptTag({ content: bot })
const points = await a.page.evaluate(() => {
  const { race } = looseapex
  race.restart()
  const drive = Bot.arenaBot(race, Bot.skills.average, 4)
  while (race.phase !== 'finished') race.step(drive())
  return race.best.score
})
await a.page.click('[data-act=share]')
await a.page.waitForFunction(() => document.querySelector('[data-el=share]').textContent === 'Link copied')
const arenaText = await a.page.evaluate(() => navigator.clipboard.readText())
check('the arena shares points', arenaText.includes('points in the boxer') && points > 0, arenaText.slice(0, 80))
await a.page.goto(url)
await ready(a.page)
check('a bare link returns to the bowl with its best', (await a.page.evaluate(() => looseapex.race.best?.score)) === points)
// One run on each of the other stages, to be driven again by another engine.
const others = []
for (const [stage, car] of [['mesa', 'truck'], ['coast', 'hatch'], ['forest', 'boxer'], ['pass', 'coupe'], ['pass&weather=rain', 'hatch'], ['mesa', 'bike']]) {
  await a.page.goto(`${url}?stage=${stage}&car=${car}`)
  await ready(a.page)
  await a.page.addScriptTag({ content: bot })
  const run = await a.page.evaluate(() => {
    const { race } = looseapex
    race.restart()
    const drive = Bot.keyboardBot(race, Bot.skills.expert, 1)
    for (let i = 0; i < 60 * 300 && race.phase !== 'finished'; i++) race.step(drive())
    return { ticks: race.best?.ticks, frames: Array.from(race.best?.frames.slice(-8) ?? []) }
  })
  await a.page.click('[data-act=share]')
  await a.page.waitForFunction(() => document.querySelector('[data-el=share]').textContent === 'Link copied')
  const address = (await a.page.evaluate(() => navigator.clipboard.readText())).match(/https?:\S+/)[0]
  check(`the ${stage} in the ${car}`, run.ticks > 0 && address.includes(`stage=${stage}`), `${(run.ticks / 60).toFixed(2)} s`)
  others.push({ stage, run, address })
}
await a.page.close()
check('chromium: console clean', !a.problems.length, a.problems.join('; '))

async function friend(name, page, problems) {
  await page.goto(link)
  await ready(page)
  const t0 = Date.now()
  await page.waitForFunction(() => looseapex.race.rival, null, { timeout: 40000 })
  const r = await page.evaluate(() => ({ ticks: looseapex.race.rival.ticks, frames: Array.from(looseapex.race.rival.frames.slice(-8)), best: document.querySelector('.best').textContent }))
  check(`${name}: drives the same run to the last bit`, r.ticks === mine.ticks && r.frames.join() === mine.frames.join(), `${r.best}, ready after ${Date.now() - t0} ms`)
  await page.keyboard.down('KeyW')
  await page.waitForFunction(() => looseapex.race.clock > 150, null, { timeout: 30000 })
  await page.screenshot({ path: `${out}/${name}-rival.png` })
  check(`${name}: the rival is on the road`, await page.evaluate(() => looseapex.view.rival.model.root.visible))
  check(`${name}: console clean`, !problems.length, problems.join('; '))
}
const b = await launch({ url: 'about:blank' })
await friend('chromium', b.page, b.problems)
await Promise.all([b.page.waitForEvent('load'), b.page.goto(link.replace(/#r=.*/, '#r=broken'))])
await ready(b.page)
await b.page.waitForTimeout(400)
check('a broken link says so and still drives', (await b.page.locator('.message').innerText()).includes('does not run'))
const fox = await firefox.launch()
// Playwright's viewport emulation is not needed here; the window size will do.
const arenaLink = arenaText.match(/https?:\S+/)[0]
const c = await (await fox.newContext({ viewport: null })).newPage()
const problems = []
c.on('pageerror', (e) => problems.push(String(e)))
c.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
await friend('firefox', c, problems)
await c.goto('about:blank')
await c.goto(arenaLink)
await ready(c)
await c.waitForFunction(() => looseapex.race.rival, null, { timeout: 40000 })
const theirs = await c.evaluate(() => ({ score: looseapex.race.rival.score, me: looseapex.race.vehicle.cfg.id, best: document.querySelector('.best').textContent }))
check('firefox: a boxer challenge in the arena scores the same, driven in the crossover', theirs.score === points && theirs.me === 'crossover', theirs.best)
for (const { stage, run, address } of others) {
  await c.goto('about:blank')
  await c.goto(address)
  await ready(c)
  await c.waitForFunction(() => looseapex.race.rival, null, { timeout: 40000 })
  const again = await c.evaluate(() => ({ ticks: looseapex.race.rival.ticks, frames: Array.from(looseapex.race.rival.frames.slice(-8)) }))
  check(`firefox: the ${stage} to the last bit`, JSON.stringify(again) === JSON.stringify(run))
}
await Promise.all([a.browser.close(), b.browser.close(), fox.close()])
process.exit(failed ? 1 : 0)
