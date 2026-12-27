# analytics — featherweight, or not at all

Owner question, 26 dec 2026, with a marketing reference (polvo rally:
"casi 2.000 pilotos en el tramo de la semana", gracias written in player
names): do we even have analytics, given the performance obsession?
Current state in the docs: no. leaderboards exist, so submissions are
counted somewhere, but there is no defined analytics. this PR defines the
smallest version that answers real questions, with performance as the
first acceptance criterion, not an afterthought.

## questions it must answer (and no others)

1. how many pilots today / this week, per mode (highway, daily, stages,
   circuits, cruise)? — this is the milestone number for marketing.
2. which mode do people repeat, and which do they never touch?
3. do runs finish, or do people quit mid-stage? where?
4. are streaks/daily bringing people back?
5. what fps class are real devices in (bucketed: <30 / 30-60 / 60+), so
   optimisation targets reality, not guesses?

if a metric does not change a decision (build this, cut that, post this
milestone), it is not collected.

## how, without costing performance

- **no third-party tracker sdk.** no google analytics, no tag manager, no
  fingerprinting, no cookies. they cost bundle, fps and trust, in that
  order.
- **reuse what exists first**: leaderboard submissions already reach a
  server and are re-simulated. pilot counts, mode split and names for
  milestone reels come from aggregating those. zero new client cost.
- **tiny first-party beacon for the rest**: a handful of events
  (session start with fps bucket + mode, run finish/quit with mode),
  batched, sent with navigator.sendbeacon on page hide or mode exit,
  never during gameplay frames. target: under 1 kb per session, zero
  measurable fps impact, works offline by simply dropping events.
- **aggregate only**: counts and buckets, no per-player profiles, no
  personal data. display names are used for milestone reels only as they
  already appear publicly on leaderboards.
- **owner view**: one simple page or endpoint with today's numbers —
  pilots per mode, finishes vs quits, fps buckets, streak returns.
  readable by muse for marketing decisions; not a public dashboard
  unless the owner asks.

## acceptance criteria

- bundle growth from analytics: effectively zero (hand-rolled beacon, no
  dependencies); low-end fps budget unchanged, verified the same way as
  every other PR.
- milestone number is queryable and honest: "pilots this week" means
  distinct leaderboard submitters in 7 days, defined in one place, and
  the names list for the gracias reel can be exported from it.
- no cookies, no fingerprinting, no third-party requests. a privacy
  sentence in the game footer says exactly what is counted, in plain
  words.
- if the beacon cannot stay this small, ship leaderboard aggregation
  only and say so. analytics never outranks the game feeling good.

## as built (v4.6)

- **pilots this week** is defined once, in `server/numbers.ts`: different players whose run went up on a board in the last seven days. only a new best goes up, and only under a name, so it is a floor and never an exaggeration
- **the message** (`src/pulse.ts`): road, runs started, finished, begun again, the quarter of the road where the last one was left, whether a streak was alive, and one of three frame rates (under 30, 30 to 57, 60). about 100 bytes, once, when the page closes. phones that kill a page without telling it are not counted, so finishes against starts is a share and not a total
- **on the server** they become sums in `counts` (day, what, how many). no addresses, no player key, no time of day. the table makes itself
- not sent at all: with global privacy control or do not track, on localhost, by automated browsers
- **the owner's page** is `/api/numbers?key=...` on the board's server. only the hash of the key is in the code, and without it the page does not exist. `&names` gives the week's names, `&json` the same numbers for a machine. to change the key, put the sha-256 of a new one in `OWNER`
- cruise has no board, so it has starts and no pilots

```mermaid
flowchart LR
    G[page closes] -->|100 bytes, no name| B[POST /api/beat] --> C[(counts: day, what, n)]
    R[(runs: the public boards)] --> N[GET /api/numbers?key]
    C --> N -->|&names| T[tools/gracias.mjs] --> P[picture for the reel]
```
