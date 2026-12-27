# cruise mode — road therapy

Owner request, 26 dec 2026: "ojalá la gente sienta una sensación de
tranquilidad con looseapex, que se pongan su playlist favorita y que puedan
tener esto" — reference: a sim-racing reel built around the 7,000 rpm quote
("where everything fades... road therapy"), calm music, an empty forest loop at
pace, nobody racing anybody.

The feeling is the feature. looseapex already has speed, daily stages,
leaderboards and police. It has no mode whose only job is calm. This PR adds
one, and makes "put your favourite playlist on" a first-class part of it.

## the mode

- **cruise**: endless scenic road, no timer, no score, no police, no fail
  state, no leaderboard. you cannot lose. closing the tab is the only end.
- roads: reuse existing stages as loops or endless corridors — coast and
  mountain pass first, forest second. light traffic at most, and only cars
  going your way at cruise pace; no oncoming pressure, no honking.
- time of day: golden hour and blue-hour/night variants. headlights on at
  night, dashboard glow, no harsh midday.
- weather: clear or soft rain (rain on the windshield, wipers optional,
  grip unchanged — this mode never punishes).
- camera: lower, slower, slight lag and roll so the car feels like it
  floats; first person fully supported (this is where first person shines).
- hud: fades out completely after a few seconds without input changes.
  speedometer returns on any key press, then fades again. no minimap, no
  position, no ghost.
- engine sound (builds on PR #6): warm and low at cruise, the differentiator
  turned down, not off. a "quiet car" slider that ducks engine/tyre/wind so
  music sits on top.
- small touches, cheap: turn signals, hazards, headlight toggle, horn
  (soft), photo pause. nothing that needs new systems.

## your playlist, honestly

Streaming services cannot be embedded as free in-game playback: spotify and
apple music playback inside a third-party web page needs their sdks, user
auth and premium accounts, and drm blocks the rest. do not promise it.
three routes that actually work, in order:

1. **bring your own music (v1, zero cost)**: the mode opens with one line —
   "pon tu playlist favorita" — and the quiet-car slider. the player plays
   music in their own app/tab; looseapex ducks itself under it. works today,
   every service, no accounts, no bundle cost. this is the main route.
2. **youtube playlist link (v1 if cheap)**: paste a youtube playlist url,
   looseapex embeds the official player as a small radio widget (minimised,
   play/pause/next). caveats to state in ui: ads may play, some videos block
   embedding and get skipped. only if it stays a thin iframe wrapper — no
   youtube api key, no account.
3. **local audio files (later)**: drag mp3/flac files onto the game, it
   plays them as the radio. files never leave the device. nice, but only
   after 1 and 2 prove people cruise.

a built-in cc0 lofi/ambient radio is explicitly not the point: the owner's
words are "su playlist favorita" — their music, not ours.

## acceptance criteria

- a player can drive 10 minutes in cruise with no timer, score, police,
  fail state or leaderboard anywhere on screen; hud fully faded.
- route 1 works end to end: opening line, quiet-car slider, engine sound
  ducked under external music without going silent or harsh.
- if route 2 ships: pasting a public youtube playlist url plays it in the
  radio widget, embed-blocked videos skip cleanly, closing the widget
  stops audio. if it cannot stay thin, ship route 1 only and say so.
- optimisation, non-negotiable: no new engines, reuse existing stages and
  raycast core; bundle and low-end fps budgets hold; determinism for
  ghosts/leaderboards untouched (cruise records nothing).
- the blind test still holds: 10 seconds of cruise audio — quiet engine,
  road, rain if on — recognisable as looseapex.

## as built (v4.5)

- three closed loops of 3.4 to 4.2 km (`src/config/cruises.ts`), new lines on the terrain, props and looks the stages already have. a loop is what makes it endless without a seam. a cruise is a stage with `cruise: true`: the rules, the recorder and the boards never see it
- nobody else is on the road. light traffic would have needed other cars on roads that climb and bend, which the highway's flat world does not have
- one night, somewhere between blue hour and moonlight. the lamps are one light without a shadow. 60 fps at a sixth of the speed of our processor
- rain is only to look at and to hear, so it is a switch and not another road
- steering and the pedals do not wake the screen. otherwise a keyboard would never let it sleep
- X holds the speed, which nobody asked for: ten minutes with a finger on the gas is not therapy
- route 2 shipped: a frame of youtube's own player and a few messages, no key, no account, nothing loaded before someone pastes a list. their rules want the player in sight, so it stays when the rest fades. a video that may not play here is skipped, a list with nothing to play closes and says so. checked with a real list
- turn signals and hazards were left out: no car has lamps for them

## marketing note

this is also a reel format: "pon tu playlist y maneja" — golden-hour coast,
hud gone, their song over a warm engine. half the comments will name the
song they would drive to; those comments are next week's reels.
