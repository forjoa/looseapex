// Photographs every mode for the front page. Usage: node tools/cards.mjs [url] [names]
import { build } from 'vite'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const code = (await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } }))[0].output[0].code
const shots = [
  ['highway', '?stage=highway&car=crossover', 13], ['rush', '?rush=2026-12-24&car=coupe', 16], ['daily', '?day=2026-12-20&car=hatch', 14], ['pass', '?stage=pass&car=crossover', 12], ['coast', '?stage=coast&car=boxer', 13],
  ['forest', '?stage=forest&car=hatch', 11], ['mesa', '?stage=mesa&car=truck', 12], ['bowl', '?stage=bowl&car=coupe', 9],
  ['hills', '?stage=hills&car=coupe', 29], ['proving', '?stage=proving&car=hatch', 26], ['ardennes', '?stage=ardennes&car=boxer', 38], ['wood', '?stage=wood&car=coupe', 19], ['quarry', '?stage=quarry&car=crossover', 21],
].filter(([name]) => !process.argv[3] || process.argv[3].split(',').includes(name))
await Promise.all([0, 1, 2].map(async (lane) => {
  for (const [name, query, seconds] of shots.filter((_, i) => i % 3 === lane)) {
    const wide = name === 'highway'
    const { browser, page, problems } = await launch({ url: url + query, width: wide ? 760 : 420, height: wide ? 330 : 280 })
    await page.waitForFunction(() => window.looseapex)
    await page.addScriptTag({ content: code })
    await page.addStyleTag({ content: '#ui { display: none }' })
    await page.evaluate(async ([s, mode]) => {
      const { race, view, settings } = looseapex
      settings.ghost = view.showGhost = false
      if (!race.terrain) view.inside = false
      race.restart(11)
      const bot = !race.terrain ? Bot.highwayBot(race, 0.7, 3, 2) : race.drift ? Bot.arenaBot(race, Bot.skills.expert, 2) : Bot.keyboardBot(race, Bot.skills.expert, 2)
      for (let i = 0; i < s * 60 + 180 - 40; i++) { race.step(bot()); view.car.capture(race.vehicle) }
      await new Promise((done) => {
        let n = 0
        const tick = () => { if (n++ > 40) return done(); requestAnimationFrame(tick) }
        const step = race.step.bind(race)
        race.step = () => step(bot())
        tick()
      })
    }, [seconds, name])
    await page.screenshot({ path: `public/cards/${name}.jpg`, type: 'jpeg', quality: 72 })
    if (problems.length) console.log(name, problems)
    await browser.close()
  }
}))
