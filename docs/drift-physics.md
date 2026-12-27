# drift physics — player feedback, álvaro and diana

Real player feedback, 27 dec 2026, from álvaro (whose sandero is in the
game) and diana, after playing the shipped build. this outranks theory:
they are exactly the friends-hooked audience looseapex lives on.
reference reel from the owner the same morning: wrc 8, i20 r5 — weight
transfer you can see, rotation on the handbrake, surface read through
how the car moves. that is the bar.

## what they said (translated, verbatim in spirit)

1. **drift bowl**: "drifting is hard to control. when you go to drift the
   car does not rotate, it keeps going straight while sliding slightly
   sideways, so you cannot stay inside the circle to score points."
2. **every other mode**: "drifting is crap. you cannot drift properly or
   control the drift." and the killer line: "it is faster not to drift
   than to drift, you lose time drifting."
3. **motorbike**: still the same; in third person, the lean animation
   should move to the side more slowly.
4. diana asks whether her red car was removed — she is not sure which
   one. audit the garage: if a red car/paint existed and vanished in an
   update, restore it; if it never existed, add a red paint option so
   the answer is yes-it-is-there. players noticing a missing car is a
   retention bug, not a detail.

## diagnosis to verify in code

the bowl symptom — sliding sideways without rotating — is classic
understeer-by-grip-model: lateral grip kills yaw before the car rotates,
or handbrake locks rears without transferring weight, so the car ploughs
straight with slip angle but no rotation. check, in order:

- rear lateral grip vs front during handbrake and throttle-on: the rear
  must break loose progressively and let yaw build.
- yaw damping: too much makes the car refuse to rotate and refuse to
  hold a slide; too little makes it spin. tune per car, rally-soft
  (PR #2), never with steering assist (PR #8 — the catch is manual).
- weight transfer: braking/lift must load the front and lighten the rear
  visibly (dive, roll) so rotation starts with the body, wrc-style.
- throttle in slide: power must sustain and steer the drift (more
  throttle, more angle and drive out), not straighten the car or spin it.
- surface split: dirt/snow break loose earlier and recover slower than
  asphalt; the bowl surface must allow holding a circle at steady angle.

## targets

- **bowl**: a competent player can hold a continuous drift inside the
  scoring circle for a full lap, modulating with throttle and
  countersteer. points must be earnable by the people who asked.
- **stages/highway**: drifting a hairpin is at least as fast as gripping
  it on loose surfaces, and controllable enough that choosing to drift
  is a style decision, not a time penalty. on asphalt, grip can stay
  king — but a provoked slide must still be catchable and fun.
- **motorbike**: third-person lean animation eases in more slowly and
  matches the bike's actual lean (PR #1), no snap-to-angle.
- every car keeps its character: sandero humble and forgiving, coupe
  eager to rotate, crossover stable but willing, truck heavy and slow
  to change direction.

## acceptance criteria

- bowl test: hold the circle drifting for one full lap on keyboard and
  on wheel; if the test driver cannot, it is not done.
- hairpin test: on dirt and snow, drift line time within 2% of grip
  line or faster; on asphalt, slide recoverable without spin at
  reasonable entry speed.
- no steering assist reintroduced to fake control (PR #8 stands);
  control comes from grip model, yaw damping and weight transfer.
- optimisation unchanged: parameter and model tuning on the existing
  raycast core, no new systems; bundle/fps budgets hold; changelog note
  if leaderboard times shift, determinism intact.
- reply-to-álvaro note in the PR: what changed for each of their four
  points, in plain words, so the owner can paste it into whatsapp.
  marketing pillar 1: you asked, we built it.

## reply to álvaro (v4.0, ready to paste)

> álvaro, you were right on all four:
>
> 1. the bowl: the car didn't turn because the game was holding the slide for you, and badly. i threw that out and wrote the tyres again. tap the handbrake and it comes round; gas opens the slide, lifting closes it, and you catch it with the steering. a full lap inside the circle works, on keyboard too.
> 2. drifting was slower than not drifting. on dirt and snow a drifted hairpin now takes about the same as a clean one, in some cars less. on asphalt grip still wins by a little, like in real life.
> 3. the bike leans over more slowly, with its real lean, no snap.
> 4. diana's red car: she didn't dream it. the crossover was red until the 25th of december and came out white. the red is back, free, under paints: "original red".
>
> also gone: every bit of help with the steering, highway included. the car goes where you point it. tell me what still feels wrong.

## second round (v4.7)

owner, same evening: "ahora se frena muchísimo, no podemos tener un punto medio?" measured at 80 km/h, handbrake to 25 degrees and then held at about 35 on the gas for three seconds, on asphalt:

| | v3.4 | v4.0 | v4.7 |
|---|---|---|---|
| throwing it, crossover | 80 to 76 | 80 to 58 | 80 to 58 |
| after three seconds, crossover | 72 | 40 | 61 |
| after three seconds, hatch | 90 | 36 | 58 |

v3 held the slide for the driver at 22 degrees and charged nothing for it. v4.0 gave it back to the driver, but tyres at 40 degrees are a brake. now part of that comes back as speed. it never turns the car, and never gives more than the tyres have just taken.
