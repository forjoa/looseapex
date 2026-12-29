import RAPIER from '@dimforge/rapier3d-compat'
import { Audio } from '../src/audio/audio.ts'
import { carById } from '../src/config/cars.ts'
import { neutral } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'

/** Ten seconds of a car: idle, three gears flat out, off the gas, down two, off again. */
export async function listen(id: string, steady = 0, voice: string | null = null): Promise<{ sound: string; rate: number }> {
  await RAPIER.init()
  const car = carById(id)!
  const s = new Simulation(RAPIER, flatGround, car)
  s.place(flatGround.start)
  for (let i = 0; i < 40; i++) s.step(neutral())
  const v = s.vehicle
  v.byHands()
  const rate = 48000
  const seconds = steady ? 5 : 11
  const ctx = new OfflineAudioContext(1, rate * seconds, rate)
  const audio = new Audio(id, voice)
  audio.setVolume(1)
  // Setup waits for the decoder, and only then does the clock start.
  audio.unlock(ctx)
  await audio.ready
  const { gears, maxRpm } = car.drivetrain
  let step = 0
  const tick = () => {
    const t = step++ / 60
    if (steady) audio.update({ ...v, rpm: steady, load: 0.25, limited: false, shifts: 0, cfg: v.cfg, wheels: [], forwardSpeed: 0, sideSpeed: 0 } as never, true)
    else {
      const pull = t > 1.3 && t < 7.2
      const down = t > 8 && t < 8.4
      if (pull && v.gear < 4 && v.rpm > maxRpm * 0.965 && v.forwardSpeed > gears[v.gear - 1] * 0.9) v.shift(1)
      if (step === Math.round(8.0 * 60) || step === Math.round(8.7 * 60)) v.shift(-1)
      s.step({ ...neutral(), throttle: pull ? 1 : 0, brake: t > 7.9 && !down ? 0.45 : 0 })
      audio.update(v, true)
    }
  }
  tick()
  for (let f = 1; f < seconds * 60; f++) void ctx.suspend(f / 60).then(() => { tick(); void ctx.resume() })
  const d = (await ctx.startRendering()).getChannelData(0)
  const bytes = new Uint8Array(Int16Array.from(d, (x) => Math.max(-1, Math.min(1, x)) * 32767).buffer)
  let sound = ''
  for (let i = 0; i < bytes.length; i += 32768) sound += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return { sound: btoa(sound), rate }
}
