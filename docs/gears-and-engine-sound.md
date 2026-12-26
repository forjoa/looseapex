# optional gears and realistic engine sound

owner request 2026-12-26: add gear shifting, optional, because his steering wheel has paddles. with it must come per-engine sound, as realistic as possible. researched before writing this spec.

## this is the differentiator

owner decision 2026-12-26: engine sound is looseapex's signature against every other browser driving game. other browser games sound like lawnmowers or midi; looseapex must sound like real engines, and beautiful ones. this outranks new modes and new cars. treat sound design as a headline feature: it goes in the readme, the marketing hooks ("close your eyes, which car is this?"), and every release note. tuning time is budgeted like physics time: iterate per car against reference recordings the owner approves, in small passes, and never ship a car whose voice is generic.

beautiful, not just realistic: warm low end, clean top, no harsh digital fizz, musical exhaust note under load, quiet dignity at cruise. the xv at steady speed should be almost silent, then growl honestly when floored. the coupe should sing near redline. the boxer should burble at idle like it means it.

## gears

- **optional, default automatic.** settings toggle: automatic / manual. automatic behaves exactly as today, no regression, leaderboards unaffected.
- manual: paddles (wheel, see wheel-support spec), keyboard (q/e or shift/ctrl), gamepad bumpers, on-screen buttons on touch. reverse and neutral included.
- per-car gearbox character: crossover cvt-like smooth steps or 6-speed, hatch humble 5-speed long gears, coupe close-ratio, boxer rally sequential fast shifts, truck long gears, bike sequential with quickshifter feel. ratios defined per car in data, not code.
- physics: rpm from wheel speed x gear ratio x final drive; torque curve per engine; shift time with torque cut (sequential shorter than h-pattern); rev limiter bounce; engine braking on downshift; clutch slip on launch. wrong gear must matter: bogging down low, limiter up high.
- hud: gear indicator + rpm bar, shift light near redline, only in manual (or always, subtle).

## engine sound: what is realistic in a browser

three routes exist. samples of real engines sound best per byte but need licensed recordings per car, add megabytes, and pitch-stretched loops turn into lawnmowers outside a narrow rpm band. granular synthesis from recorded ramps is what big studios use, too heavy here. **procedural physical synthesis in an audioworklet is the right route for looseapex**: zero audio files, continuous response to rpm and load, each engine defined by a few dozen numbers. proven in browser projects: per-cylinder firing events at real crank angles, exhaust pipe as feedback delay line (waveguide), muffler lowpass, saturation under load, turbo spool/blow-off, overrun pops, rev limiter ignition cut.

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
- no audio files added; bundle growth only code; audio worklet cpu negligible on low-end; fps budgets unchanged; determinism of physics/leaderboards untouched (audio reads state, never writes it).
