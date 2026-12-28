// Every car from the front, the side and the back on one sheet per car. Usage: node tools/models.mjs [url] [outDir] [car,car]
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? 'tools/out/models'
const cars = (process.argv[4] ?? 'crossover,boxer,hatch,coupe,truck,bike').split(',')
mkdirSync(out, { recursive: true })
await Promise.all(cars.map(async (car) => {
  const { browser, page, problems } = await launch({ url: `${url}?stage=coast&car=${car}`, width: 1200, height: 800 })
  await page.waitForFunction(() => window.looseapex)
  await page.evaluate(() => looseapex.view.car.model.ready)
  await page.waitForTimeout(400)
  await page.evaluate(() => {
    const { view } = looseapex
    view.renderer.setAnimationLoop(null)
    document.querySelector('#ui').hidden = true
    const p = view.car.model.root.position
    const cam = view.chase.camera
    const { renderer } = view
    cam.clearViewOffset()
    cam.fov = 30
    cam.aspect = 1.5
    cam.updateProjectionMatrix()
    const [w, h] = [600, 400]
    renderer.setPixelRatio(1)
    renderer.setSize(1200, 800, false)
    renderer.setScissorTest(true)
    const q = view.car.model.root.quaternion
    ;[[0.62, 0.9], [Math.PI / 2, 0.35], [3.75, 1.1], [0.02, 0.5]].forEach(([angle, up], i) => {
      const at = p.clone().set(Math.sin(angle) * 9, up, Math.cos(angle) * 9).applyQuaternion(q).add(p)
      cam.position.copy(at)
      cam.lookAt(p.x, p.y + 0.02, p.z)
      renderer.setViewport((i % 2) * w, i < 2 ? h : 0, w, h)
      renderer.setScissor((i % 2) * w, i < 2 ? h : 0, w, h)
      renderer.render(view.scene, cam)
    })
  })
  await page.screenshot({ path: `${out}/${car}.png` })
  if (problems.length) console.log(car, problems)
  await browser.close()
}))
