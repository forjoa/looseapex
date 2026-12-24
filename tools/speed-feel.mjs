// How much does the picture move? Rolls the car down each surface at fixed speeds and prints the
// mean change per pixel between frames, for the lower half (road) and the edges. If 100 km/h
// scores close to 20 km/h, it feels like 20 km/h. Usage: node tools/speed-feel.mjs [url] [outDir]
import { mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'
const out = process.argv[3] ?? 'tools/out/speed'
mkdirSync(out, { recursive: true })
const { browser, page, problems } = await launch({ url: process.argv[2] ?? 'http://localhost:4173/?stage=pass' })
await page.waitForFunction(() => window.looseapex)
for (const [name, index] of [['asphalt', 25], ['dirt', 385], ['snow', 880]]) {
  const row = {}
  for (const kmh of [20, 60, 100, 140]) {
    row[kmh] = await page.evaluate(async ({ index, kmh }) => {
      const { race, view } = looseapex
      view.renderer.setAnimationLoop(null)
      const { terrain } = race
      race.phase = 'racing'
      race.sim.place(terrain.poseAt(index))
      const v = race.vehicle
      const yaw = terrain.road.yaw[index]
      const push = () => { const l = v.body.linvel(); v.body.setLinvel({ x: Math.sin(yaw) * kmh / 3.6, y: l.y, z: Math.cos(yaw) * kmh / 3.6 }, true) }
      view.snap()
      const c = document.createElement('canvas')
      c.width = 320; c.height = 180
      const g = c.getContext('2d', { willReadFrequently: true })
      let last = null
      let [road, edge, n] = [0, 0, 0]
      const metres = Math.min(56, 70)
      const frames = Math.min(150, Math.round((metres / (kmh / 3.6)) * 60))
      // Let the camera settle on the spot, then measure over the same stretch of road.
      for (let i = 0; i < 90; i++) view.chase.update(1 / 60, view.car.model.root.position, view.car.model.root.quaternion, { ...v, forwardSpeed: kmh / 3.6, sideSpeed: 0, velocity: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, arcade: { slip: 0 }, grounded: 4 }, 0)
      for (let i = 0; i < frames; i++) {
        push()
        race.sim.step({ steer: 0, throttle: 0.3, brake: 0, handbrake: false, digital: true })
        view.car.capture(v)
        view.render(1 / 60, 1, 0)
        g.drawImage(view.renderer.domElement, 0, 0, 320, 180)
        const d = g.getImageData(0, 0, 320, 180).data
        if (last && i > 4) {
          for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) {
            const k = (y * 320 + x) * 4
            const e = Math.abs(d[k] - last[k]) + Math.abs(d[k + 1] - last[k + 1]) + Math.abs(d[k + 2] - last[k + 2])
            if (y > 100 && (x < 110 || x > 210)) road += e
            if (x < 60 || x > 260) edge += e
          }
          n++
        }
        last = d
      }
      return { road: +(road / n / (79 * 219 * 3)).toFixed(2), edge: +(edge / n / (180 * 119 * 3)).toFixed(2), fov: Math.round(view.chase.camera.fov) }
    }, { index, kmh })
    await page.screenshot({ path: `${out}/${name}-${kmh}.png` })
  }
  console.log(name, JSON.stringify(row))
}
console.log(problems)
await browser.close()
