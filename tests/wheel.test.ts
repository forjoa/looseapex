import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Calibration, looksLikeWheel, nameOf, Wheel, type Device, type WheelMap } from '../src/input/wheel.ts'

/** A wheel to push around: axes and which buttons are down. */
class Fake {
  id = 'Turbo Cup'
  mapping = ''
  axes: number[]
  buttons = Array.from({ length: 14 }, () => ({ pressed: false, value: 0 }))
  constructor(...axes: number[]) {
    this.axes = axes
  }
  hold(i: number, on: boolean) {
    this.buttons[i] = { pressed: on, value: Number(on) }
  }
}
type Move = (d: Fake) => void
/** Each move, then half a second or so for the calibration to see it. */
const act = (c: Calibration, d: Fake, moves: Move[], seconds = 0.1) => {
  for (const m of moves) {
    m(d)
    for (let t = 0; t < seconds; t += 1 / 60) c.feed(d as Device, 1 / 60)
  }
}
const wait: Move = () => {}
const axis = (i: number, ...values: number[]): Move[] => [...values.map((v) => (d: Fake) => void (d.axes[i] = v)), wait, wait, wait, wait]
const hold = (i: number, ...values: number[]): Move[] => [...axis(i, ...values), wait, wait, wait, wait]
const button = (i: number): Move[] => [(d) => d.hold(i, true), (d) => d.hold(i, false), wait, wait, wait, wait]
const turns = (axisAt = 0, to = 1) => [...hold(axisAt, -to / 2, -to), ...hold(axisAt, 0, to), ...axis(axisAt, 0)]
const buttons = [...button(2), ...button(3), ...button(4), ...button(5)]

const setUp = (d: Fake, moves: Move[]): WheelMap => {
  const c = new Calibration()
  act(c, d, [wait, ...moves])
  assert.ok(c.map, `stuck at ${c.step}`)
  return { ...c.map, dead: 0, curve: 1 }
}
const read = (w: Wheel, d: Fake, m: WheelMap) => w.read(d as Device, m)
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.06, `${a} is not ${b}`)

test('pedals of their own, that say 0 until they are touched', () => {
  const d = new Fake(0, 0, 0, 0)
  const m = setUp(d, [...axis(2, 0.95, 0, -1, 0, 1), ...axis(3, 0.9, -1, 0.3, 1), ...turns(), ...buttons])
  assert.deepEqual([m.gas, m.brake], [{ axis: 2, from: 1, to: -1 }, { axis: 3, from: 1, to: -1 }])
  // Plugged in again: silence is not half gas.
  const w = new Wheel()
  const again = new Fake(0, 0, 0, 0)
  assert.equal(read(w, again, m).throttle, 0)
  again.axes[2] = 0.5
  near(read(w, again, m).throttle, 0.23)
  again.axes[2] = -1
  const c = read(w, again, m)
  assert.deepEqual([c.throttle, c.brake, c.steer + 0, c.digital], [1, 0, 0, false])
})

test('both pedals on one axis are told apart', () => {
  for (const way of [1, -1]) {
    const d = new Fake(0, 0)
    const m = setUp(d, [...axis(1, 0.6 * way, way, 0.4 * way, 0), ...axis(1, -0.7 * way, -way, 0), ...turns(), ...buttons])
    const w = new Wheel()
    d.axes[1] = 0.5 * way
    near(read(w, d, m).throttle, 0.5)
    assert.equal(read(w, d, m).brake, 0)
    d.axes[1] = -way
    assert.equal(read(w, d, m).brake, 1)
    assert.equal(read(w, d, m).throttle, 0)
  }
})

test('a pedal held down is not taken for one at rest, and the gas is not taken for the brake', () => {
  const d = new Fake(0, 1, 1)
  const c = new Calibration()
  act(c, d, [wait, ...axis(1, 0, -1), wait, wait, wait, wait, wait, wait])
  assert.equal(c.step, 'gas')
  act(c, d, axis(1, 0, 1))
  assert.equal(c.step, 'brake')
  act(c, d, axis(1, 0, -1, 0, 1))
  assert.equal(c.step, 'brake')
  act(c, d, axis(2, 0, -1, 0, 1))
  assert.equal(c.step, 'left')
})

test('pedals that are buttons, with or without a value, and one that is an axis and a button', () => {
  const d = new Fake(0)
  const m = setUp(d, [...button(7), ...button(6), ...turns(), ...buttons])
  d.buttons[7] = { pressed: true, value: 0.5 }
  near(read(new Wheel(), d, m).throttle, 0.5)
  d.buttons[7] = { pressed: true, value: 0 }
  assert.equal(read(new Wheel(), d, m).throttle, 1)
  d.buttons[7] = { pressed: false, value: 0.5 }
  near(read(new Wheel(), d, m).throttle, 0.5)

  const both = new Fake(0, 1, 1)
  const push = (a: number, b: number): Move[] => [
    (x) => ((x.axes[a] = 0), x.hold(b, true)), (x) => void (x.axes[a] = -1), (x) => ((x.axes[a] = 0), x.hold(b, false)), ...axis(a, 1),
  ]
  const n = setUp(both, [...push(1, 7), ...push(2, 6), ...turns(), ...buttons])
  assert.ok('axis' in n.gas && 'axis' in n.brake)
})

test('the turn shown is full lock, either way round, and the sliders shape it', () => {
  for (const to of [1, 0.3, -0.8]) {
    const d = new Fake(0, 1, 1)
    const m = setUp(d, [...axis(1, 0, -1, 1), ...axis(2, 0, -1, 1), ...turns(0, to), ...buttons])
    const w = new Wheel()
    const at = (k: number, map = m) => ((d.axes[0] = -to * k), read(w, d, map).steer)
    near(at(1), 1)
    near(at(0.5), 0.5)
    near(at(-1), -1)
    near(at(0), 0)
    near(at(0.5, { ...m, lock: 0.5 }), 1)
    assert.equal(at(0.05, { ...m, dead: 0.1 }) + 0, 0)
    assert.ok(at(0.5, { ...m, curve: 2 }) < 0.3 && at(1, { ...m, curve: 2 }) === 1)
  }
})

test('a wheel thrown over in one go is still a turn', () => {
  const d = new Fake(0, 1, 1)
  const m = setUp(d, [...axis(1, 0, -1, 1), ...axis(2, 0, -1, 1), ...hold(0, -1), ...hold(0, 1), ...axis(0, 0), ...buttons])
  assert.deepEqual(m.steer, { axis: 0, left: -1, right: 1 })
})

test('buttons act once per press; what a wheel does not have can be skipped, pedals cannot', () => {
  const d = new Fake(0, 1, 1)
  const c = new Calibration()
  c.skip()
  assert.equal(c.step, 'gas')
  act(c, d, [wait, ...axis(1, 0, -1, 1), ...axis(2, 0, -1, 1), ...turns(), ...button(0)])
  for (let i = 0; i < 2; i++) c.skip()
  act(c, d, button(5))
  assert.ok(c.map)
  const seen: string[] = []
  const w = new Wheel()
  for (const on of [true, true, false, true]) (d.hold(5, on), w.read(d as Device, c.map!, (a) => seen.push(a)))
  d.hold(0, true)
  assert.equal(w.read(d as Device, c.map!, (a) => seen.push(a)).handbrake, true)
  assert.deepEqual(seen, ['car', 'car', 'any'])
})

test('wheels are recognised, ordinary gamepads are not', () => {
  const is = (id: string, mapping: string, axes: number) => looksLikeWheel({ id, mapping, axes: Array(axes).fill(0), buttons: [] })
  assert.ok(is('FR-TEC Turbo Cup (Vendor: 0079 Product: 189c)', '', 4) && is('Logitech G29 Driving Force Racing Wheel', '', 6) && is('Generic USB Joystick', '', 4))
  assert.ok(!is('Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'standard', 4) && !is('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'standard', 4))
  assert.equal(nameOf('FR-TEC Turbo Cup (Vendor: 0079 Product: 189c)'), 'FR-TEC Turbo Cup')
  assert.equal(nameOf('0079-189c-Turbo Cup'), 'Turbo Cup')
  assert.equal(nameOf('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'Xbox 360 Controller')
})

test('sensitivity lightens a heavy wheel, pedals and invert map too, defaults unchanged', () => {
  const d = new Fake(0.4, 1, 1)
  const base = { steer: { axis: 0, left: -1, right: 1 }, gas: { axis: 1, from: 1, to: -1 }, brake: { axis: 2, from: 1, to: -1 }, lock: 1, dead: 0, curve: 1, rumble: true } as const
  const w = new Wheel()
  const plain = w.read(d as Device, { ...base })
  assert.ok(Math.abs(plain.steer) > 0.3 && Math.abs(w.raw) > 0.3)
  const light = w.read(d as Device, { ...base, sens: 2 })
  assert.ok(Math.abs(light.steer) > Math.abs(plain.steer))
  const calm = w.read(d as Device, { ...base, sens: 0.5 })
  assert.ok(Math.abs(calm.steer) < Math.abs(plain.steer))
  assert.ok(w.read(d as Device, { ...base, invert: true }).steer * plain.steer < 0)
})
