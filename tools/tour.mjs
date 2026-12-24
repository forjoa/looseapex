// Screenshots of every place, car and screen, at desktop and phone sizes. Usage: node tools/tour.mjs [url] [outDir]
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? 'tools/out/tour'
mkdirSync(out, { recursive: true })
const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
const views = {
  desktop: { width: 1280, height: 720 },
  portrait: { width: 390, height: 844, ...phone },
  landscape: { width: 844, height: 390, ...phone },
}
let bad = false
await Promise.all(Object.entries(views).map(async ([name, size]) => {
  const { browser, page, problems } = await launch({ url: 'about:blank', ...size })
  const open = async (q) => {
    await page.goto(url + q)
    await page.waitForFunction(() => window.looseapex)
    await page.waitForTimeout(500)
  }
  await open('?stage=pass&car=hatch')
  await page.screenshot({ path: `${out}/${name}-hatch.png` })
  if (name === 'desktop') for (const car of ['hatch', 'crossover', 'boxer', 'coupe', 'truck', 'bike']) {
    await open(`?stage=pass&car=${car}`)
    for (const [n, a] of [['front', 0.6], ['side', 1.57], ['back', 3.6]]) {
      await page.evaluate((angle) => {
        const { view } = looseapex
        const p = view.car.model.root.position
        view.renderer.setAnimationLoop(null)
        const cam = view.chase.camera
        cam.position.set(p.x + Math.sin(angle) * 5, p.y + 1.1, p.z + Math.cos(angle) * 5)
        cam.fov = 45
        cam.updateProjectionMatrix()
        cam.lookAt(p.x, p.y + 0.1, p.z)
        view.renderer.render(view.scene, cam)
        document.querySelector('#ui').hidden = true
      }, a)
      await page.screenshot({ path: `${out}/${car}-${n}.png` })
    }
  }
  await open('?stage=mesa&car=truck')
  await page.screenshot({ path: `${out}/${name}-mesa.png` })
  // Look at the courses from every part of them.
  const looks = { forest: [60, 140, 220, 300, 350, 430, 510, 630, 690, 760, 900], mesa: [70, 150, 260, 400, 520, 640, 780, 850], coast: [90, 210, 330, 430, 560, 650, 730, 800, 930, 1050, 1150, 1260] }
  if (name === 'desktop') for (const [where, spots] of Object.entries(looks)) for (const at of spots) {
    if (at === spots[0]) await open(`?stage=${where}&car=${where === 'mesa' ? 'truck' : 'hatch'}`)
    await page.evaluate((i) => {
      const { race, view } = looseapex
      const p = race.terrain.poseAt(i)
      race.sim.place({ ...p, y: race.terrain.heightAt(p.x, p.z) })
      view.snap()
      document.querySelector('#ui').hidden = true
    }, at)
    await page.waitForTimeout(350)
    await page.screenshot({ path: `${out}/${where}-${at}.png` })
  }
  await open('?stage=forest&car=boxer')
  await page.screenshot({ path: `${out}/${name}-forest.png` })
  await open('?stage=coast&car=crossover')
  await page.screenshot({ path: `${out}/${name}-coast.png` })
  await open('?stage=bowl')
  await page.screenshot({ path: `${out}/${name}-bowl.png` })
  // Slide round the first barrel for real, then jump to the end of the clock.
  await page.evaluate(() => {
    const { race } = looseapex
    race.restart()
    while (race.phase === 'countdown') race.step({ steer: 0, throttle: 0, brake: 0, handbrake: false, digital: true })
    for (let i = 0; i < 420; i++) race.step({ steer: i > 330 ? 1 : 0, throttle: 1, brake: 0, handbrake: i > 330 && i < 370, digital: true })
  })
  await page.waitForTimeout(120)
  await page.screenshot({ path: `${out}/${name}-sliding.png` })
  await page.evaluate(() => { looseapex.race.clock = looseapex.race.limit - 2 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/${name}-result.png` })
  if (problems.length) bad = true
  console.log(name, problems.length ? problems : 'console clean')
  await browser.close()
}))
process.exit(bad ? 1 : 0)
