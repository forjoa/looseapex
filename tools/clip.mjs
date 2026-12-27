// Exports clips in a real browser and takes them apart: size, rate, every picture, sound, and
// whether the run in them is the run that was driven. Needs ffprobe.
// Usage: node tools/clip.mjs [url] [outDir] [cases, comma separated]
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { build } from 'vite'
import { firefox } from 'playwright'
import { launch } from './browser.mjs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? 'tools/out/clip'
mkdirSync(out, { recursive: true })
let failed = false
const check = (name, ok, detail = '') => {
  if (!ok) failed = true
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`)
}
const bot = (await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/bot.ts', formats: ['iife'], name: 'Bot' } } }))[0].output[0].code
const all = ['trackside', 'low', 'drone', 'auto', 'slow']
/** seconds: how long to drive, or the whole way. pause: export from the settings, mid run. cameras: again with each of these. */
const cases = {
  stage: { q: '?stage=pass&car=crossover' },
  highway: { q: '?stage=highway&car=coupe', seconds: 45, both: true },
  bike: { q: '?stage=highway&car=bike', seconds: 12 },
  bowl: { q: '?stage=bowl&car=coupe', donuts: true },
  seat: { q: '?stage=coast&car=bike', seconds: 10, pause: true, inside: true },
  // No graphics card at all: slower, and not one picture less.
  weak: { q: '?stage=pass&car=crossover', seconds: 3, pause: true, software: true },
  lying: { q: '?stage=pass&car=coupe', seconds: 4, pause: true, phone: true, width: 740, height: 360 },
  paused: { q: '?stage=forest&car=hatch', seconds: 14, pause: true },
  circuit: { q: '?stage=wood&car=boxer', seconds: 25, pause: true },
  cruise: { q: '?stage=cruise-coast&car=truck', seconds: 45, pause: true },
  daily: { q: '?day=today&car=crossover', seconds: 12, pause: true },
  rush: { q: '?rush=today&car=boxer', seconds: 12, pause: true },
  phone: { q: '?stage=hills&car=hatch', seconds: 8, pause: true, phone: true },
  // The same fifteen seconds with every camera.
  cameras: { q: '?stage=pass&car=crossover', seconds: 15, pause: true, cameras: all },
  woods: { q: '?stage=forest&car=boxer', seconds: 15, pause: true, cameras: all },
  coast: { q: '?stage=cruise-coast&car=truck', seconds: 15, pause: true, cameras: all },
  traffic: { q: '?stage=highway&car=coupe', seconds: 20, cameras: all.filter((c) => c !== 'drone') },
  jumps: { q: '?stage=mesa&car=bike', seconds: 15, pause: true, cameras: all },
  drift: { q: '?stage=bowl&car=coupe', seconds: 15, pause: true, donuts: true, cameras: all },
  firefox: { q: '?stage=pass&car=coupe', seconds: 8, pause: true, firefox: true },
}
const asked = process.argv[4]?.split(',') ?? Object.keys(cases)

for (const name of asked) {
  const c = cases[name]
  let page, browser, problems
  if (c.firefox) {
    browser = await firefox.launch()
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    problems = []
    page.on('pageerror', (e) => problems.push(e.message))
    await page.goto(url + c.q)
  } else ({ page, browser, problems } = await launch({ url: url + c.q, software: !!c.software, ...(c.phone && { width: c.width ?? 390, height: c.height ?? 844, hasTouch: true, isMobile: true }) }))
  await page.waitForFunction(() => window.looseapex, null, { timeout: 30000 })
  if (c.phone) await page.evaluate(() => (navigator.canShare = () => true))
  const early = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /panel|aac/.test(r.name)).length)
  await page.addScriptTag({ content: bot })
  if (c.q.includes('cruise')) await page.click('.tape .main')
  else await page.mouse.click(5, 300)
  // The page keeps its own clock out of it: the bot drives every tick, so that the run is all its own.
  const drove = await page.evaluate(({ seconds, pause, donuts }) => {
    const { race, view } = looseapex
    view.renderer.setAnimationLoop(null)
    race.restart(77)
    const around = () => ({ steer: 1, throttle: 1, brake: 0, handbrake: race.clock % 90 < 12, digital: false })
    const drive = donuts ? around : race.terrain ? Bot.keyboardBot(race, Bot.skills.average, 3) : Bot.highwayBot(race, 0.55, 4, 3)
    const heard = race.onEvent
    let missed = false
    race.onEvent = (e) => { missed ||= e.type === 'missed'; heard(e) }
    const most = seconds ? seconds * 60 : 60 * 200
    let n = 0
    for (; n < most && race.phase !== 'finished'; n++) {
      race.step(drive())
      if (missed) race.respawn()
      missed = false
    }
    // Into the barrier, to have an ending.
    if (!race.terrain && !pause) for (; n < most + 1200 && race.phase !== 'finished'; n++) race.step({ steer: 1, throttle: 1, brake: 0, handbrake: false, digital: false })
    race.onEvent = heard
    const p = race.vehicle.body.translation()
    return { phase: race.phase, clock: race.clock, points: race.points ?? race.drift?.points ?? null, at: [p.x, p.y, p.z] }
  }, c)
  const clip = async (tag) => {
    const from = Date.now()
    await page.waitForFunction(() => ['done', 'failed'].includes(document.querySelector('.clip')?.dataset.state), null, { timeout: 400_000 })
    const seen = await page.evaluate(() => ({ state: document.querySelector('.clip').dataset.state, note: document.querySelector('.clip .note').textContent, ...JSON.parse(document.querySelector('.clip').dataset.clip ?? '{}') }))
    if (seen.state !== 'done') return check(`${name}${tag}: a clip`, false, `${seen.note} ${problems.join(' | ')}`)
    if (c.phone) {
      // Stands in for the sheet of a real phone, and keeps what it was handed.
      const handed = await page.evaluate(async () => {
        const got = []
        navigator.share = async (d) => { got.push(...d.files.map((f) => `${f.name} ${f.type} ${f.size}`)) }
        document.querySelector('.clip [data-do=share]').click()
        await new Promise((r) => setTimeout(r, 100))
        return { got, shown: !document.querySelector('.clip [data-do=share]').hidden }
      })
      check(`${name}${tag}: the share sheet gets the file`, handed.shown && handed.got.length === 1 && handed.got[0].includes('video/mp4'), handed.got.join())
    }
    const wait = page.waitForEvent('download')
    await page.click('.clip [data-do=save]')
    const file = await wait
    const path = `${out}/${name}${tag}.${seen.type}`
    await file.saveAs(path)
    const { streams, format } = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-count_packets', '-of', 'json', path]))
    const v = streams.find((s) => s.codec_type === 'video')
    const a = streams.find((s) => s.codec_type === 'audio')
    const times = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', path]).toString().trim().split('\n').map(parseFloat).sort((x, y) => x - y)
    const gap = Math.max(...times.slice(1).map((t, i) => t - times[i]))
    const loud = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "$1" -af volumedetect -vn -f null - 2>&1 | grep -oE "(mean|max)_volume: [-0-9.]+" | tr "\\n" " "`, 'sh', path]).toString()
    const want = Math.round(seen.seconds * seen.fps)
    check(`${name}${tag}: ${file.suggestedFilename()}`, v.width === 1080 && v.height === 1920 && Number(v.nb_read_packets) === want && gap < 1.1 / seen.fps && +format.duration <= 60.5 && a && Math.abs(a.duration - v.duration || 0) < 0.15 && !/max_volume: -[3-9]\d/.test(loud),
      `${v.codec_name}+${a?.codec_name} ${v.width}x${v.height} ${seen.fps} fps, ${v.nb_read_packets}/${want} pictures, widest gap ${(gap * 1000).toFixed(1)} ms, ${(+format.duration).toFixed(1)} s, ${(seen.size / 1e6).toFixed(0)} MB, ${loud}, in ${((Date.now() - from) / 1000).toFixed(0)} s. ${seen.note.split(':')[0]}`)
  }
  await page.waitForTimeout(200)
  // The phase as the page would show it, had its own loop been running.
  await page.evaluate((pause) => { document.querySelector(pause ? '[data-act=settings]' : '[data-el=result] [data-act=clip]').click() }, !!c.pause)
  if (c.pause) await page.evaluate(() => document.querySelector('[data-el=clip]').click())
  await page.waitForSelector('.clip')
  if (c.inside) await page.click('.clip [data-camera=inside]')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}/${name}-busy.png` })
  await clip('')
  await page.screenshot({ path: `${out}/${name}-panel.png` })
  if (c.both && (await page.locator('.clip [data-pick=last]').isVisible())) {
    await page.click('.clip [data-pick=last]')
    await clip('-end')
  }
  let first
  for (const camera of c.cameras ?? []) {
    first ??= await page.evaluate(() => JSON.parse(document.querySelector('.clip').dataset.clip))
    if (camera === 'slow') {
      if (!first.moment) { console.log(`     ${name}: no moment to slow down for`); continue }
      await page.click('.clip [data-camera=auto]')
      await page.click('.clip [data-do=slow]')
    } else await page.click(`.clip [data-camera=${camera}]`)
    await clip(`-${camera}`)
    const now = await page.evaluate(() => JSON.parse(document.querySelector('.clip').dataset.clip))
    console.log(`     ${camera}: ${now.shots.map((s) => `${s.kind} ${((s.to - s.from) / 60).toFixed(1)}`).join(', ')}`)
    if (camera === 'slow') check(`${name}: the best moment takes twice as long`, now.seconds > first.seconds + 1.4 && now.seconds < first.seconds + 1.9, `${first.seconds.toFixed(1)} s, ${now.seconds.toFixed(1)} s`)
    check(`${name}-${camera}: the same run, tick for tick, and only the camera differs`, now.path === first.path && String(now.part) === String(first.part) && now.shots.every((s, i) => camera !== 'auto' || !i || s.kind !== now.shots[i - 1].kind), now.path)
  }
  const after = await page.evaluate(() => {
    document.querySelector('.clip [data-do=close]').click()
    const { race } = looseapex
    const p = race.vehicle.body.translation()
    return { phase: race.phase, clock: race.clock, points: race.points ?? race.drift?.points ?? null, at: [p.x, p.y, p.z], open: !!document.querySelector('.clip') }
  })
  check(`${name}: nothing of it is loaded before it is asked for, and the run on screen is as it was`, early === 0 && !after.open && JSON.stringify({ ...after, open: undefined }) === JSON.stringify(drove) && !problems.length, problems.join(' | '))
  await browser.close()
}
process.exit(failed ? 1 : 0)
