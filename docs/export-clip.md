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
- no watermark during the run (owner, 28 dec: it ruins the shot);
  branding lives in the last second end-card with the play URL with the result (time/score,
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

## as built (v4.9)

- one tap on the result ("export clip"), one more to share or save. in the middle of a run: settings, export, share. the filming starts by itself with sensible choices; changing the part or the camera films again
- the run is driven twice more, from its inputs: once without a picture, to know its length, its best half minute and that it ends on the very same tick, and once in front of a camera of its own. the run on screen is not touched
- 60 fps where a picture, encoding included, takes less than 1.6 times its own length on this device; 30 elsewhere. measured on 18 trial pictures, never by dropping any
- mp4 with h.264 and aac. firefox, and chrome on linux, cannot write aac: an encoder (279 kB) is fetched there and only there. webm with vp9 or vp8 and opus is what is left where there is no h.264
- 12 Mbit/s at 30 fps and 18 at 60: a full minute is 90 to 135 MB. the platforms squeeze it again, so it leaves here with something to spare

what differs from the spec, and why:

- **the card gets time of its own.** "in the last second" and "must not cover gameplay" cannot both hold inside the run, so the clip ends 1.8 s after it. a road with an end shows its last 57.5 s when it is longer than that: sixty with the card
- **the first person view is a button**, not the default, wherever the player was sitting: from behind the car is in the picture
- **dust and sparks** fall where chance puts them, as they do in the game. car, road, traffic, clock and points are the run, to the last bit. the ghost and the challenger are not in the clip
- **after the line** the car rolls out with nobody steering: what the hands did once the clock had stopped is not kept
- **the share sheet gets the file alone.** with a text or a link beside it, some phones stop offering to save the video
- **a browser without webcodecs is told so.** the other way, recording the canvas as it plays, drops pictures on exactly the machines that need this most
