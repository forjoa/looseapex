# cinematic cameras — shots, not just chase cam

Owner, 27 dec 2026, after the first exported clip: "necesitamos
tomas cinemáticas" — we need cinematic shots. The export clip
(PR #13) films from behind the car; marketing at competitor quality
needs camera language: the pass-by, the low tracking shot, the
drone reveal. Deterministic replay makes this cheap: same inputs,
any camera, re-rendered at maximum quality.

## spec

- export clip gains a camera choice, applied to the same run:
  - chase (current default) and first person (exists)
  - trackside pass-by: fixed cameras at corners/straights, car
    enters frame, passes loud, exits; cuts between cameras like a
    rally broadcast. engine audio doppler follows the pass.
  - low tracking: camera low beside the car, wheels and suspension
    working, background streaking.
  - drone/orbit: high sweeping shot for stages, coast and cruise;
    slow orbit at the start/finish and on jumps.
  - cinematic auto: the game edits itself — mix of the above by
    moment (launch, drift, jump, near miss, finish), 2-4s shots,
    no shot repeated back to back.
- slow motion toggle for the best moment (drift/jump/near miss):
  render at higher frame rate, play at 0.5x, engine pitch follows.
- all cameras respect portrait 9:16 framing first; landscape export
  only if it comes free from the same code.
- audio: engine positioned per camera (pass-by doppler, low tracking
  close and raw, drone distant and wide). no music baked in.
- zero gameplay cost: cameras live in the export path only,
  lazy-loaded with it; determinism and leaderboards untouched.

## acceptance criteria

- from one finished run, export the same 15 seconds as chase,
  trackside and cinematic auto; all 1080x1920, 30 fps minimum,
  pixel-identical car path, only the camera differs.
- trackside pass-by sells speed and sound with no hud needed.
- optimisation budgets hold; simplify shot logic before adding
  systems. no new engines.

## as built (v4.10)

- six cameras under the video: from behind, driver's seat, cinematic, roadside, low, drone. picking one films the run again. slow motion is a switch that only shows when there was a slide, a jump or a near miss
- the acceptance check is `node tools/clip.mjs url out cameras`: the same fifteen seconds with each of them, and a number that proves the car took the same path

what differs from the spec, and why:

- **no drone over the highway.** lamps, signs, bridges and tunnels are in the way, and the road only exists around the car. cinematic does without it there
- **the clock and the speed are left out** of the new cameras: a broadcast does not have them, and the spec wants the pass to work without. the watermark and the end card stay
- **the camera may leave its kind.** when hills or trees hide the car from every place it could stand, roadside becomes low for one shot and the other way round. cinematic falls back to the one behind
- **a shot can be shorter than two seconds** when the car was put back on the road: the picture has to cut there
- **from behind stays the default**: it is what the driver saw, and it films first and fastest
- **slow motion takes 1.6 seconds more**, so a road that fills the whole minute starts that much later
- **no landscape.** it did not come free: framing, distances and the end card are all made for 9:16
