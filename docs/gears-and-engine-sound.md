# optional gears and realistic engine sound

owner request 2026-12-26: add gear shifting, optional, because his steering wheel has paddles. with it must come per-engine sound, as realistic as possible. researched before writing this spec.

## this is the differentiator

owner decision 2026-12-26: engine sound is looseapex's signature against every other browser driving game. other browser games sound like lawnmowers or midi; looseapex must sound like real engines, and beautiful ones. this outranks new modes and new cars. treat sound design as a headline feature: it goes in the readme, the marketing hooks ("close your eyes, which car is this?"), and every release note. tuning time is budgeted like physics time: iterate per car against reference recordings the owner approves, in small passes, and never ship a car whose voice is generic.

beautiful, not just realistic: warm low end, clean top, no harsh digital fizz, musical exhaust note under load, quiet dignity at cruise. owner ear note 2026-12-26: pitch-shifted loops carry a vacuum-cleaner whine that grates ("tienen un pitido como de aspiradora, eso es lo que me chirria"). kill it: more loops closer in rpm so pitch shifts stay small, lowpass that tracks rpm, cut the 3.5-9 khz whistle band, warm saturation. no car ships with audible whine. the xv at steady speed should be almost silent, then growl honestly when floored. the coupe should sing near redline. the boxer should burble at idle like it means it.

## gears

- **optional, default automatic.** settings toggle: automatic / manual. automatic behaves exactly as today, no regression, leaderboards unaffected.
- manual: paddles (wheel, see wheel-support spec), keyboard (q/e or shift/ctrl), gamepad bumpers, on-screen buttons on touch. reverse and neutral included.
- per-car gearbox character: crossover cvt-like smooth steps or 6-speed, hatch humble 5-speed long gears, coupe close-ratio, boxer rally sequential fast shifts, truck long gears, bike sequential with quickshifter feel. ratios defined per car in data, not code.
- physics: rpm from wheel speed x gear ratio x final drive; torque curve per engine; shift time with torque cut (sequential shorter than h-pattern); rev limiter bounce; engine braking on downshift; clutch slip on launch. wrong gear must matter: bogging down low, limiter up high.
- hud: gear indicator + rpm bar, shift light near redline, only in manual (or always, subtle).

## engine sound: what is realistic in a browser

three routes exist. procedural synthesis was prototyped by muse on 2026-12-26 and the owner rejected it twice: "que falso suena por dios", then worse. a crude pulse model sounds like a toy; do not ship pure synthesis as the engine voice. **the route is sample-based, like gran turismo and forza**: short steady-rpm loops of real engines, crossfaded and pitch-shifted by rpm, separate on-load and off-load layers, intake + exhaust perspectives. loops every ~500 rpm so pitch never stretches far. procedural layers only around the samples: turbo whistle, pops, tyre, wind, shift cuts.

owner approved this route on 2026-12-26 after hearing a simulation built from a cc0 wrx recording with a 1st-2nd-3rd gear run ("me gusta, me gusta mucho la verdad"). youtube rips are out: copyright on publish. sources, in order of preference:
1. cc0 libraries (freesound cc0 boxer/wrx recordings exist) for every car, licence checked per file and recorded in docs. owner will not record his own cars ("no voy a grabar nada que pereza", 2026-12-26) — do not ask again.
2. paid game-audio libraries only if a voice cannot be found free; owner approves any spend.

candidate cc0 sources found 2026-12-26 (verify licence on the freesound page before shipping, previews used for owner simulations): boxer/wrx freesound 273334 (owner approved), crossover flat-4 forester 397351, coupe revving 535041, truck diesel 386790, bike/atv 419091. hatch still to source: small humble inline engine, same method. owner instruction: use things that already exist, make every car as realistic as the approved boxer simulation.

budget: ogg/opus loops, a few seconds each, target under 300 kb per car, lazy-loaded per selected car so first load stays light.

### spec

- audioworklet synth, inputs per frame: rpm, load/throttle, overrun, limiter cut, gear shift event. smoothed rpm/load to avoid clicks.
- per-engine definition table: cylinders, firing order/angles (boxer uneven pulse, inline-4 even, v8 cross-plane burble if added later, single-cylinder bike thump), idle, redline, exhaust pipe lengths per bank, muffler cutoff, intake noise level, turbo yes/no with spool and blow-off, crackle amount.
- current roster mapped: crossover = flat-4 na quiet (his xv, honest and soft, louder only with load), hatch = small inline-3/4 humble, coupe = high-rev inline-4 na screamer, boxer = turbo flat-4 with wastegate chatter, truck = big low-rev with turbo whistle, bike = single/twin thump.
- shift sounds: torque cut blip on upshift, rev-match blip on downshift, gear-lash clunk subtle, sequential whine optional per car.
- layers around it: tyre scrub by slip, surface noise (gravel/snow/tarmac), wind by speed, crash thud. keep each cheap and toggleable.
- cabin vs exterior blend by camera; first person more intake, chase more exhaust.
- volume settings: master, engine, effects. mute when tab hidden. start on first user gesture (autoplay policy).

## acceptance criteria

- manual mode: paddles shift, rpm drops on upshift and jumps on downshift, limiter bounces, engine braking slows the car, automatic mode unchanged.
- blind test: owner can tell crossover, coupe, boxer and bike apart by ear with screen covered; xv sounds like a quiet flat-4, not a race car.
- signature test: a 10-second clip with no visuals is recognisable as looseapex and shareable as marketing; if it could be any browser game, it is not done.
- audio budget: under 300 kb per car, lazy-loaded; fps budgets unchanged; determinism of physics/leaderboards untouched (audio reads state, never writes it). owner ear is the final gate: he rejected two procedural prototypes on 2026-12-26, so iterate in small audible passes he approves.
