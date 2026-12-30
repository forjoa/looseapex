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

## as built (v4.24)

The first version (v4.6) counted roads and runs when a page closed. This one also counts visits, so it can say how many come, how many race, how many race twice, and where from.

### what is counted

The list is `src/config/events.ts`. The browser and the server read the same one, and whatever is not on it is thrown away.

| question | what answers it |
| --- | --- |
| how many visit | one visit is one tab, until it closes or rests for half an hour |
| where from | the class of the referrer (instagram, tiktok, youtube, facebook, whatsapp, google, github, direct, other) and `?from=` in our own links. never the address |
| on what, and where | phone or computer, and the two letters of a country that the network adds to a request |
| what they play | road chosen and driven, car chosen and driven, engine sound |
| how far they get | runs begun, finished, crashed, begun again, the quarter of the road where one was left, length and result in coarse bands |
| do they race twice | runs of ten seconds or more in one visit |
| do they come back | days since the first visit of this browser: new, 1, 2-6, 7-29, 30+. the device works it out and sends only which one |
| what else | board opened, card seen, run put up, first name, account, league made or joined, shop opened, things bought, links and clips shared, challenge met |

```mermaid
flowchart LR
    subgraph device
      E[events] --> M[sums in memory]
      D[(first and last day,<br/>on the device only)] --> W[new, 1, 2-6 ... days]
    end
    M -->|on arrival, behind a result,<br/>when the page goes away| B[POST /api/beat]
    W --> B
    B --> L{on the list?}
    L -->|no| X[thrown away]
    L -->|yes| V[(visits: one row per visit)]
    L -->|yes| C[(counts: day, what, n)]
    V -->|after 30 days, then deleted| F[(visit_days: sums)]
    V --> R[report]
    F --> R
    C --> R
    R --> P[owner's page]
    R --> T[tools/report.ts]
```

### what it costs the game

Two additions per frame. No request while somebody drives: a message goes out 2.5 s after arriving, behind a result, and when the page is hidden or closed, with `navigator.sendBeacon`. A message is 200 to 600 bytes and carries only what is new since the last one.

### tables

The server makes them by itself (`TABLES` in `server/visits.ts`, `create table if not exists`): that is the migration, and running it again changes nothing.

```mermaid
erDiagram
    visits {
        uuid id PK "made up by the tab, gone with it"
        date day
        smallint hour "UTC"
        text source_tag_device_country_via_since "one column each"
        int starts_races_finished "one column each"
        bool fresh_named_shop_shared_joined "one column each"
    }
    visit_days {
        date day PK
        text dim PK "source, tag, device, hour..."
        text key PK
        int sums "visits, raced, twice, named..."
    }
    counts {
        date day PK
        text what PK "start pass, left coast 2"
        int n
    }
    visits ||--o{ visit_days : "folded after 30 days"
```

- **kept:** a visit has its own row for 30 days. the first message of a day turns older ones into sums and deletes them, in one statement. if nobody visits, nobody triggers it. sums have no end date
- **sampling:** none. a visit writes a handful of rows, and with few visits a sample would only add noise. past about 50,000 visits a day, keep one visit in ten by the first digit of its id and multiply in the report
- **sides are never crossed** in the sums: there is a number for a country and one for a phone, not one for phones in that country. in the report countries under five visits are added up

### privacy

- no cookies, no third party, no names, no player key next to a visit, no address stored. the address is used in memory to limit how often one sender may write, as for the boards
- the number of a visit lives in `sessionStorage`. the days of the first and last visit live in `localStorage` and never leave as dates
- not sent at all: with global privacy control or do not track, with "count my visits" off in the settings, on localhost, by automated browsers
- **not settled:** those two entries on the device are not needed to play. in the EU the ePrivacy rules may ask for consent for that, even without cookies, and some countries exempt simple first-party counting and others do not. this is not legal advice. to be on the strict side, make `counted` false in `src/settings.ts` and ask

### reading it

- **the owner's page:** `/api/numbers?key=...` on the board's server, `&days=90` for longer, `&json` for a machine, `&names` for the week's names. only the hash of the key is in the code. to change the key, put the sha-256 of a new one in `OWNER`
- **as text:** `LOOSEAPEX_KEY=... node tools/report.ts 30`
- **a link per reel:** `https://forjoa.github.io/looseapex/?from=giro` in the bio, another word for another reel: small letters, digits and dashes, up to 16. `?from=test` is for our own checks and is in no report
- **pilots this week** is still defined once, in `server/numbers.ts`: different players whose run went up on a board in seven days. a floor, never an exaggeration

### what it cannot say

- how many *people*: one person on a phone and a computer is two, and a cleared browser is new
- how many saw a reel or tapped the bio: only instagram knows. ours starts when the page has loaded
- which reel, unless its link had its own `?from=`
- anything about visits before v4.24, or about those who do not want to be counted
- phones that kill a page without a word: their last run is in the column "lost"

## does a car win too much

`node tools/balance.ts` lets the same bots drive every car on nine roads, the bowl and the highway. v4.24, percent better than the median car:

| car | roads | bowl | highway |
| --- | ---: | ---: | ---: |
| roadster | -2.5 | +6.8 | -29.3 |
| six (best on roads) | +1.3 | -1.6 | +50.8 |
| crossover (best on the highway) | +0.3 | -40.4 | +82.1 |
| sedan (slowest on roads) | -4.2 | +3.8 | +27.8 |

the roadster held 20 of 33 recent bests and is the second slowest car on the roads: people like it, it does not win. it was left alone. bots are not people, and the highway varies a lot from run to run, so look at the roads first.
