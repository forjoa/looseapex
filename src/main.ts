import RAPIER from '@dimforge/rapier3d-compat'
import { Arcade } from './arcade.ts'
import { Audio } from './audio/audio.ts'
import { Board, explain, type Standings } from './board.ts'
import { carById, cars } from './config/cars.ts'
import { game } from './config/game.ts'
import { rush } from './config/highway.ts'
import { weathers, type Weather } from './config/weather.ts'
import { byNight, isCruise } from './config/cruises.ts'
import { applyMood } from './config/moods.ts'
import { changeable } from './config/stages.ts'
import { surfaces } from './config/surfaces.ts'
import { Cruise } from './cruise.ts'
import { Feats } from './feats.ts'
import type { Controls } from './input/controls.ts'
import { GamepadInput } from './input/gamepad.ts'
import { looksLikeWheel, nameOf } from './input/wheel.ts'
import { Keyboard } from './input/keyboard.ts'
import { TouchInput } from './input/touch.ts'
import { POLE_SPACING } from './render/roadside.ts'
import { firstTier, Quality } from './render/quality.ts'
import { loadDays, longestStreak, saveDay, saveRush, streak } from './days.ts'
import { newPaints, paintOf } from './paints.ts'
import { Pulse } from './pulse.ts'
import { chooseCar, homeUrl, places, readRoute, stageAt, stageUrl, startNext, startsNow, type Place } from './route.ts'
import { loadSettings, saveSettings } from './settings.ts'
import { prettyDay, today } from './sim/daily.ts'
import { FRAME, loadGhost, saveGhost } from './sim/ghost.ts'
import { newRun } from './sim/run.ts'
import { ROAD_STEP } from './sim/road.ts'
import { Replay } from './sim/replay.ts'
import { STEP } from './sim/simulation.ts'
import { decodeTrace, encodeTrace } from './sim/trace.ts'
import { Home, type Choice } from './ui/home.ts'
import { WheelPanel } from './ui/wheel-panel.ts'
import { formatRun, Hud, type Device, type StageInfo } from './ui/hud.ts'

const boot = document.querySelector<HTMLElement>('#boot')!

async function start() {
  const { stage, place, day, weather, car, challenge, home: atHome, board: lookAtBoard } = readRoute()
  applyMood(stage.mood, stage.night)
  // Imported late on purpose: materials read the palette the mood has just painted.
  const [{ View }] = await Promise.all([import('./render/view.ts'), RAPIER.init()])
  const settings = loadSettings()
  const race = newRun(RAPIER, stage, car)
  race.best = loadGhost(stage, car.id)

  const first = firstTier(settings.quality)
  // Smooth edges cannot be switched off later, and weak GPUs pay dearly for them.
  const smooth = first.tier === 'medium' || first.tier === 'high'
  const paint = paintOf(car.id)
  const view = new View(document.querySelector<HTMLCanvasElement>('#view')!, race, car, stage, smooth, paint.color)
  view.showGhost = settings.ghost
  const seat = stage.endless ? 'highway' : stage.cruise ? 'cruise' : 'stages'
  view.inside = settings.inside[seat]
  view.snap()
  const quality = new Quality(view, settings.quality, first)
  const audio = new Audio(car.id)
  audio.setVolume(settings.volume, settings.engine, settings.effects)
  audio.load()
  audio.raining = stage.weather === 'rain'
  audio.mellow = !!stage.cruise
  document.body.dataset.weather = stage.weather ?? 'dry'

  let paused = false
  const setPaused = (p: boolean, panel = p) => {
    if (paused === p) return
    paused = p
    wheelPanel.close()
    hud.toggleSettings(panel)
    if (!p) hud.openBoard(false)
    audio.setPaused(p)
    touch.release()
    last = performance.now()
  }
  const restart = () => {
    audio.unlock()
    setPaused(false)
    cruise?.tape.open(false)
    // There is nothing to start again on a cruise: only the road to get back to.
    if (cruise && race.phase === 'racing') race.respawn()
    else {
      if (race.phase === 'racing') pulse.restart()
      pulse.start(day ? streak(loadDays()) : 0)
      race.restart()
    }
  }
  const respawn = () => {
    if (!paused) race.respawn()
  }

  const info = (): StageInfo => ({
    title: !race.terrain ? (day ? `rush hour, ${prettyDay(day)}: the same cars for everyone` : 'pass close, chain it, do not touch anyone') : day ? `${stage.name}, ${day === today() ? "today's stage" : prettyDay(day)}` : stage.arena ? `${stage.name}: ${stage.arena.seconds} seconds, slide inside the glowing ring` : stage.name,
  })
  /** Without a name, the next one round. */
  const switchStage = (to?: Place) => {
    const here = day && day !== today() ? null : place
    if (to && to === here) return
    const next = stageUrl(to ?? (here ? places[(places.indexOf(here) + 1) % places.length] : 'daily'), null)
    // Same path and query means the browser would only move the hash.
    if (next.split('#')[0] === location.href.split('#')[0]) location.reload()
    else location.href = next
  }
  const switchWeather = (to?: Weather) => {
    if (!weather || to === weather) return
    location.href = stageUrl(place, day, '', to ?? weathers[(weathers.indexOf(weather) + 1) % weathers.length])
  }
  const switchCar = (to?: string) => {
    if (to === car.id) return
    const ids = Object.keys(cars)
    chooseCar(to ?? ids[(ids.indexOf(car.id) + 1) % ids.length])
    location.reload()
  }
  const share = async () => {
    const mine = race.best?.trace?.physics === game.physics ? race.best : null
    const trace = mine?.trace ?? race.last
    if (!trace) return
    const url = stageUrl(place, day, await encodeTrace(trace), weather)
    const text = `${stage.name}${day ? `, ${prettyDay(day)}` : ''}: ${formatRun(mine ?? { ticks: trace.ticks, ...(race.drift && { score: Math.floor(race.drift.points) }) })} in ${car.name}. Beat it.`
    try {
      if (device === 'touch' && navigator.share) {
        await navigator.share({ title: 'looseapex', text, url })
        hud.shared('sent')
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        hud.shared('copied')
      }
    } catch (e) {
      // Closing the share sheet is an answer, not a failure.
      if ((e as Error).name !== 'AbortError') hud.shared(url)
    }
  }

  /** The board on screen: the one of this road, or of any other from the menu. */
  const here = { place, day, weather, stage, board: new Board(stage) }
  let at = here
  let standings: Standings | null = null
  let since = false
  /** Best run on this device, if the server can still drive it. */
  const postable = () => {
    const best = at === here ? race.best : loadGhost(at.stage, home?.choice.car ?? car.id)
    return best?.trace?.physics === game.physics ? best : null
  }
  const boardTitle = () => `${at.stage.name}${at.day ? `, ${prettyDay(at.day)}` : at.weather && at.weather !== 'dry' ? `, ${at.weather}` : ''}`
  const boardNote = () => {
    if (!standings) return ''
    const { total, open, rows } = standings
    const own = rows.find((r) => r.player === at.board.me)
    if (!total) return since ? 'Nobody has set a best here today. Yours would be the only one.' : open ? 'Nobody yet. The first run takes it.' : 'Nobody drove here that day.'
    return `${total} ${total === 1 ? 'driver' : 'drivers'}${own ? `, you are ${own.place}.` : since ? '.' : `. You have no ${rows[0].score === null ? 'time' : 'points'} here yet.`} Pick one to race their ghost.`
  }
  const drawBoard = (note = boardNote()) => hud.showBoard(note, standings, at.board.me, !at.board.name && !!postable() && standings?.open === true)
  const post = async (name: string) => {
    const run = postable()
    const { board } = at
    if (!run?.trace) return
    if (hud.boardOpen) drawBoard('Driving your run again on the server…')
    try {
      const now = await board.submit(name, await encodeTrace(run.trace))
      const place = now.rows.find((r) => r.player === board.me)?.place
      if (place && board === here.board) hud.placed(`Board: ${place} of ${now.total}`)
      hud.canLeave(true)
      if (board !== at.board) return
      if (since) await loadBoard()
      else {
        standings = now
        drawBoard()
      }
    } catch (e) {
      drawBoard(explain(e))
    }
  }
  const postBest = () => {
    at = here
    if (at.board.name) void post(at.board.name)
  }
  const loadBoard = async () => {
    const { board } = at
    const asked = since
    standings = null
    hud.openBoard(true, boardTitle(), at.day ? null : since, !!home)
    drawBoard('Loading…')
    try {
      const got = await board.standings(asked)
      // Someone may have looked elsewhere meanwhile.
      if (board !== at.board || asked !== since) return
      standings = got
      drawBoard()
      // A better run than the one up there, driven while offline or before there was a name.
      const own = got.rows.find((r) => r.player === board.me)
      const run = postable()
      const better = run && (!own || (own.score === null ? run.ticks < own.ticks : (run.score ?? 0) > own.score))
      if (board.name && got.open && better && !asked) await post(board.name)
    } catch (e) {
      if (board === at.board) drawBoard(explain(e))
    }
  }
  const toggleBoard = async () => {
    if (cruise && !home) return cruise.openTape()
    const open = !hud.boardOpen
    // Mid-run the clock waits behind the panel.
    if (open && race.phase !== 'waiting' && race.phase !== 'finished') setPaused(true, false)
    if (!open && paused) setPaused(false)
    if (!open) return hud.openBoard(false)
    if (!home) at = here
    since = false
    await loadBoard()
  }
  /** Any board, straight from its card. */
  const lookAt = (c: Choice) => {
    const sky = changeable.includes(c.place) ? c.weather : null
    const day = c.place === 'daily' || c.place === 'rush' ? today() : null
    const stage = stageAt(c.place, today(), c.weather)
    at = { place: c.place, day, weather: sky, stage, board: new Board(stage) }
    since = false
    void loadBoard()
  }
  const shareBoard = async () => {
    const url = stageUrl(at.place, at.day, '', at.weather, true)
    try {
      if (device === 'touch' && navigator.share) {
        await navigator.share({ title: 'looseapex', text: `The board of ${boardTitle()}`, url })
        hud.sharedBoard('sent')
      } else {
        await navigator.clipboard.writeText(url)
        hud.sharedBoard('copied')
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') hud.sharedBoard(url)
    }
  }
  const raceAgainst = async (player: string) => {
    drawBoard('Fetching the run…')
    try {
      const next = stageUrl(at.place, at.day, await at.board.trace(player), at.weather)
      if (home) chooseCar(home.choice.car)
      if (next === location.href) location.reload()
      else location.href = next
    } catch (e) {
      drawBoard(explain(e))
    }
  }
  const leaveBoard = async () => {
    try {
      await here.board.leave()
      at.board = here.board = new Board(stage)
      standings = null
      hud.canLeave(false)
      hud.message('your runs are off the boards', '', 3)
    } catch (e) {
      hud.message(explain(e), 'bad', 4)
    }
  }

  const toggleCamera = () => {
    settings.inside[seat] = !settings.inside[seat]
    view.inside = settings.inside[seat]
    saveSettings(settings)
  }
  const goHome = () => {
    if (home) return
    if (homeUrl() === location.href) location.reload()
    else location.href = homeUrl()
  }
  let home: Home | null = null
  /** From the menu: at once if it is already here behind it, else on the next page. */
  const play = (c: Choice) => {
    audio.unlock()
    const sky = changeable.includes(c.place) ? c.weather : null
    if (c.place === place && c.car === car.id && paintOf(car.id) === paint && (sky ?? 'dry') === (weather ?? 'dry')) {
      home?.close()
      home = null
      hud.openBoard(false)
      document.body.classList.remove('home-open')
      view.show = false
      view.inside = settings.inside[seat]
      // So that going back means going back to the menu.
      history.pushState(null, '', stageUrl(place, day, '', weather))
      return cruise ? cruise.openTape() : restart()
    }
    chooseCar(c.car)
    startNext()
    location.href = stageUrl(c.place, null, '', sky)
  }

  let chosen = settings.quality
  const hud = new Hud(race, settings, info(), {
    home: goHome,
    camera: toggleCamera,
    share: () => void share(),
    toggleBoard: () => void toggleBoard(),
    since(today) {
      since = today
      void loadBoard()
    },
    playBoard: () => home && play(home.choice),
    shareBoard: () => void shareBoard(),
    post: (name) => void post(name),
    race: (player) => void raceAgainst(player),
    leaveBoard: () => void leaveBoard(),
    restart,
    respawn,
    toggleSettings: () => setPaused(!paused),
    setUpWheel() {
      hud.toggleSettings(false)
      wheelPanel.open()
    },
    change(s) {
      if (cruise) cruise.volume()
      else audio.setVolume(s.volume, s.engine, s.effects)
      view.showGhost = s.ghost
      if (arcade) arcade.music = s.music
      if (s.manual !== pad.manual) {
        gears()
        if (race.phase === 'racing') hud.message(s.manual ? 'you change gear from here' : 'automatic from the next run', '', 3)
      }
      if (s.quality !== chosen) quality.set((chosen = s.quality))
      saveSettings(s)
    },
  })

  /** How far a run got before it was left, in quarters. The highway and a cruise have no part to leave. */
  const pulse = new Pulse(place, () => {
    if (!race.terrain || stage.cruise || (race.phase !== 'racing' && race.phase !== 'countdown')) return -1
    const { gates } = race
    const share = race.drift ? race.clock / race.limit : race.rolling ? 0 : (race.roadIndex - gates[0]) / (gates[gates.length - 1] - gates[0])
    return Math.min(3, Math.max(0, Math.floor(share * 4)))
  })
  const cruise = stage.cruise && race.terrain
    ? new Cruise(race, view, audio, hud, settings, !!stage.night, {
        drive() {
          setPaused(false)
          if (race.phase === 'waiting') restart()
        },
        hold: () => setPaused(true, false),
        light(night) {
          if (!isCruise(place)) return
          startNext()
          location.href = stageUrl(byNight(place, night), null)
        },
        save: () => saveSettings(settings),
      })
    : null

  const shift = (by: 1 | -1) => {
    if (!paused) race.shift(by)
  }
  const gears = () => {
    pad.manual = settings.manual
    document.body.classList.toggle('manual', settings.manual)
    hud.setDevice(device, true)
  }
  let device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard'
  const useDevice = (d: Device) => {
    device = d
    hud.setDevice(d)
  }

  const idle = () => race.phase === 'waiting' || race.phase === 'finished'
  const keyboard = new Keyboard((code) => {
    audio.unlock()
    // Out of the wheel setup, back to the settings it came from.
    if (wheelPanel.isOpen) return code === 'Escape' ? wheelPanel.close() : undefined
    useDevice('keyboard')
    if (home && hud.boardOpen) {
      if (code === 'Escape' || code === 'KeyL') hud.openBoard(false)
    } else if (home && !paused) {
      if (code === 'KeyL') lookAt(home.choice)
      else if (code === 'Enter' || code === 'Space') {
        // A button with the focus gets the key itself.
        if (!document.activeElement?.closest('.home, .paints')) play(home.choice)
      } else if (code === 'ArrowRight' || code === 'KeyT') home.turnPlace(1)
      else if (code === 'ArrowLeft') home.turnPlace(-1)
      else if (code === 'ArrowDown') home.turnTab(1)
      else if (code === 'ArrowUp') home.turnTab(-1)
      else if (code === 'KeyV') home.turnCar(1)
      else if (code === 'Escape' && !home.closePaints()) setPaused(true)
    } else if (home) {
      // Settings over the front page: nothing behind them listens.
      if (code === 'Escape' || code === 'KeyP') setPaused(false)
    } else if (cruise && (!paused || cruise.holding) && cruise.key(code)) return
    else if (code === 'KeyF') toggleCamera()
    else if (code === 'KeyM' && idle()) goHome()
    else if (code === 'KeyL') void toggleBoard()
    else if (hud.boardOpen && !paused) {
      if (code === 'Escape' || code === 'KeyR' || code === 'Enter') void toggleBoard()
    } else if (code === 'Escape' || code === 'KeyP') setPaused(!paused)
    else if (code === 'KeyR' || (code === 'Enter' && race.phase === 'finished')) restart()
    else if (code === 'KeyC') respawn()
    else if ((code === 'KeyE' || code === 'KeyQ') && race.phase === 'racing') shift(code === 'KeyE' ? 1 : -1)
    else if (code === 'KeyT' && idle()) switchStage()
    else if (code === 'KeyV' && idle()) switchCar()
    else if (code === 'KeyB' && idle()) switchWeather()
    else if (race.phase === 'waiting' && !paused) restart()
  })
  const pad = new GamepadInput((action) => {
    // Trying out the buttons of a wheel in its setup.
    if (wheelPanel.isOpen) return
    useDevice(pad.map ? 'wheel' : 'gamepad')
    if (home && hud.boardOpen) {
      if (action === 'settings' || action === 'respawn') hud.openBoard(false)
      else if (action === 'restart') play(home.choice)
    } else if (home && !paused) {
      if (action === 'respawn') lookAt(home.choice)
      else if (action === 'switch' || action === 'place') home.turnPlace(1)
      else if (action === 'car') home.turnCar(1)
      else if (action === 'settings') setPaused(true)
      else if (action === 'any' || action === 'restart') play(home.choice)
    } else if (home) {
      if (action === 'settings') setPaused(false)
    } else if (cruise?.holding) {
      if (action !== 'camera') cruise.key('Enter')
    } else if (cruise && !paused && !settings.manual && (action === 'up' || action === 'place')) cruise.setSteady()
    else if (cruise && action === 'restart') setPaused(!paused)
    else if (action === 'camera') toggleCamera()
    else if (action === 'settings') setPaused(!paused)
    else if (action === 'switch') {
      if (idle()) goHome()
    } else if (action === 'up') shift(1)
    else if (action === 'place') {
      if (idle()) switchStage()
      else shift(-1)
    } else if (action === 'weather') {
      if (idle()) switchWeather()
    } else if (action === 'car') {
      if (idle()) switchCar()
      // LB on a gamepad, the right paddle of a wheel.
      else shift(pad.map ? 1 : -1)
    } else if (action === 'any' && pad.map && paused) setPaused(false)
    else if (action === 'restart' || race.phase === 'waiting' || race.phase === 'finished') restart()
    else if (action === 'respawn') respawn()
  })
  const wheelPanel = new WheelPanel(hud.root, pad, () => hud.toggleSettings(paused))
  let plugged: string | null = null
  let known = false
  /** Something new is plugged in, or it has just been set up. */
  const greet = () => {
    if (pad.id === plugged && !!pad.map === known) return
    known = !!pad.map
    hud.offerWheel(pad.id && nameOf(pad.id), known)
    if (pad.id === plugged) return
    plugged = pad.id
    const device = [...navigator.getGamepads()].find((p) => p?.id === plugged)
    if (device && !pad.map && looksLikeWheel(device)) hud.message('wheel found: set it up in settings', '', 6)
  }
  const touch = new TouchInput(hud.root, () => useDevice('touch'), shift)
  addEventListener('pointerdown', (e) => {
    audio.unlock()
    if (home || (e.target as HTMLElement).closest('button, .panel, .radio')) return
    if (hud.boardOpen) void toggleBoard()
    else if (race.phase === 'waiting' && !paused) restart()
  })
  addEventListener('contextmenu', (e) => e.preventDefault())

  /** Whichever device was touched last drives. */
  const readControls = (padState: Controls | null): Controls => {
    if (padState) {
      const busy = Math.abs(padState.steer) > 0.1 || padState.throttle > 0.1 || padState.brake > 0.1 || padState.handbrake
      const mine = pad.map ? 'wheel' : 'gamepad'
      if (busy && device !== mine) useDevice(mine)
      if (busy && race.phase === 'waiting' && !home) restart()
    }
    if ((device === 'gamepad' || device === 'wheel') && padState) return padState
    if (device === 'touch') return touch.read()
    return keyboard.read()
  }

  gears()
  let hintsTimer = 0
  let onReplay: (r: Replay) => void = () => {}
  race.onEvent = (e) => {
    if (race.terrain) view.country!.props.setNextGate(race.next)
    hud.setPhase(race.phase)
    arcade?.on(e)
    switch (e.type) {
      case 'reset':
        if (cruise) {
          cruise.wake()
          clearTimeout(hintsTimer)
          hintsTimer = window.setTimeout(() => document.body.classList.add('hints-off'), 12_000)
        }
        view.snap()
        view.particles.clear()
        view.country?.sleep()
        woken = false
        slide = 0
        hud.message('', '', 0)
        break
      case 'beat':
        hud.count(String(e.left))
        audio.beep(440, 0.14)
        break
      case 'go':
        hud.count('go')
        audio.beep(880, 0.4)
        clearTimeout(hintsTimer)
        // Controls stay up for the first stretch of road, then get out of the way.
        hintsTimer = window.setTimeout(() => document.body.classList.add('hints-off'), 6000)
        break
      case 'gate':
        hud.gate(e.delta, e.ticks, e.index)
        if (race.terrain?.circuit && !race.terrain.road.sectors.includes(e.index)) break
        audio.beep(e.delta !== null && e.delta > 0 ? 520 : 784, 0.16)
        audio.beep(e.delta !== null && e.delta > 0 ? 415 : 1046, 0.22, 0.09)
        if (device === 'touch') navigator.vibrate?.(15)
        break
      case 'lap':
        hud.message('go', 'good', 0.8)
        audio.beep(1046, 0.25)
        break
      case 'void':
        hud.message(device === 'keyboard' ? 'lap not valid, a corner was cut. R for a new one' : 'lap not valid, a corner was cut', 'bad', 4)
        audio.beep(220, 0.4)
        break
      case 'missed':
        if (race.terrain?.circuit) hud.message(device === 'keyboard' ? 'lap not valid, C to go back' : 'lap not valid, go back to the last corner', 'bad', 4)
        else hud.message(device === 'keyboard' ? 'missed the gate, C to go back' : 'missed the gate, go back', 'bad', 4)
        audio.beep(220, 0.3)
        break
      case 'respawn':
        view.snap()
        hud.message(`${race.drift ? '−' : '+'}${game.respawnPenalty} seconds`, 'bad')
        audio.beep(330, 0.2)
        break
      case 'zone':
        hud.message(`zone cleared +${e.bonus.toLocaleString('en-GB')}`, 'good', 1.6)
        for (const [i, f] of [659, 880, 1319].entries()) audio.beep(f, 0.18, i * 0.07)
        if (device === 'touch') navigator.vibrate?.(20)
        break
      case 'dropped':
        hud.message(`x${e.multiplier} lost`, 'bad', 0.9)
        audio.beep(262, 0.16)
        break
      case 'finish':
        pulse.finish()
        if (e.best && race.best) saveGhost(stage, car.id, race.best)
        if (arcade) {
          arcade.after((summary) => {
            hud.finish(e, day ? rushNotes(day) : news(), summary)
            if (e.best) for (const [i, f] of [523, 659, 784, 1046].entries()) audio.beep(f, 0.3, i * 0.11)
          })
          if (e.best) postBest()
          break
        }
        hud.finish(e, [...(race.terrain?.circuit ? [hud.sectors(race.splits, e.ticks)] : []), ...(day ? dayNotes(day, e.ticks) : news())])
        if (e.best) postBest()
        for (const [i, f] of (e.best ? [523, 659, 784, 1046] : [523, 659, 523]).entries()) audio.beep(f, 0.3, i * 0.11)
        break
    }
  }
  const arcade = race.terrain ? null : new Arcade(race, view, audio, hud, pad)
  if (arcade) arcade.music = settings.music
  hud.setPhase('waiting')
  hud.canLeave(!!here.board.name)

  /** What the run has earned. */
  const news = () => {
    const fresh = newPaints(arcade?.feats.done.size ?? new Feats().done.size, longestStreak(loadDays()))
    return fresh.length ? [`new paint: ${fresh.join(', ')}`] : []
  }
  const dayNotes = (d: string, ticks: number) => {
    // Only the day itself counts: nobody mends a streak afterwards.
    saveDay(d, ticks)
    return inARow(d, 'stage')
  }
  const rushNotes = (d: string) => {
    if (race.terrain) return []
    if (race.distance >= rush.counts) saveRush(d, Math.floor(race.points))
    else if (d === today() && loadDays()[d] === undefined) return ['drive 1 km and today counts for your streak']
    return inARow(d, 'rush hour')
  }
  const inARow = (d: string, what: string) => {
    if (d !== today()) return news()
    const n = streak(loadDays())
    const hours = Math.ceil((Date.parse(`${d}T00:00:00Z`) + 86_400_000 - Date.now()) / 3_600_000)
    return [...news(), ...(n > 1 ? [`${n} days in a row`] : []), `next ${what} in ${hours} h`]
  }

  let replay: Replay | null = null
  if (challenge !== null) {
    const refuse = () => hud.message('this challenge does not run on this version', 'bad', 6)
    void decodeTrace(challenge).then((trace) => {
      const theirs = carById(trace?.car ?? null)
      if (!trace || !theirs || trace.physics !== game.physics) return refuse()
      view.addRival(theirs)
      hud.message('a friend is lining up', '', 30)
      replay = new Replay(RAPIER, stage, theirs, trace, race)
    })
    onReplay = (r) => {
      if (!r.ghost) return refuse()
      race.rival = r.ghost
      hud.refreshBest()
      hud.message(`beat ${formatRun(r.ghost)}`, '', 4)
    }
  }

  addEventListener('resize', () => quality.apply())
  // A challenge pasted into a tab already on that stage only changes the hash.
  // Browsers announce a changed hash here too: listening to both would load the page twice.
  addEventListener('popstate', () => location.reload())
  let away = false
  document.addEventListener('visibilitychange', () => {
    if (cruise && race.phase === 'racing') {
      // Off to pick a song, most likely. It goes on when they are back.
      if (document.hidden && !paused) {
        away = true
        setPaused(true, false)
      } else if (!document.hidden && away) {
        away = false
        setPaused(false)
      }
    } else if (document.hidden && race.phase !== 'waiting') setPaused(true)
  })

  let wrongWay = 0
  let poles = 0
  let knock = 0
  let multiplier = 1
  let wet = false
  /** Seconds in one slide, or in several without a pause between them, and since the last one. */
  let [slide, rest] = [0, 0]
  /** Nobody is told about this. It comes up once a run. */
  const EGG = { seconds: 4.5, pause: 0.5 }
  let woken = false
  /** A little tune of its own, one note to a beat. */
  const tune = [262, 330, 392, 330, 294, 349, 440, 349, 262, 330, 392, 523, 494, 392, 523, 659]
  const egg = () => {
    const v = race.vehicle
    if (v.drifting && Math.hypot(v.forwardSpeed, v.sideSpeed) > 5) [slide, rest] = [slide + STEP, 0]
    else if ((rest += STEP) > EGG.pause) slide = 0
    if (woken || slide < EGG.seconds || race.phase !== 'racing') return
    woken = true
    view.country!.wake(Math.atan2(v.velocity.x, v.velocity.z), (beat) => {
      audio.beep(tune[beat % tune.length], 0.2, 0, 0.07)
      if (beat % 4 === 0) audio.beep(tune[beat % tune.length] / 4, 0.3, 0, 0.12)
    })
    hud.message('you woke something up', 'good', 3)
  }
  const afterStep = () => {
    const v = race.vehicle
    if (!race.terrain) {
      view.car.capture(v)
      return arcade!.step()
    }
    const level = race.terrain.sea?.level ?? -Infinity
    if (v.position.y < level + 0.4 && !wet) {
      view.effects.splash(v, level)
      audio.land(1, 'deepSnow')
    }
    wet = v.position.y < level + 0.4
    view.car.capture(v)
    if (!wet) view.effects.step(v, STEP)
    if (!wet) view.marks.step(v)
    else view.marks.break()
    if (v.impact > 1.5) {
      view.chase.land(v.impact / 8)
      view.effects.landing(v, v.impact / 5)
      audio.land(v.impact / 8, v.wheels[2].surface)
      pad.rumble(v.impact / 8, 140)
      if (device === 'touch') navigator.vibrate?.(30)
    }
    // Sudden loss of speed that no brake can explain: we hit something.
    const lost = knock - Math.hypot(v.forwardSpeed, v.sideSpeed)
    knock += -lost
    if (lost > 1.2) {
      view.chase.bump(lost / 6)
      audio.thump(lost / 5, true)
      pad.rumble(lost / 5, 180)
      if (device === 'touch') navigator.vibrate?.(45)
    }
    // Poles stand in pairs beside the road: each pair passes with a rush of air.
    const passed = Math.floor((race.roadIndex * ROAD_STEP) / POLE_SPACING)
    if (passed !== poles) {
      poles = passed
      const p = v.body.translation()
      const hit = race.terrain.locate(p.x, p.z)
      if (hit) {
        const half = race.terrain.at(race.terrain.road.half, hit.index) + 0.9
        for (const side of [1, -1]) audio.whoosh(v.forwardSpeed, side, Math.max(0, 1 - Math.abs(side * half - hit.lateral) / 9))
      }
    }
    if (race.drift && race.phase === 'racing') {
      if (race.drift.multiplier > multiplier) audio.beep(440 + race.drift.multiplier * 110, 0.09)
      multiplier = race.drift.multiplier
    }
    egg()
    const slip = Math.max(...v.wheels.map((w) => w.slip))
    if (slip > 0.35) pad.rumble(slip * 0.22, 60)
    // A wheel is in both hands: they feel what the tyres roll over.
    else if (pad.map && v.grounded) pad.rumble(surfaces[v.wheels[0].surface].roughness * Math.min(1, Math.abs(v.forwardSpeed) / 25) * 9, 60)

    wrongWay = race.phase === 'racing' && race.wrongWay && !cruise ? wrongWay + STEP : 0
    if (wrongWay > 1.2) {
      hud.message('wrong way', 'bad', 1)
      wrongWay = 0.4
    }
  }

  const ghostIndex = () => {
    const g = race.target
    if (!g || !race.terrain || race.drift || (g === race.best && !settings.ghost) || race.phase !== 'racing') return null
    const i = Math.min(race.clock, g.frames.length / FRAME - 1) * FRAME
    const at = race.terrain.locate(g.frames[i], g.frames[i + 2])?.index
    return at === undefined ? null : race.inLap(at, race.clock > g.ticks / 2)
  }

  let last = performance.now()
  let acc = 0
  view.renderer.setAnimationLoop(() => {
    const now = performance.now()
    // A menu does not need sixty pictures a second, and batteries notice.
    if (home && now - last < 30) return
    const elapsed = now - last
    last = now
    const padState = pad.read()
    greet()
    wheelPanel.frame()
    if (replay) {
      // The friend's run is driven again here, a few milliseconds per frame.
      replay.advance(race.phase === 'waiting' ? 9 : 3)
      if (replay.done) {
        onReplay(replay)
        replay = null
      }
    }
    if (paused) return
    if (!home) quality.frame(elapsed)
    if (race.phase === 'racing') pulse.frame(elapsed)
    arcade?.frame(elapsed / 1000)
    cruise?.frame(elapsed / 1000)
    // Below 12 fps the game slows down rather than changing how the car behaves.
    acc += Math.min(elapsed / 1000, 5 * STEP) * (arcade?.pace ?? 1)
    while (acc >= STEP) {
      if (settings.manual) race.byHands()
      const controls = readControls(padState)
      race.step(cruise ? cruise.foot(controls) : controls)
      afterStep()
      acc -= STEP
    }
    const w = race.vehicle.wheels
    const rough = (surfaces[w[2].surface].roughness + surfaces[w[3].surface].roughness) / 2
    view.render(Math.min(elapsed / 1000, 0.1) * (arcade?.pace ?? 1), acc / STEP, race.vehicle.grounded ? rough : 0)
    if (audio.engine) audio.engine.inside = view.inside
    audio.update(race.vehicle, true)
    hud.update(ghostIndex())
  })
  touch.boosts = !race.terrain
  if (touch.boosts) for (const [pad, name] of [['gas', 'boost'], ['brake', 'brake']]) touch.root.querySelector(`[data-pad=${pad}]`)!.textContent = name
  if (atHome) {
    document.body.classList.add('home-open')
    home = new Home(hud.root, { place, car: car.id, weather: weather ?? 'dry' }, settings, { play, board: lookAt, car: (cfg, paint) => view.preview(cfg, paint), change: () => saveSettings(settings) })
    view.show = true
  } else if (cruise) {
    startsNow()
    cruise.openTape()
  }
  else if (lookAtBoard) void toggleBoard()
  else if (startsNow()) restart()
  boot.remove()

  // A handle for the console and for the automated browser checks in tools/.
  Object.assign(window, { looseapex: { race, view, quality, audio, settings, cruise } })
}

start().catch((error: unknown) => {
  console.error(error)
  const gl = document.createElement('canvas').getContext('webgl2')
  boot.innerHTML = `<p>${gl ? 'Something failed while loading. Reload the page to try again.' : 'This browser has WebGL 2 turned off or missing. Update it, or turn on hardware acceleration, and reload.'}</p>`
})
