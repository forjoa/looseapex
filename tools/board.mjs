// The leaderboard from the player's side: post, get beaten, race the leader, leave.
// Starts its own server with a database in memory and its own build. Usage: node tools/board.mjs [outDir]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { build, preview } from 'vite'
import { launch } from './browser.mjs'

const out = process.argv[2] ?? 'tools/out/board'
mkdirSync(out, { recursive: true })
process.env.VITE_BOARD = 'http://localhost:8787'
const server = spawn('node', ['server/dev.ts', '8787'], { stdio: ['ignore', 'pipe', 'inherit'] })
process.on('exit', () => server.kill())
process.on('SIGTERM', () => process.exit(1))
await new Promise((r) => server.stdout.once('data', r))
await build({ logLevel: 'error', build: { outDir: 'tools/out/board-dist', emptyOutDir: true } })
const site = await preview({ logLevel: 'error', build: { outDir: 'tools/out/board-dist' }, preview: { port: 4174, strictPort: true } })
const url = 'http://localhost:4174/?stage=bowl'
const bot = (await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } }))[0].output[0].code

let failed = false
const check = (name, ok, detail = '') => {
  if (!ok) failed = true
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`)
}
const ready = (p) => p.waitForFunction(() => window.looseapex, null, { timeout: 30000 })
const drive = async (p, seed, skill = 'average') => {
  await p.addScriptTag({ content: bot })
  return p.evaluate(([n, s]) => {
    const { race } = looseapex
    race.restart()
    const next = Bot.arenaBot(race, Bot.skills[s], n)
    while (race.phase !== 'finished') race.step(next())
    return race.best.score
  }, [seed, skill])
}
const rows = (p) => p.locator('.board li').allInnerTexts()

const a = await launch({ url })
await ready(a.page)
await a.page.keyboard.press('KeyL')
await a.page.waitForFunction(() => document.querySelector('.board .note').textContent.startsWith('Nobody yet'))
check('an empty board says so, and has nothing to post', !(await a.page.locator('.board form').isVisible()))
await a.page.keyboard.press('KeyL')
const low = await drive(a.page, 1)
await a.page.click('.result [data-act=board]')
await a.page.locator('.board form').waitFor()
// Letters that are also game keys must end up in the name, not in the game.
await a.page.locator('.board form input').pressSequentially('Rally L')
await a.page.screenshot({ path: `${out}/name.png` })
await a.page.keyboard.press('Enter')
await a.page.locator('.board li.me').waitFor()
check('a run goes up under the typed name', (await rows(a.page))[0].includes('Rally L') && !(await a.page.locator('.board form').isVisible()), String(await rows(a.page)))

const b = await launch({ url, width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await ready(b.page)
// Whoever comes second has to be better for the rest of this to mean anything.
let high = 0
for (let seed = 2; high <= low && seed < 12; seed++) high = await drive(b.page, seed, 'expert')
await b.page.click('.result [data-act=board]')
await b.page.fill('.board form input', '<img src=x>')
await b.page.screenshot({ path: `${out}/phone-name.png` })
await b.page.click('.board form .main')
await b.page.locator('.board li.me').waitFor()
await b.page.screenshot({ path: `${out}/phone.png` })
check('the better run is first, whatever its name', high > low && (await b.page.locator('.board li').first().getAttribute('class')) === 'me' && (await b.page.locator('.board img').count()) === 0)

await a.page.click('.board .row [data-act=board]')
await a.page.keyboard.press('KeyL')
await a.page.waitForFunction(() => document.querySelectorAll('.board li').length === 2)
await a.page.screenshot({ path: `${out}/two.png` })
await Promise.all([a.page.waitForEvent('load'), a.page.locator('.board li button').first().click()])
await ready(a.page)
await a.page.waitForFunction(() => looseapex.race.rival, null, { timeout: 30000 })
check('racing the leader loads their run', (await a.page.evaluate(() => looseapex.race.rival.score)) === high)
const better = await drive(a.page, 3)
if (better > low) {
  await a.page.waitForFunction(() => document.querySelector('[data-el=toBoard]').textContent.startsWith('Board:'), null, { timeout: 20000 })
  await a.page.screenshot({ path: `${out}/placed.png` })
  check('a new best posts itself', true, await a.page.locator('[data-el=toBoard]').innerText())
}
// Leaving the page says what was driven, once, and in very few bytes.
const beats = []
server.stdout.on('data', (d) => beats.push(...String(d).split('\n').filter((l) => l.startsWith('beat'))))
{
  const d = await launch({ url: 'http://localhost:4174/?stage=pass' })
  await ready(d.page)
  await d.page.evaluate(() => Object.defineProperty(navigator, 'webdriver', { value: false }))
  await d.page.keyboard.press('KeyW')
  await d.page.waitForFunction(() => looseapex.race.phase === 'racing')
  await d.page.goto('about:blank')
  await new Promise((r) => setTimeout(r, 1200))
  const said = beats.map((b) => JSON.parse(b.slice(5)))
  check('small messages, and what was driven is in them', beats.length >= 1 && beats.every((b) => b.length < 700) && said.some((b) => Object.keys(b.sums).some((k) => k.startsWith('start '))), beats.at(-1))
  await d.browser.close()
}

// The same board from the menu, without driving.
const c = await launch({ url: 'http://localhost:4174/' })
await ready(c.page)
await c.page.click('[data-board=bowl]')
await c.page.waitForFunction(() => document.querySelectorAll('.board li').length === 2)
check('from the menu, one tap shows the board', (await c.page.locator('.board .note').innerText()).includes('You have no points here yet') && (await c.page.evaluate(() => looseapex.race.phase)) === 'waiting', await c.page.locator('.board .with').first().innerText())
await c.page.click('[data-act=fresh]')
await c.page.waitForFunction(() => document.querySelectorAll('.board li').length === 2)
await c.page.screenshot({ path: `${out}/menu.png` })
await c.page.keyboard.press('Escape')
await c.page.click('[data-board=coast]')
await c.page.waitForFunction(() => document.querySelector('.board .note').textContent.startsWith('Nobody yet'))
await Promise.all([c.page.waitForEvent('load'), c.page.click('[data-act=playBoard]')])
await c.page.waitForFunction(() => window.looseapex?.race.phase === 'countdown')
check('and Play drives there', c.page.url().includes('stage=coast'))
await c.page.goto(`${url}&board`)
await c.page.waitForFunction(() => document.querySelectorAll('.board li').length === 2)
check('a shared link opens the board', true)
b.problems.push(...c.problems)
await c.browser.close()

await a.page.keyboard.press('Escape')
await a.page.click('[data-act=leave]')
await a.page.waitForFunction(() => document.querySelector('.message').textContent.includes('off the boards'))
const left = await (await fetch('http://localhost:8787/api/board?board=bowl:4')).json()
check('leaving takes my runs down and nobody else\'s', left.total === 1 && left.rows[0].score === high)

check('console clean', !a.problems.length && !b.problems.length, [...a.problems, ...b.problems].join('; '))
server.kill()
await b.page.goto(url)
await ready(b.page)
await b.page.click('.buttons [data-act=board]')
await b.page.waitForFunction(() => document.querySelector('.board .note').textContent.includes('cannot be reached'))
check('without the server the game says so and goes on', true)
await Promise.all([a.browser.close(), b.browser.close()])
await site.close()
process.exit(failed ? 1 : 0)
