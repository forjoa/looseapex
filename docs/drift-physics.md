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
