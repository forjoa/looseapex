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
