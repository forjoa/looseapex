# circuits — real layouts, invented names

Owner decision, 26 dec 2026: looseapex has stages, not circuits. add
closed circuits, and yes, they can be real ones — with invented names.
same rule as real roads (docs/tracks.md) and real cars (PR #3):
recognisable to connoisseurs, no licences, no branding.

## the rule

- **layout**: real geometry from public data (openstreetmap centreline,
  public elevation), simplified and widened where gameplay needs it.
  a connoisseur recognises the circuit in three corners.
- **name**: invented, always. no circuit names, no corner names that are
  trademarks, no logos, no real signage, no copied artwork. region words
  (forest, ardennes, hills) are fine; brand words are not.
- **details**: kerbs, run-off, barriers and props are ours. if a detail
  exists only to copy the real place's identity, cut it; if it exists
  because the corner needs a braking reference, keep it.
- attribution for open data in repo and in-game credits, per licence
  (odbl for osm), same as hero stages.

## roster, in build order

one circuit first, prove the lap loop, then expand. each must teach one
thing, same principle as stages.

1. **the corkscrew hills** — laguna-seca-inspired: short lap (~60-90s),
   the famous downhill left-right drop as the centrepiece. teaches
   braking over crests and trusting the car blind. small terrain, cheap
   to build, instant recognition.
2. **the proving ground** — tsukuba-inspired: tiny, flat, technical.
   teaches precision and throttle patience; perfect for the hatch and
   the coupe, and for wheel players learning the game.
3. **the ardennes rollercoaster** — spa-inspired: long fast sweepers,
   big elevation, one legendary uphill esses. teaches commitment at
   speed. golden hour default.
4. **the forest loop** — nordschleife-inspired, in sections: the full
   20 km is a streaming project, not a circuit, so build it as linked
   sectors (carousel section first) that can later join into the long
   loop. teaches everything, forgives nothing. this is also cruise
   mode's dream road (PR #7) at dawn with nobody around.
5. **rallycross bowl** — invented, mixed surface: asphalt and dirt in one
   lap, joker lap optional. the looseapex signature circuit, because
   every car is a rally car (PR #2).

names above are working titles in the invented-name spirit; final names
are the owner's call, same short plain style as everything else.

## lap system

- time trial first: flying lap, sectors, delta to best, ghost of best lap
  and optionally leaderboard leader. no ai grid in v1 — traffic is a
  highway thing, circuits are you against the clock.
- invalid lap rules: cutting that skips a checkpoint invalidates the lap,
  kerb use within the gates is racing. respawn to track with time loss,
  never a full restart.
- leaderboards per circuit + car class, re-simulated like stage times.
  determinism rules unchanged.
- no steering assist anywhere near this (PR #8): a lap is yours or it
  is nothing.

## acceptance criteria

- circuit 1 ships complete before circuit 2 starts: lap timing, sectors,
  delta, ghost, invalid-lap detection, leaderboard entry.
- a connoisseur recognises each layout unprompted from gameplay; no real
  name, logo or signage anywhere in game, repo or marketing.
- optimisation, non-negotiable: terrain and props instanced/chunked so
  bundle and low-end fps budgets hold on a weak laptop; the forest loop
  sectors must not become a giant loaded map. if a layout costs
  performance, simplify the scenery, never the corners.
- lap lengths: 60-180s for circuits 1-3 and 5; forest loop sectors
  90-150s each until joined.
