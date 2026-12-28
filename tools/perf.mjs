// What a frame costs, instead of whether it fits in this machine's 16 ms.
// GPU time comes from timer queries, CPU time from the clock around view.render and race.step.
// VIEW=inside measures from the driver's seat, CAR=bike with another car.
// Usage: node tools/perf.mjs [url] [WIDTHxHEIGHT] [stages] [tiers] [parts|all] [software]
// With 'software' there is no GPU: the figure is the whole frame, drawn by the CPU.
import { build } from 'vite'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const [width, height] = (process.argv[3] ?? '1366x768').split('x').map(Number)
const stages = (process.argv[4] ?? 'pass,coast,forest,mesa,bowl').split(',')
const tiers = (process.argv[5] ?? 'low,medium,high').split(',')
const parts = process.argv[6] === 'parts'
const software = process.argv[7] === 'software'
const bot = (await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } }))[0].output[0].code
const inside = process.env.VIEW === 'inside'
for (const stage of stages) {
  const { browser, page } = await launch({ url: `${url}?stage=${stage}&car=${process.env.CAR ?? 'crossover'}`, width, height, software })
  await page.waitForFunction(() => window.looseapex)
  await page.addScriptTag({ content: bot })
  const rows = await page.evaluate(async ({ tiers, parts, software, inside }) => {
    const { view, race, quality } = looseapex
    // A car that is fetched is on before anything is measured.
    await view.car.model.ready
    const r = view.renderer
    view.inside = inside
    r.setAnimationLoop(null)
    const gl = r.getContext()
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const many = software ? 4 : 10
    // The highway is wherever a bot has got to: dusk, city, tunnel, night, woods.
    const drive = race.terrain ? null : (seconds) => {
      race.restart(11)
      const bot = Bot.highwayBot(race, 0.7, 3, 2)
      while (race.clock < seconds * 60 && race.phase !== 'finished') race.step(bot())
    }
    const n = race.terrain?.road.count
    const poses = drive ? Array.from({ length: many }, (_, k) => 6 + (k * 110) / many) : Array.from({ length: software ? 4 : 10 }, (_, k, c = software ? 4 : 10) => race.terrain.poseAt(race.drift ? 20 : 25 + (k * (n - 60)) / c))
    const median = (a) => a.sort((x, y) => x - y)[a.length >> 1]
    const wait = () => new Promise((f) => setTimeout(f, 1))
    const measure = async () => {
      const [gpu, cpu, calls, tris] = [[], [], [], []]
      for (const p of poses) {
        if (drive) drive(p)
        else race.sim.place(p)
        view.snap()
        for (let i = 0; i < 3; i++) view.render(0.016, 1)
        const local = []
        for (let i = 0; software && i < 3; i++) {
          const t = performance.now()
          view.render(0.016, 1)
          cpu.push(performance.now() - t)
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
          local.push(performance.now() - t)
        }
        for (let i = 0; !software && i < 4; i++) {
          const q = gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
          const t = performance.now()
          // Many in a row: a GPU with little to do slows its clock down, and then everything costs the same.
          for (let k = 0; k < 20; k++) view.render(0.016, 1)
          cpu.push((performance.now() - t) / 20)
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          gl.flush()
          while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await wait()
          local.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 2e7)
        }
        gpu.push(median(local))
        calls.push(r.info.render.calls)
        tris.push(r.info.render.triangles)
      }
      return { gpu: +median([...gpu]).toFixed(2), gpuMax: +Math.max(...gpu).toFixed(2), cpu: +median(cpu).toFixed(2), calls: Math.max(...calls), ktris: Math.round(Math.max(...tris) / 1000) }
    }
    if (!ext && !software) return ['no timer queries here']
    const out = []
    for (const tier of tiers) {
      quality.set(tier)
      quality.frame = () => {}
      const all = await measure()
      out.push([tier, all])
      if (!parts) continue
      const without = async (name, off, on) => {
        off()
        const m = await measure()
        on()
        out.push([`  ${name}`, { gpu: +(all.gpu - m.gpu).toFixed(2), cpu: +(all.cpu - m.cpu).toFixed(2), calls: all.calls - m.calls, ktris: all.ktris - m.ktris }])
      }
      const hide = (o) => [() => { o.visible = false; o.removed = o.parent; o.parent.remove(o) }, () => { o.visible = true; o.removed.add(o) }]
      for (const [name, o] of Object.entries(view.country ? { terrain: view.country.terrain.group, props: view.country.props.group, roadside: view.country.roadside.group, sky: view.country.sky, car: view.car.model.root, sea: view.country.sea?.group } : { land: view.highway.land.group, traffic: view.highway.traffic.group, sky: view.highway.sky.dome, car: view.car.model.root })) if (o) await without(name, ...hide(o))
      if (r.shadowMap.enabled) await without('shadows', () => { r.shadowMap.autoUpdate = false }, () => { r.shadowMap.autoUpdate = true })
    }
    const c = { steer: 0, throttle: 1, brake: 0, handbrake: false, digital: true }
    race.restart()
    while (race.phase === 'countdown') race.step(c)
    const t = performance.now()
    for (let i = 0; i < 600; i++) race.step(c)
    out.push(['physics step', { cpu: +((performance.now() - t) / 600).toFixed(3) }])
    return out
  }, { tiers, parts, software, inside })
  console.log(`== ${stage} ${width}x${height}`)
  for (const row of rows) console.log(...[row].flat().map((x) => (typeof x === 'string' ? x.padEnd(14) : JSON.stringify(x).replace(/["{}]/g, '').replace(/,/g, '  '))))
  await browser.close()
}
