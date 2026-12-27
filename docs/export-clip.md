# export clip — one tap to a vertical video of your run

Owner decision, 27 dec 2026: marketing content is only real gameplay
video at maximum quality, never screenshots or cards. Recording the
screen from outside is friction for players and impossible to automate
at quality from a weak machine. The game itself must export the clip.
This is also the growth loop: every player becomes a content source,
faster than any competitor posting their own gameplay.

## spec

- a visible "export clip" / share-video button on the result screen
  and in pause, in every mode (stages, highway, rush, daily, bowl,
  circuits, cruise, bike).
- records the run deterministically: reuse the ghost/replay pipeline
  (inputs + seed) so export re-renders the exact run, it does not
  screen-record. player can export after finishing, not only live.
- output: vertical 9:16, 1080x1920, 30 fps minimum (60 where the
  device sustains it), H.264 MP4 where supported, WebM fallback.
  maximum quality the device can render offline; render may take
  longer than real time, show progress, never drop frames silently.
- framing: chase camera reframed for portrait (car lower-third, road
  ahead visible), HUD minimal: speed, mode name, time/score.
  optional first-person variant if cheap.
- audio: engine sound mixed in (PR #6 recordings), no music track
  baked in (players add trending audio on the platform).
- branding burned in, tasteful: small "looseapex" watermark and the
  play URL in the last second end-card with the result (time/score,
  rank if any) and a challenge line. end-card must not cover gameplay.
- share sheet on mobile (Web Share API with file), download on
  desktop. file named looseapex-<mode>-<time>.mp4.
- length: full run capped at 60s; for endless modes, last 30s or
  best segment (highest score density) with the choice shown plainly.

## acceptance criteria

- from result screen to a saved/shared vertical video in at most
  three taps, on a mid phone and a weak laptop.
- exported clip is pixel-identical gameplay to the run (determinism
  intact), 1080x1920, no letterbox bars, no screenshot-quality
  shortcuts, no dropped-frame stutter at 30 fps.
- optimisation budgets hold: export code lazy-loaded, zero cost
  during gameplay, no new engines or heavy dependencies; simplify
  the encoder path before raising requirements.
- works without an account; nothing uploaded anywhere by the game.

## why this order

marketing (docs/marketing.md) is blocked on max-quality gameplay
video. this unblocks daily reels for us and shareable clips for
every player at once. competitor @rally.vendetta posts only their
own gameplay; player-exported clips are the faster, more creative
loop they do not have.
