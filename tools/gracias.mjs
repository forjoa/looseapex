// The thank-you picture: a word, or the number itself, written with the names of the week's pilots. 1080x1920, for a reel.
// The names are the ones on the public boards: save "Names of the week" from the numbers page.
// Usage: node tools/gracias.mjs names.txt [word] [out.png]   A number has to be true: 500 needs 500 names.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const [file, word = 'gracias', out = 'tools/out/gracias.png'] = process.argv.slice(2)
const names = [...new Set(readFileSync(file, 'utf8').split('\n').map((n) => n.trim()).filter(Boolean))]
const claimed = Number(word.replace(/[.,\s]/g, ''))
if (!names.length || claimed > names.length) {
  console.error(`There are ${names.length} names. That is what there is to say thank you for.`)
  process.exit(1)
}
const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
const left = await page.evaluate(([names, word]) => {
  const [W, H] = [1080, 1920]
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  // The word stands on its side when it is long, so that the letters are tall enough to hold names.
  const mask = canvas(W, H)
  const m = mask.getContext('2d', { willReadFrequently: true })
  m.translate(W / 2, H / 2)
  const side = word.length > 4
  if (side) m.rotate(-Math.PI / 2)
  m.font = '900 1000px system-ui, sans-serif'
  const fit = Math.min(((side ? H : W) - 110) / m.measureText(word).width, 1.05)
  m.scale(fit, fit * (side ? Math.min(1.5, 0.92 / fit) : 1.3))
  m.textAlign = 'center'
  m.textBaseline = 'middle'
  m.fillText(word, 0, 0)
  const ink = m.getImageData(0, 0, W, H).data
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ink[(Math.round(y) * W + Math.round(x)) * 4 + 3] > 128

  const c = canvas(W, H)
  c.style.cssText = 'position:fixed;inset:0'
  document.body.append(c)
  const g = c.getContext('2d')
  const sky = g.createLinearGradient(0, 0, 0, H)
  for (const [at, k] of [[0, '#2a2350'], [0.6, '#8a4a78'], [1, '#f0935f']]) sky.addColorStop(at, k)
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  g.textBaseline = 'middle'
  // Every pilot once before anyone twice. Lines get smaller until all of them are in.
  for (let size = 40; size >= 7; size--) {
    const put = []
    let n = 0
    g.font = `800 ${size}px system-ui, sans-serif`
    const wide = names.map((name) => g.measureText(name).width)
    for (let y = size; y < H; y += size * 1.12)
      for (let x = 0; x < W; ) {
        const w = wide[n % names.length]
        let ok = true
        for (let k = 0; ok && k <= w; k += size / 3) ok = inside(x + k, y - size * 0.3) && inside(x + k, y + size * 0.3)
        if (!ok) { x += 4; continue }
        put.push([names[n % names.length], x, y, n])
        n++
        x += w + size * 0.4
      }
    if (n < names.length && size > 7) continue
    for (const [name, x, y, i] of put) {
      g.fillStyle = ['#fff6e6', '#ffd9a0', '#ffc23d', '#ffb49a'][i % 4]
      g.fillText(name, x, y)
    }
    return Math.max(0, names.length - n)
  }
}, [names, word])
await page.screenshot({ path: out })
await browser.close()
console.log(`${out}: ${names.length} pilots${left ? `, ${left} did not fit: use a shorter word` : ', everyone is in it'}`)
