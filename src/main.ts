import RAPIER from '@dimforge/rapier3d-compat'
import { Account } from './account.ts'
import { Arcade } from './arcade.ts'
import { Audio } from './audio/audio.ts'
import { Board, explain, type Standings, type World } from './board.ts'
import { carById, cars, engineOf, keyOf } from './config/cars.ts'
import { catalogue, type Item } from './config/economy.ts'
import { game } from './config/game.ts'
import { rush } from './config/highway.ts'
import { weathers, type Weather } from './config/weather.ts'
import { goalOf, modeOf } from './config/modes.ts'
import { current, left } from './config/periods.ts'
import { byNight, isCruise } from './config/cruises.ts'
import { applyMood } from './config/moods.ts'
import { allStages, changeable } from './config/stages.ts'
import { surfaces } from './config/surfaces.ts'
import type { ClipPanel } from './clip/panel.ts'
import { Cruise } from './cruise.ts'
import { Feats } from './feats.ts'
import { Feel } from './feel.ts'
import type { Controls } from './input/controls.ts'
import type { LeaguePanel } from './ui/league-panel.ts'
import { GamepadInput } from './input/gamepad.ts'
import { looksLikeWheel, nameOf } from './input/wheel.ts'
import { Keyboard } from './input/keyboard.ts'
import { TouchInput } from './input/touch.ts'
import { firstTier, Quality } from './render/quality.ts'
import { loadDares, loadDays, longestStreak, saveDare, saveToday, streak } from './days.ts'
import { mineAt } from './garage.ts'
import { soundOf, voiceFor } from './sounds.ts'
import { newPaints, paintOf } from './paints.ts'
import { rimsFor, sameRims } from './rims.ts'
import type { GarageRoom } from './render/garage-room.ts'
import { savingFor } from './goal.ts'
import { collect, following } from './daily.ts'
import { Leagues } from './league.ts'
import { guestName, loadPlayer } from './player.ts'
import { forgetVisit, Pulse } from './pulse.ts'
import { chooseCar, homeUrl, isEveryday, leagueUrl, places, readRoute, stageAt, stageUrl, startNext, startsNow, type Place } from './route.ts'
import { loadSettings, saveSettings } from './settings.ts'
import { boardOf, isTuned } from './sim/board-id.ts'
import { prettyDay, today } from './sim/daily.ts'
import { meets } from './sim/dare.ts'
import { bestRun, FRAME, loadGhost, saveGhost } from './sim/ghost.ts'
import { newRun } from './sim/run.ts'
import { Meter, sumOf } from './sim/meter.ts'
import { Replay } from './sim/replay.ts'
import { STEP } from './sim/simulation.ts'
import { decodeTrace, encodeTrace } from './sim/trace.ts'
import { Tune } from './tune.ts'
import { Profile } from './ui/profile.ts'
import { Home, nameOfPlace, type Choice } from './ui/home.ts'
import { listIn, Radio } from './ui/radio.ts'
import { WheelPanel } from './ui/wheel-panel.ts'
import { formatRun, Hud, type Device, type StageInfo } from './ui/hud.ts'
import { openWallet } from './wallet.ts'

const boot = document.querySelector<HTMLElement>('#boot')!

async function start() {
  const { stage, place, day, weather, car, own, challenge, home: atHome, board: lookAtBoard, league: invited } = readRoute()
  applyMood(stage.mood, stage.night)
  /** Whether what is loaded is the night. */
  const built = !!stage.night
  // Imported late on purpose: materials read the palette the mood has just painted.
  const [{ View }] = await Promise.all([import('./render/view.ts'), RAPIER.init()])
  const settings = loadSettings()
  const race = newRun(RAPIER, stage, car)
  race.best = loadGhost(stage, keyOf(car))
  const wallet = openWallet(new Feats().done.size, Object.keys(loadDays()).length)
  wallet.setName(loadPlayer()?.name ?? '')
  const meter = new Meter(race, stage)
  const leagues = new Leagues()

  const first = firstTier(settings.quality)
  // Smooth edges cannot be switched off later, and weak GPUs pay dearly for them.
  const smooth = first.tier === 'medium' || first.tier === 'high'
  const paint = paintOf(car.id)
  const rims = rimsFor(car.id, wallet)
  const view = new View(document.querySelector<HTMLCanvasElement>('#view')!, race, car, stage, smooth, paint.color, settings.look, rims)
  view.showGhost = settings.ghost
  const seat = stage.endless ? 'highway' : stage.cruise ? 'cruise' : 'stages'
  view.inside = settings.inside[seat]
  view.snap()
  const quality = new Quality(view, settings.quality, first)
  const audio = new Audio(engineOf(car), voiceFor(car.id))
  audio.setVolume(settings.volume, settings.engine, settings.effects)
  audio.load()
  audio.raining = stage.weather === 'rain'
  audio.mellow = !!stage.cruise
  document.body.dataset.weather = stage.weather ?? 'dry'

  const mode = modeOf(place, !!stage.arena)
  /** How far a run got before it was left, in quarters. The highway and a cruise have no part to leave. */
  const pulse = new Pulse(place, mode, challenge !== null ? 'challenge' : invited ? 'league' : lookAtBoard ? 'board' : atHome ? 'menu' : 'road', () => {
    if (!race.terrain || stage.cruise || (race.phase !== 'racing' && race.phase !== 'countdown')) return -1
    const { gates } = race
    const share = race.drift ? race.clock / race.limit : race.rolling ? 0 : (race.roadIndex - gates[0]) / (gates[gates.length - 1] - gates[0])
    return Math.min(3, Math.max(0, Math.floor(share * 4)))
  }, () => settings.counted)
  pulse.idle = () => race.phase === 'finished' || race.phase === 'waiting'

  let paused = false
  let cruise: Cruise | null = null
  let arcade: Arcade | null = null
  let tune: Tune | null = null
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
      pulse.start(car.id, soundOf(car.id), day ? streak(loadDays()) : 0)
      race.restart()
    }
  }
  const respawn = () => {
    if (!paused) race.respawn()
  }

  /** The one that is on now, of whatever changes on its own. */
  const running = isEveryday(place) && day === current(place)
  /** What the challenge asks for, as a run. */
  const target = stage.target === undefined ? undefined : stage.arena ? { ticks: 0, score: stage.target } : { ticks: stage.target }
  const info = (): StageInfo => ({
    ...(target && { target }),
    title: `${nameOfPlace(place)}${day && !running ? `, ${prettyDay(day)}` : ''}${target || place === 'daily' ? `, ${stage.name.replace('the ', '')}` : ''}${stage.arena ? `, ${stage.arena.seconds} seconds` : ''}`,
    goal: target ? `${stage.arena ? 'Score' : 'Finish under'} ${formatRun(target)} in ${car.name}` : place === 'rush' ? 'The same traffic for everyone. Pass close, do not crash' : goalOf(mode, !!race.terrain?.circuit),
  })
  /** Without a name, the next one round. */
  const switchStage = (to?: Place) => {
    const here = day && !running ? null : place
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
    if (stage.only) return hud.message('the challenge is the same car for everyone', '', 3)
    const ids = Object.keys(cars)
    chooseCar(to ?? ids[(ids.indexOf(car.id) + 1) % ids.length])
    location.reload()
  }
  const share = async () => {
    const mine = race.best?.trace?.physics === game.physics ? race.best : null
    const trace = mine?.trace ?? race.last
    if (!trace) return
    pulse.did('share-run')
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
  const here = { place, day, weather, stage, board: new Board(stage, !!car.open) }
  let at = here
  let standings: Standings | null = null
  let week = false
  /** Everybody's points instead of one road. */
  let everyone = false
  /** Best run on this device, if the server can still drive it. */
  const postable = () => {
    const mine = mineAt(home?.choice.car ?? car.id, at.stage)
    if (isTuned(at.board.id) !== !!mine.open) return null
    const best = at === here ? race.best : loadGhost(at.stage, keyOf(mine))
    return best?.trace?.physics === game.physics ? best : null
  }
  /** A road that lasts a few days has no weeks to look at. */
  const boardTitle = () => `${nameOfPlace(at.place)}${at.stage.target || at.place === 'daily' ? `, ${at.stage.name.replace('the ', '')}` : ''}${at.day ? `, ${prettyDay(at.day)}` : at.weather && at.weather !== 'dry' ? `, ${at.weather}` : ''}${isTuned(at.board.id) ? ', open class' : ''}`
  const boardNote = () => {
    if (!standings) return ''
    const { total, open, rows } = standings
    const own = rows.find((r) => r.player === at.board.me)
    if (!total) return week ? 'Nobody has set a best here this week. Yours would be the only one.' : open ? 'Nobody yet. The first run takes it.' : 'Nobody drove here in those days.'
    return `${total} ${total === 1 ? 'driver' : 'drivers'}${own ? `, you are ${own.place}.` : week ? '.' : `. You have no ${rows[0].score === null ? 'time' : 'points'} here yet.`} Pick one to race their ghost.`
  }
  const drawBoard = (note = boardNote()) => hud.showBoard(note, standings, at.board.me, !at.board.name && !!postable() && standings?.open === true)
  /** card: it was typed under the result, and that is where the answer goes. */
  const post = async (name: string, card = false) => {
    const run = postable()
    const { board } = at
    const first = !board.name
    if (!run?.trace) return false
    if (hud.boardOpen) drawBoard('Driving your run again on the server…')
    if (card) hud.claiming('Driving your run again on the server…')
    try {
      const now = await board.submit(name, await encodeTrace(run.trace))
      const place = now.rows.find((r) => r.player === board.me)?.place
      if (place && board === here.board) {
        hud.placed(`Board: ${place} of ${now.total}`)
        rank = `${place} of ${now.total} on the board`
      }
      if (first) pulse.did('name')
      if (card) pulse.did('card-post')
      hud.canLeave(true)
      wallet.setName(board.name)
      profile.draw()
      // The run that brought them here is the first one that counts everywhere.
      if (first && race.last && race.phase === 'finished' && board === here.board) void leagues.drove(board.id, race.last)
      if (board !== at.board) return true
      if (week || everyone) await loadBoard()
      else {
        standings = now
        drawBoard()
      }
      return true
    } catch (e) {
      drawBoard(explain(e))
      if (card) hud.claiming(explain(e))
      return false
    }
  }
  const postBest = async () => {
    at = here
    return at.board.name ? post(at.board.name) : true
  }
  /**
   * Under the result: where this player's best stands among everybody's, and whose is next. Asked
   * once nobody is driving. up: the best that is on its way to the board, if there is one.
   */
  const standing = async (fresh: boolean, up?: Promise<boolean>) => {
    // Refused, or no connection: it is not up there, so nothing is said about it.
    if (up && !(await up)) return
    const { board } = here
    const run = race.best?.trace?.physics === game.physics ? race.best : null
    if (!run || stage.cruise || race.phase !== 'finished') return
    try {
      const w = await board.would(run)
      // Somebody may be driving again by now.
      if (!w || race.phase !== 'finished') return
      hud.claim(w, board.name ? null : guestName(), fresh)
      if (!board.name) pulse.did('card-seen')
    } catch {
      // No connection: the result is as good without it.
    }
  }
  const worldNote = ({ total, rows }: World) => {
    const own = rows.find((r) => r.player === at.board.me)
    if (!total) return 'Nobody has points here yet. Finish a run and take it.'
    return `${total} ${total === 1 ? 'driver' : 'drivers'}. ${own ? `You are ${own.place}. ` : ''}${at.board.name ? 'Every finished run, in any mode, adds points.' : 'Put one run on the board of any road, and all your driving counts here.'}`
  }
  const loadBoard = async () => {
    const { board } = at
    const asked = week
    standings = null
    const road = at.stage.cruise ? null : nameOfPlace(at.place)
    if (everyone || !road) {
      everyone = true
      hud.openBoard(true, 'Global leaderboard', { world: true, road, week })
      hud.showWorld('Loading…', null, '')
      try {
        const w = await board.world(asked)
        if (everyone && asked === week) hud.showWorld(worldNote(w), w, board.me)
      } catch (e) {
        if (everyone) hud.showWorld(explain(e), null, '')
      }
      return
    }
    if (at.day) week = false
    hud.openBoard(true, boardTitle(), { road, week: at.day ? null : week, play: !!home })
    drawBoard('Loading…')
    try {
      const got = await board.standings(asked)
      // Someone may have looked elsewhere meanwhile.
      if (board !== at.board || asked !== week || everyone) return
      standings = got
      drawBoard()
      // A better run than the one up there, driven while offline or before there was a name.
      const own = got.rows.find((r) => r.player === board.me)
      const run = postable()
      const better = run && (!own || (own.score === null ? run.ticks < own.ticks : (run.score ?? 0) > own.score))
      if (board.name && got.open && better && !asked) await post(board.name)
    } catch (e) {
      if (board === at.board && !everyone) drawBoard(explain(e))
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
    everyone = week = false
    pulse.did('board-open')
    await loadBoard()
  }
  /** Any board, straight from its card. */
  const lookAt = (c: Choice, all = false) => {
    const sky = changeable.includes(c.place) ? c.weather : null
    const day = isEveryday(c.place) ? current(c.place) : null
    const stage = stageAt(c.place, today(), c.weather)
    at = { place: c.place, day, weather: sky, stage, board: new Board(stage, !!mineAt(c.car, stage).open) }
    // Whoever asks for everyone wants to know who is ahead now.
    everyone = week = all
    pulse.did('board-open')
    void loadBoard()
  }
  const shareBoard = async () => {
    pulse.did('share-board')
    const url = stageUrl(at.place, at.day, '', at.weather, isTuned(at.board.id) ? 'tuned' : 'all')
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
    pulse.did('race-rival')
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
      leagues.forget()
      account.lost()
      profile.draw()
      home?.named()
      at.board = here.board = new Board(stage, !!car.open)
      standings = null
      hud.canLeave(false)
      hud.message('your runs are off the boards', '', 3)
    } catch (e) {
      hud.message(explain(e), 'bad', 4)
    }
  }

  /** Friends. Everything about it is fetched when somebody asks for it. */
  let league: LeaguePanel | null = null
  const openLeague = async (code: string | null = null) => {
    try {
      const { LeaguePanel } = await import('./ui/league-panel.ts')
      league ??= new LeaguePanel(hud.root, leagues, code, leagueUrl, () => {
        wallet.setName(leagues.name)
        hud.canLeave(true)
        if (leagues.list.length === 1) void sendBests()
      }, (what) => pulse.did(what))
      league.open()
    } catch {
      hud.message('the league needs a connection the first time', 'bad', 4)
    }
  }
  /** Bests from before joining go on the league's roads, one per road, without points. */
  const sendBests = async () => {
    for (const s of allStages) {
      const [first] = Object.keys(cars).flatMap((id) => { const r = bestRun(s, id); return r ? [{ id, value: r.score === undefined ? r.ticks : -r.score }] : [] }).sort((a, b) => a.value - b.value)
      const trace = first && loadGhost(s, first.id)?.trace
      if (trace?.physics === game.physics) await leagues.drove(boardOf(s), trace, true)
    }
    if (league?.isOpen) void leagues.refresh().catch(() => {})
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
  /** The room is fetched and built the first time somebody goes in. Without it the car stays on the road. */
  let room: Promise<GarageRoom> | null = null
  let inGarage = false
  const enter = async (on: boolean) => {
    inGarage = on
    if (!on) return view.indoors(null)
    try {
      room ??= import('./render/garage-room.ts').then((m) => new m.GarageRoom(view.renderer))
      const at = await room
      if (inGarage) view.indoors(at)
    } catch (e) {
      room = null
      console.warn(e)
    }
  }
  const play = (c: Choice) => {
    audio.unlock()
    const sky = changeable.includes(c.place) ? c.weather : null
    audio.silence()
    if (c.place === place && mineAt(c.car, stage) === car && paintOf(car.id) === paint && sameRims(rimsFor(car.id, wallet), rims) && (sky ?? 'dry') === (weather ?? 'dry') && !!stage.night === built) {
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

  /** Where the run just driven stands, if it is the one on the board. */
  let rank: string | null = null
  let clip: ClipPanel | null = null
  let clipping = false
  /** Everything about it is loaded here and not before: most runs are never filmed. */
  const exportClip = async () => {
    const trace = race.soFar()
    if (!trace || clipping) return
    clipping = true
    pulse.did('clip')
    const [held, over] = [paused, race.phase === 'finished']
    if (held) hud.toggleSettings(false)
    else setPaused(true, false)
    const done = () => {
      clip = null
      clipping = false
      if (held) hud.toggleSettings(true)
      else setPaused(false)
    }
    const points = race.terrain ? race.drift?.points : race.points
    const result = !over || stage.cruise ? null : formatRun({ ticks: race.clock, ...(points !== undefined && { score: Math.floor(points) }) })
    const mode = `${target ? 'challenge, ' : ''}${stage.name}${day ? `, ${prettyDay(day)}` : weather && weather !== 'dry' ? `, ${weather}` : ''}`
    const name = ['looseapex', place, day ?? (weather === 'dry' ? '' : weather), result ?? (stage.cruise ? 'drive' : 'so far')].filter(Boolean).join('-').replace(/:/g, '.').replace(/,/g, '').replace(/ /g, '-')
    try {
      const { ClipPanel } = await import('./clip/panel.ts')
      clip = new ClipPanel(hud.root, {
        stage, car, paint: paint.color, rims, look: settings.look, trace, like: race, pick: 'best', camera: 'chase', slow: false, clean: true,
        voice: voiceFor(car.id), raining: !!stage.cruise && settings.cruise.rain, lamps: view.lamps,
        labels: { mode, car: car.name, result, dare: stage.cruise ? 'no clock, just road' : result ? 'can you beat it?' : 'come and drive it',
          // Asked for as the card is drawn: the server may still be driving the run when the filming starts.
          get rank() { return over && race.best?.trace && race.best.trace === race.last ? rank : null } },
      }, name, done)
    } catch (e) {
      console.warn(e)
      done()
      hud.message('the clip needs a connection the first time', 'bad', 4)
    }
  }

  let chosen = settings.quality
  let look = settings.look
  const hud = new Hud(race, settings, info(), {
    home: goHome,
    camera: toggleCamera,
    share: () => void share(),
    clip: () => void exportClip(),
    toggleBoard: () => void toggleBoard(),
    since(w) {
      week = w
      void loadBoard()
    },
    world(on) {
      everyone = week = on
      void loadBoard()
    },
    list(text) {
      const id = listIn(text)
      if (!id) return hud.listNote('That link has no playlist in it.')
      settings.cruise.list = id
      saveSettings(settings)
      hud.listNote('Playing. The buttons are in the corner.')
      radio.play(id)
    },
    playBoard: () => home && play(home.choice),
    shareBoard: () => void shareBoard(),
    post: (name, card) => {
      // From the result it is this road's board, whatever was looked at before.
      if (card) at = here
      void post(name, card).then((ok) => { if (ok && card) void standing(false) })
    },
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
      tuneIn()
      if (s.manual !== pad.manual) {
        gears()
        if (race.phase === 'racing') hud.message(s.manual ? 'you change gear from here' : 'automatic from the next run', '', 3)
      }
      if (s.quality !== chosen) quality.set((chosen = s.quality))
      if (!s.counted) forgetVisit()
      if (s.look !== look) view.setLook((look = s.look))
      saveSettings(s)
    },
  })

  const account = new Account()
  let leaving = false
  const profile = new Profile(hud.profile, account, {
    named() {
      // What is in memory is somebody else's by now: it must not be written down again.
      if (leaving) return
      wallet.setName(loadPlayer()?.name ?? '')
      hud.canLeave(!!loadPlayer())
      home?.named()
    },
    // Wallet, garage and boards all begin again with somebody else's.
    did: (what) => pulse.did(what),
    reload() {
      leaving = true
      location.reload()
    },
  })
  /** Other devices first, then what is new here. Nobody waits for it. */
  const keepUp = async () => {
    if (!account.on) return
    try {
      // In the menu what came in is shown at once; on the road it can wait for the next page.
      if ((await account.fetch()) && home && !home.busy) return location.reload()
      await account.sync()
    } catch (e) {
      // Taken off the boards from another device: a guest again, with everything still here.
      if ((e as Error).message === 'nobody') {
        account.lost()
        profile.draw()
      }
    }
  }
  void keepUp()
  addEventListener('pagehide', () => void account.sync().catch(() => {}))

  const radio = new Radio(hud.root, settings, () => saveSettings(settings))
  radio.say = (text) => hud.listNote(text)
  radio.onChange = () => tuneIn()

  cruise = stage.cruise && race.terrain
    ? new Cruise(race, view, audio, hud, settings, !!stage.night, radio, {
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
        save() {
          tuneIn()
          saveSettings(settings)
        },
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
    if (clipping) return code === 'Escape' ? clip?.close() : undefined
    if (league?.isOpen) return code === 'Escape' ? void league.close() : undefined
    useDevice('keyboard')
    if (home && hud.boardOpen) {
      if (code === 'Escape' || code === 'KeyL') hud.openBoard(false)
    } else if (home && !paused) {
      if (code === 'KeyL') lookAt(home.choice)
      else if (code === 'Enter' || code === 'Space') {
        // A button with the focus gets the key itself.
        if (!document.activeElement?.closest('.home, .shop, .wallet')) play(home.choice)
      } else if (code === 'ArrowRight' || code === 'KeyT') home.turnPlace(1)
      else if (code === 'ArrowLeft') home.turnPlace(-1)
      else if (code === 'ArrowDown') home.turnTab(1)
      else if (code === 'ArrowUp') home.turnTab(-1)
      else if (code === 'KeyV') home.turnCar(1)
      else if (code === 'Escape' && !home.closePanels()) setPaused(true)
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
    if (clipping) return action === 'respawn' || action === 'settings' ? clip?.close() : undefined
    if (league?.isOpen) return action === 'respawn' || action === 'settings' ? void league.close() : undefined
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
  const feel = new Feel(race, view, audio, {
    rumble: (strength, ms) => pad.rumble(strength, ms),
    buzz: (ms) => { if (device === 'touch') navigator.vibrate?.(ms) },
    say: (text, tone, seconds) => hud.message(text, tone, seconds),
  })
  let up: Promise<boolean> | undefined
  race.onEvent = (e) => {
    meter.on(e)
    hud.setPhase(race.phase)
    feel.on(e)
    arcade?.on(e)
    switch (e.type) {
      case 'reset':
        rank = null
        hud.earning(0)
        if (cruise) {
          cruise.wake()
          clearTimeout(hintsTimer)
          hintsTimer = window.setTimeout(() => document.body.classList.add('hints-off'), 12_000)
        }
        hud.message('', '', 0)
        break
      case 'beat':
        hud.count(String(e.left))
        break
      case 'go':
        hud.count('go')
        clearTimeout(hintsTimer)
        // Controls stay up for the first stretch of road, then get out of the way.
        hintsTimer = window.setTimeout(() => document.body.classList.add('hints-off'), 6000)
        break
      case 'gate':
        hud.gate(e.delta, e.ticks, e.index)
        break
      case 'lap':
        hud.message('go', 'good', 0.8)
        break
      case 'void':
        hud.message(device === 'keyboard' ? 'lap not valid, a corner was cut. R for a new one' : 'lap not valid, a corner was cut', 'bad', 4)
        break
      case 'missed':
        if (race.terrain?.circuit) hud.message(device === 'keyboard' ? 'lap not valid, C to go back' : 'lap not valid, go back to the last corner', 'bad', 4)
        else hud.message(device === 'keyboard' ? 'missed the gate, C to go back' : 'missed the gate, go back', 'bad', 4)
        break
      case 'crash':
        pulse.crash()
        break
      case 'respawn':
        pulse.respawn()
        hud.message(`${race.drift ? '−' : '+'}${game.respawnPenalty} seconds`, 'bad')
        break
      case 'zone':
        hud.message(`${e.clean ? 'full circle' : 'ring closed'} +${e.bonus.toLocaleString('en-GB')}`, 'good', 1.6)
        break
      case 'dropped':
        hud.message(`x${e.multiplier} lost`, 'bad', 0.9)
        break
      case 'finish':
        pulse.finish(e.ticks, e.score)
        up = undefined
        bank()
        if (e.best && race.best) saveGhost(stage, keyOf(car), race.best)
        // At once, whatever the player does next.
        if (e.best) up = postBest()
        if (arcade) {
          arcade.after((summary) => {
            hud.finish(e, notes(!!race.terrain || race.distance >= rush.counts), summary)
            if (e.best) feel.fanfare(true)
            void standing(e.best, up)
          })
          break
        }
        hud.finish(e, [...(race.terrain?.circuit ? [hud.sectors(race.splits, e.ticks)] : []), ...notes(true)])
        // On the day itself, or it does not count.
        if (target && day && running && meets(stage, e)) {
          if (loadDares()[day] === undefined) pulse.did('dare-met')
          saveDare(day, e.score ?? e.ticks)
        }
        void standing(e.best, up)
        feel.fanfare(e.best)
        break
    }
  }
  arcade = race.terrain ? null : new Arcade(race, audio, hud)
  tune = race.terrain ? new Tune(audio, race, mode) : null
  /** One music at a time: theirs, or else ours. */
  function tuneIn() {
    const level = radio.on || (cruise && settings.cruise.own) ? 0 : settings.tune
    if (arcade) arcade.music = level
    if (tune) tune.level = level
  }
  tuneIn()
  hud.setPhase('waiting')
  hud.canLeave(!!loadPlayer())

  /** Something the last run has just made affordable: what this player saves for, or else a paint. */
  let enough = ''
  /** Points for the run just finished: into the wallet, whatever it was. */
  const bank = () => {
    enough = ''
    if (!meter.done || !sumOf(meter.done)) return
    const before = wallet.balance
    wallet.earn(meter.done, `${place}, ${car.name.replace('the ', '')}`)
    const day = collect(wallet)
    if (day) pulse.did('daily')
    const next = following()
    const daily = day ? `Day ${day.day} of 7: +${day.points} AP${day.coat ? ` and ${day.coat} rims, for good` : ''}. Tomorrow: ${next.points} AP${next.coat ? ` and ${next.coat} rims` : ''}` : ''
    hud.banked(meter.done, wallet.balance, daily)
    const reached = (i: Item | null | undefined) => !!i && i.price > before && i.price <= wallet.balance
    const goal = savingFor(wallet)
    const found = reached(goal) ? goal : catalogue.find((i) => i.type === 'paint' && !wallet.owns(i.id) && reached(i))
    enough = found ? `enough points for ${found.type === 'paint' ? `a new paint: ${found.name}` : found.name}, in the garage` : goal && goal.price > wallet.balance ? `${(goal.price - wallet.balance).toLocaleString('en-GB')} AP to go for ${goal.name}` : ''
    void account.sync().catch(() => {})
    if (race.last) void leagues.drove(here.board.id, race.last).then((now) => now !== null && hud.counted(now))
  }
  /** What the run has earned. */
  const news = () => {
    const fresh = newPaints(arcade?.feats.done.size ?? new Feats().done.size, longestStreak(loadDays()))
    return [...(fresh.length ? [`new paint: ${fresh.join(', ')}`] : []), ...(enough ? [enough] : [])]
  }
  /** What a run was besides its result. counts: long enough to be a day of driving. */
  const notes = (counts: boolean) => {
    if (counts) saveToday()
    const n = streak(loadDays())
    return [...news(), ...(!counts && loadDays()[today()] === undefined ? ['drive 1 km and today counts for your streak'] : n > 1 ? [`${n} days in a row`] : []), ...(running && isEveryday(place) ? [left(place)] : [])]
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
  const afterStep = () => {
    const v = race.vehicle
    feel.step()
    meter.step()
    // Five times a second is as often as anybody reads it.
    if (race.clock % 12 === 0 && race.phase === 'racing') hud.earning(meter.sofar)
    if (!race.terrain) return arcade!.step()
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
    feel.frame(elapsed / 1000)
    arcade?.frame(elapsed / 1000)
    tune?.frame(elapsed / 1000)
    cruise?.frame(elapsed / 1000)
    // Below 12 fps the game slows down rather than changing how the car behaves.
    acc += Math.min(elapsed / 1000, 5 * STEP) * feel.pace
    while (acc >= STEP) {
      if (settings.manual) race.byHands()
      const controls = readControls(padState)
      race.step(cruise ? cruise.foot(controls) : controls)
      afterStep()
      acc -= STEP
    }
    view.render(Math.min(elapsed / 1000, 0.1) * feel.pace, acc / STEP)
    if (audio.engine) audio.engine.inside = view.inside
    audio.update(race.vehicle, !home)
    hud.update(ghostIndex())
  })
  touch.boosts = !race.terrain
  if (touch.boosts) for (const [pad, name] of [['gas', 'boost'], ['brake', 'brake']]) touch.root.querySelector(`[data-pad=${pad}]`)!.textContent = name
  if (atHome) {
    document.body.classList.add('home-open')
    home = new Home(hud.root, { place, car: own, weather: weather ?? 'dry' }, settings, wallet, { play, board: lookAt, world: (c) => lookAt(c, true), me() {
      setPaused(true)
      hud.openPane('Profile')
    }, league: () => void openLeague(), car: (cfg, paint, rims) => view.preview(cfg, paint, rims), beside: (on) => (view.beside = on), indoors: (on) => void enter(on), hear: (cfg) => {
      audio.change(engineOf(cfg), voiceFor(cfg.id))
      audio.demo(cfg)
    }, hush: () => {
      audio.silence()
      audio.change(engineOf(car), voiceFor(car.id))
    }, change: () => saveSettings(settings), did: (what) => pulse.did(what), picked: (what, id) => pulse.picked(what, id), trouble: () => hud.message('the garage needs a connection the first time', 'bad', 4) })
    view.show = true
    if (invited) {
      // Read once: a reload is not another invitation.
      history.replaceState(null, '', homeUrl())
      void openLeague(invited)
    }
  } else if (cruise) {
    startsNow()
    cruise.openTape()
  }
  else if (lookAtBoard) {
    const tuned = lookAtBoard === 'tuned' && !stage.endless
    if (tuned !== !!car.open) at = { ...here, board: new Board(stage, tuned) }
    void loadBoard()
  }
  else if (startsNow()) restart()
  boot.remove()

  // A handle for the console and for the automated browser checks in tools/.
  Object.assign(window, { looseapex: { race, view, quality, audio, settings, cruise, wallet, meter, leagues } })
}

start().catch((error: unknown) => {
  console.error(error)
  const gl = document.createElement('canvas').getContext('webgl2')
  boot.innerHTML = `<p>${gl ? 'Something failed while loading. Reload the page to try again.' : 'This browser has WebGL 2 turned off or missing. Update it, or turn on hardware acceleration, and reload.'}</p>`
})
