// Laps of a circuit by a bot, per car: time, top speed, gates, what went wrong. Usage: node tools/lap.ts hills [car or all] [skill]
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { stages } from '../src/config/stages.ts'
import { Race } from '../src/sim/race.ts'
import { keyboardBot, skills } from './bot.ts'
await RAPIER.init()
const [name, only, skill = 'expert'] = process.argv.slice(2)
const stage = (stages as any)[name]
for (const cfg of Object.values(cars)) {
  if (only && only !== 'all' && cfg.id !== only) continue
  const t0 = performance.now(); const race = new Race(RAPIER, stage, cfg as any); const load = performance.now() - t0
  const ev: string[] = []; race.onEvent = (e: any) => { if (!['beat','go','reset'].includes(e.type)) ev.push(e.type === 'gate' ? `${e.index}` : `${e.type}@${Math.round((race.roadIndex - race.gates[0]) * 2)}`) }
  race.restart(); const bot = keyboardBot(race, skills[skill], 2); let air = 0, top = 0
  for (let i = 0; i < 60 * 260 && race.phase !== 'finished'; i++) { race.step(bot()); if (!race.vehicle.grounded) air++; top = Math.max(top, race.vehicle.forwardSpeed) }
  console.log(cfg.id, race.phase, (race.clock / 60).toFixed(2), 'top', Math.round(top * 3.6), 'air', (air / 60).toFixed(1), 'load', Math.round(load), 'grid', race.terrain.nx, race.terrain.nz, 'rails', race.props.rails.length, 'trees', race.props.trees.length, ev.join(' '))
}
