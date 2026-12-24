// Parks the car along the stage and photographs it. Usage: node tools/shots.mjs outDir metres...
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'
const [out, ...at] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const { browser, page, problems } = await launch({ url: 'http://localhost:5173/', width: 960, height: 540 })
await page.waitForFunction(() => window.looseapex, { timeout: 20000 })
for (const m of at) {
  await page.evaluate((i) => {
    const { race, view } = window.looseapex
    race.phase = 'waiting'
    race.sim.place(race.terrain.poseAt(i))
    view.snap()
  }, Number(m) / 2)
  await page.waitForTimeout(350)
  await page.screenshot({ path: `${out}/${m.padStart(4, '0')}.png` })
}
console.log(await page.evaluate(() => { const i = window.looseapex.view.renderer.info; return `calls ${i.render.calls} tris ${i.render.triangles} geos ${i.memory.geometries}` }), problems)
await browser.close()
