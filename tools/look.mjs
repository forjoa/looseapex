// A car of the game seen through the camera of a photograph, or through any other.
// Usage: node tools/look.mjs url jobs.json   jobs: [{ car, out, size: [w, h], stage?, plain?, lit?, views: [{ out, back?, f, at: [x, y, z], right, down, forward }] }]
// Cameras are in metres of the game's car, over the ground at the middle between its axles.
import { readFileSync } from 'node:fs'
import { launch } from './browser.mjs'

const [url, file] = process.argv.slice(2)
const jobs = JSON.parse(readFileSync(file, 'utf8'))
await Promise.all(jobs.map(async (job) => {
  const { browser, page, problems } = await launch({ url: `${url}?stage=${job.stage ?? 'coast'}&car=${job.car}${job.query ?? ''}`, width: 640, height: 400 })
  await page.waitForFunction(() => window.looseapex, null, { timeout: 60000 })
  const dressed = await page.evaluate(() => looseapex.view.car.model.ready)
  await page.waitForTimeout(500)
  for (const v of job.views) {
    const data = await page.evaluate(({ job, v }) => {
      const { view } = looseapex
      const { renderer, scene, car } = view
      const { root, pops, wheels } = car.model
      renderer.setAnimationLoop(null)
      const cfg = car.cfg ?? view.race.vehicle.cfg
      // The tyres as they stand: the wheels straight, the coach level.
      const ground = Math.min(...wheels.map((w) => w.position.y)) - cfg.wheels.radius
      for (const w of wheels) w.rotation.y = 0
      car.model.coach.rotation.set(0, 0, 0)
      if (pops) pops.group.position.y = v.lit ?? job.lit ? 0 : -pops.drop
      const [w, h] = v.size ?? job.size
      const cam = view.chase.camera
      cam.clearViewOffset()
      const mid = (cfg.wheels.frontZ + cfg.wheels.rearZ) / 2
      root.updateMatrixWorld(true)
      const M = root.matrixWorld.clone()
      const vec = (a) => root.position.clone().set(...a)
      const local = cam.matrix.clone().makeBasis(vec(v.right), vec(v.down).negate(), vec(v.forward).negate())
      local.setPosition(v.at[0], v.at[1] + ground, v.at[2] + mid)
      M.multiply(local)
      M.decompose(cam.position, cam.quaternion, cam.scale)
      const away = Math.hypot(...v.at)
      cam.near = Math.max(0.05, away - 4)
      cam.far = away + 900
      cam.fov = (2 * Math.atan(h / 2 / v.f) * 180) / Math.PI
      cam.aspect = w / h
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld(true)
      if (job.plain) {
        for (const o of scene.children) if (!o.isLight && o !== root) o.visible = false
        scene.fog = null
        scene.background = cam.constructor && view.sun.color.clone().set(v.back ?? '#ff00ff')
      }
      renderer.setPixelRatio(1)
      renderer.setSize(w, h, false)
      renderer.render(scene, cam)
      return renderer.domElement.toDataURL('image/png')
    }, { job, v }).catch((e) => (console.log(job.car, String(e).slice(0, 400)), null))
    if (data) (await import('node:fs')).writeFileSync(v.out, Buffer.from(data.split(',')[1], 'base64'))
  }
  const bad = problems.filter((p) => !p.includes('PCFSoft'))
  if (!dressed || bad.length) console.log(job.car, 'dressed', dressed, bad)
  await browser.close()
}))
