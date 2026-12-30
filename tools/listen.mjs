// Records what a car sounds like in the game, without a picture: the blind test.
// Usage: node tools/listen.mjs [outDir] [car,car/voice] [rpm]   (with rpm: five steady seconds)
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { build } from 'vite'

const [out = 'tools/out/sound', only, rpm = '0'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const made = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, assetsInlineLimit: 1e7, lib: { entry: 'tools/listen-page.ts', formats: ['iife'], name: 'Listen' } } })
const code = made[0].output[0].code
const cars = only ? only.split(',') : ['crossover', 'boxer', 'coupe', 'hatch', 'truck', 'bike', 'six', 'rotary', 'fastback', 'tourer', 'saloon', 'pocket', 'sedan', 'hyper']
const browser = await chromium.launch({ channel: 'chromium' })
await Promise.all(cars.map(async (car) => {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.log(car, e.message))
  await page.addScriptTag({ content: code })
  const { sound, rate } = await page.evaluate(([c, r]) => Listen.listen(...c.split('/').slice(0, 1), Number(r), c.split('/')[1]), [car, rpm])
  const pcm = Buffer.from(sound, 'base64')
  const head = Buffer.alloc(44)
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34)
  head.write('data', 36); head.writeUInt32LE(pcm.length, 40)
  writeFileSync(`${out}/${car.replace('/', '-')}.wav`, Buffer.concat([head, pcm]))
}))
await browser.close()
