import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Governor, guessTier, TIERS, type Tier } from '../src/render/governor.ts'

/** A made-up machine: the time a frame takes, shown at the next refresh. */
function drive(g: Governor, seconds: number, cost: (tier: Tier, scale: number) => number, refresh = 1000 / 60) {
  let ms = 0
  let settled = 0
  while (ms < seconds * 1000) {
    const frame = Math.max(1, Math.ceil(cost(g.tier, g.scale) / refresh)) * refresh
    if (g.frame(frame)) settled = ms
    ms += frame
  }
  return settled / 1000
}
const work = { minimal: 0.45, low: 0.6, medium: 0.85, high: 1 }
const gpu = (full: number) => (tier: Tier, scale: number) => full * work[tier] * (0.15 + 0.85 * scale * scale)

test('a fast machine keeps everything, hiccups and other tabs included', () => {
  const g = new Governor('high', true)
  drive(g, 5, gpu(8))
  for (let i = 0; i < 600; i++) assert.equal(g.frame(i % 40 === 0 ? 55 : i % 200 === 7 ? 900 : 16.7), false)
  assert.deepEqual([g.tier, g.scale], ['high', 1])
})

test('slow machines reach 60 within seconds, even below 8 frames a second', () => {
  for (const full of [25, 45, 70, 95]) {
    const g = new Governor('high', true)
    drive(g, 6, gpu(full))
    assert.ok(gpu(full)(g.tier, g.scale) < 1000 / 60, `${full} ms: ${g.tier} ${g.scale}`)
  }
  // Hopeless, but it must still do all it can.
  for (const full of [130, 400]) {
    const g = new Governor('high', true)
    drive(g, 6, gpu(full))
    assert.deepEqual([g.tier, g.scale], ['minimal', 0.5])
  }
})

test('a screen that only does 30 or 50 gets its pixels back', () => {
  for (const hz of [30, 50]) {
    const g = new Governor('high', true)
    drive(g, 30, gpu(8), 1000 / hz)
    assert.deepEqual([g.tier, g.scale], ['high', 1], `${hz} Hz`)
  }
})

test('giving the pixels back is tried once, not over and over', () => {
  // Hardly any faster with fewer pixels, much slower with all of them back.
  const g = new Governor('high', true)
  let changes = 0
  for (let ms = 0; ms < 60_000;) {
    const frame = g.scale === 1 && ms > 4000 ? 90 : g.scale === 1 ? 52 : 50
    if (g.frame(frame)) changes++
    ms += frame
  }
  assert.ok(changes < 9, `${changes} changes`)
  assert.equal(g.scale, 0.5)
})

test('a tier the player chose stays', () => {
  const g = new Governor('high', false)
  drive(g, 10, gpu(60))
  assert.equal(g.tier, 'high')
  assert.equal(g.scale, 0.5)
})

test('graphics chips by name', () => {
  const names: [string, Tier][] = [
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'minimal'],
    ['ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)', 'minimal'],
    ['ANGLE (Intel, Intel(R) UHD Graphics 600 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'low'],
    ['ANGLE (Intel, Intel(R) HD Graphics 500 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'low'],
    ['ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'low'],
    ['ANGLE (Intel, Intel(R) HD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'low'],
    ['ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'medium'],
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'medium'],
    ['ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'high'],
    ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'high'],
    ['ANGLE (AMD, AMD Radeon Graphics (radeonsi, renoir), OpenGL 4.6)', 'high'],
  ]
  for (const [name, tier] of names) assert.equal(guessTier(name, false, 8), tier, name)
  assert.equal(guessTier('Apple GPU', true, 6), 'medium')
  assert.ok(TIERS.indexOf(guessTier('anything', false, 2)) <= 1)
})
