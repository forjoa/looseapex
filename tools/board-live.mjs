// The real leaderboard on the real site: posts a bot's run as "test", races it, takes it down again.
// Usage: node tools/board-live.mjs [query, default ?stage=bowl]
import { build } from 'vite'
import { launch } from './browser.mjs'

const q = process.argv[2] ?? '?stage=bowl'
const bot = (await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } }))[0].output[0].code
const { browser, page, problems } = await launch({ url: `https://forjoa.github.io/looseapex/${q}` })
const ready = () => page.waitForFunction(() => window.looseapex, null, { timeout: 30000 })
await ready()
await page.addScriptTag({ content: bot })
const mine = await page.evaluate(() => {
  const { race } = looseapex
  race.restart()
  const next = !race.terrain ? Bot.highwayBot(race, 1, 9, 1) : race.drift ? Bot.arenaBot(race, Bot.skills.average, 2) : Bot.keyboardBot(race, Bot.skills.expert, 1)
  for (let i = 0; i < 60 * 300 && race.phase !== 'finished'; i++) race.step(!race.terrain && race.clock > 5400 ? { steer: 0, throttle: 1, brake: 0, handbrake: false, digital: true } : next())
  return { ticks: race.best.ticks, score: race.best.score ?? null }
})
try {
  await page.click('.result [data-act=board]')
  await page.fill('.board form input', 'test')
  const t0 = Date.now()
  await page.click('.board form .main')
  await page.locator('.board li.me').waitFor({ timeout: 30000 })
  console.log(`posted in ${Date.now() - t0} ms:`, (await page.locator('.board li.me').innerText()).replace(/\n/g, ' '), '|', await page.locator('.board .note').innerText())
  await Promise.all([page.waitForEvent('load'), page.locator('.board li.me button').click()])
  await ready()
  await page.waitForFunction(() => looseapex.race.rival, null, { timeout: 30000 })
  const rival = await page.evaluate(() => ({ ticks: looseapex.race.rival.ticks, score: looseapex.race.rival.score ?? null }))
  console.log('racing it back:', JSON.stringify(rival) === JSON.stringify(mine) ? 'same run' : `DIFFERENT ${JSON.stringify([mine, rival])}`)
} finally {
  await page.keyboard.press('Escape')
  await page.click('[data-act=leave]')
  await page.waitForFunction(() => document.querySelector('.message').textContent.includes('off the boards'), null, { timeout: 20000 })
  console.log('test run removed; console:', problems.length ? problems : 'clean')
  await browser.close()
}
