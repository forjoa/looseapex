# apex points and the friends league

one currency for everything that is driven. this page says what is there now and what it was built to carry later. balance lives in [economy.ts](../src/config/economy.ts) and nowhere else.

## what pays

| | how much | what keeps it honest |
| --- | --- | --- |
| drift | metres slid, times the angle | on a road only new road counts, so circles on the spot are worth nothing. in the bowl most of it is paid for cleared zones |
| near misses | close 3, razor 7, threaded 8, times the root of the multiplier | only the highway has them, and only a pass at speed counts |
| pace | 45 a kilometre, by how close the time is to the ideal one | the ideal time is worked out from the curves and the grip of the road itself, so every new road has one |
| clean run | half of the pace again | no knock, nobody put back |
| challenge, new road, rush hour | a quarter more | |
| first run of the day | 100 to 600, 2,000 in seven days | only a run that pays something opens it, once per day in UTC. leagues do not count it |

a good minute is worth about 100 to 200 anywhere, a slow one 10 to 30. a single run never pays more than 5,000. points are paid when the run is finished, and a cruise pays nothing: it has no score on purpose.

## how it works

- `src/sim/meter.ts` reads the simulation and never touches it. the same inputs are worth the same points everywhere, which a test checks on a road, in the bowl and on the highway
- `src/wallet.ts` is a ledger on this device: every change is a line with a reason, the balance is earned minus spent. old lines are dropped, sums stay. it has a version and a step from each version to the next; a file it cannot read is set aside, and one from a newer game is not touched
- `catalogue` in the config is the shop: id, type (car, paint, upgrade, rims), price, the car it fits and what has to be owned first. `wallet.spend(item)` buys once, in order, never on credit

```mermaid
flowchart LR
    I[inputs] --> S[simulation] --> M[meter] -->|finish| W[(wallet: ledger on this device)]
    E[economy.ts] --> M
    W --> H[menu and result]
```

## the garage

| | price | what it does |
| --- | --- | --- |
| ten paints | 400, 900 or 2,500 | a colour, on every car |
| points 6 to 15, per car | 500 up to 5,000, 21,700 in all | one more point to give out |
| an engine from another car | 2,500 to 7,500 | its power, its revs and its sound |
| the W16 of the hypercar | 40,000 per car | 335 kW in anything, and 260 kg more in the nose |
| tyres, per car | 1,500, 3,000 or 6,000 | drift, gravel or sport: each is worse somewhere |
| rims, for every car | 500 to 3,000 | looks |
| a colour for the rims | 300, 600 or 900 | looks |

a slow driver has the first paint in about a quarter of an hour. all fifteen points of one car are about two hours of nothing but good driving, four or more for most people.

```mermaid
flowchart LR
    W[(wallet)] -->|spend| C[catalogue] --> O[owned: ids in the wallet]
    O --> P[paint: chosen per car]
    O --> T[points, engine and tyres, per car]
    T --> K["the car: coupe+20120"] --> R[run: inputs and the name coupe+20120]
    R --> S[server builds that car and drives it] --> Q{more than five points,<br/>another engine or other tyres?}
    Q -->|no| B["board pass:4"]
    Q -->|yes| BO["open class, board pass:4+"]
```

### the workshop: points to give out (v4.21, álvaro's design)

every car has five points to give out for nothing, and up to fifteen with ap. no stat takes more than five. up costs one, down gives it back, as often as you like.

| a point in | does |
| --- | --- |
| power | 4.5 % more power, 2.2 % more pull from standstill |
| top speed | 5 % less drag, gears 1.4 % longer |
| grip | 1.1 % more grip on all four, and more of what makes a car turn without sliding |
| drift | the rear lets go 0.9 % sooner, a slide keeps more speed, and there is more lock to catch it |
| brakes | 6 % more brake force, 3 % more of the grip used for it |

measured on the crossover with five points in one thing: 60 degrees at 80 km/h in 1.73 s instead of 1.97 (grip), 120 to 0 in 31 m instead of 35 (brakes), 0 to 100 in 4.1 s instead of 4.7 (power), 185 km/h instead of 169 (top speed), and a circle on the spot at 43 km/h instead of 32 (drift).

the key of a car is its name and five digits in that order: `coupe+20120`, `coupe+20120~six` with another engine, and `coupe+20120~six.sport` on other tyres as well.

### engines, tyres and rims (v4.26)

- **the W16** is meant to take weeks. it brings longer gears and 260 kg, and moves the centre of mass 13 cm forward. measured with the same driver in the roadster: it runs 201 km/h on the hills instead of 155, and on the touge it is half a second slower than the saloon's V8, which costs a fifth. the other engines weigh nothing extra, so runs driven with them before this version are still the same runs
- **tyres** change shares of the grip on the road, the grip and the drag off it, and how much speed a slide keeps. numbers are in `workshop.tyres`
- **rims** are the wheels of the other cars, scaled to the tyre they replace: still one draw call per wheel, and the physics never hears of them. a colour only changes the vertices that are metal
- **a goal** is the one thing somebody saves for. the menu shows how far it is in percent, and the result of every run how many points are left
- **the room** (`src/render/garage-room.ts`, v4.27) is built in code the first time the garage opens: walls that are only there from inside, five draw calls of its own, and the sun and sky of the game moved to the ceiling, so no shader is made again. about 25 calls with the car, 60 to 100 on a road
- `node tools/parts.ts touge roadster expert ,.sport,~hyper` measures any of it

### one run a day (v4.28)

`src/daily.ts` keeps two things: how many days were collected, and the last one. there is no streak in it, so a missed day takes nothing away. the numbers are `week` in the config. the seventh day of the first three weeks grants a rim colour from `weekly`, which has no price and is in no catalogue. a clock turned back opens nothing; one turned forward does, on that device's own wallet and nowhere else. with an account the further of two devices counts, and a day collected on one is collected on the other.

### why it is not pay to win

- ap come from driving and from nowhere else
- five points are for everybody, so cars with up to five share one board. more than that, an engine from another car or other tyres, is the **open class**: boards with a `+` at the end. the server turns away what does not fit
- what was done to a car is in its name, in the trace, on the board and in storage. `carById` builds the car from it, in the browser and on the server, so a run driven with fifteen points and sent as a standard car comes out differently and is refused
- on the highway and in the challenge everyone has the standard car
- the meter pays the open class a little less, 0.7 % per point above five 2 % for the engine and 1 % for the tyres
- the bike has no points: with more power it only falls over more often
- somebody can write points into their own browser without having earned them. it puts them in the open class and nowhere else
- the steps of power from before are gone. whoever had bought one got back every ap, as a line in the ledger

next, not built: a turbo that lags and whistles, and body kits.

## the challenge

one road, one car, one mark, for three days. nobody picks it and nobody can change it: it comes out of the date, in UTC, in the browser and on the server alike. how often things change is in [modes](modes.md).

```mermaid
flowchart LR
    D[date] --> T[turn: every three days] --> R["road: 13 in a shuffled order, each once per round"]
    T --> C[its car]
    R --> M["mark: src/config/dares.ts"]
    C --> M
    M --> P[run in the standard car]
    P -->|mark reached| K[done, kept with the progress]
    P -->|server drives it again, checks the car| G["board dare-2026-12-31:4"]
    P -->|same check| L[global points and leagues, x 1.25]
```

- the marks are driven, not guessed. `tools/dares.ts` sends the drivers of `tools/bot.ts` over every road in every car, six times each. the mark is the best time plus ten per cent, or forty per cent of the usual points in the bowl, where the drivers never let go of a circle. a test refuses the table once the physics changes
- no power in it: a tuned car has no board there, and the server refuses any car but its own

## the global leaderboard

everybody's points from all driving, this week or ever. it is counted exactly like the leagues below, by the server from the inputs. a player is in it from the first run they put on a public board, or with an account.

## the friends league

```mermaid
sequenceDiagram
    participant A as one friend
    participant S as server
    participant B as another friend
    A->>S: make a league: name, nickname
    S-->>A: code and link
    A->>B: the link, over any chat
    B->>S: join: code, nickname
    B->>B: drives. the wallet pays at once
    B->>S: the inputs of the run, no points
    S->>S: drives it again with the same meter
    S-->>B: counted
    A->>S: open the league
    S-->>A: points and bests of both
```

- **make, invite, join.** a league has a name and a code of six letters and digits, none of which look alike. the link is the menu with `?league=CODE`. whoever opens it types a nickname and is in. at most 50 people in a league and five leagues a person
- **two tables.** points from all driving since the league was made, or since Monday (UTC) when it is weekly, and the best of everyone on every road. bests stay when the points begin again. bests from before joining are sent once and pay nothing
- **who is who.** the same random key that proves runs on the public boards. it never leaves the browser except to the server, which keeps only its hash. somebody who is only in a league is not put on the public boards
- **offline.** the panel shows the last table it saw. finished runs wait in an outbox (40 runs at most, oldest go first) and are sent again when the connection is back. a road that is over still counts a week later. the wallet pays at once either way
- **what it costs a player:** the panel is fetched when somebody opens it, nothing is sent while driving, and without a name on a board or in a league nothing is sent at all

### why the numbers can be believed

the browser sends inputs, never points. the server (`server/league.ts`) drives them again with the same meter the browser has and writes down what comes out. on top of that:

| | |
| --- | --- |
| the same run twice | refused, for anybody, however its inputs are packed or cut |
| a run that does not end where it says | refused |
| more driving than there has been time since joining, plus half an hour | refused |
| more than four hours of driving a day | not paid |
| another version of the rules or of the physics | refused |
| too many requests | 30 runs, 10 codes a minute and 10 new leagues an hour from one address. counted in memory, never stored |

what this does not stop: somebody who writes a program that really drives well. its runs are real runs. a league is private, and the one who made it can take people out.

### where it runs

on what was there: the function on vercel and the postgres on neon, both on the free tier. the tables (`pilots`, `leagues`, `members`, `points`, `bests`, `paid`) make themselves. traces of league runs are driven and thrown away, only their hash stays. the game itself is still a static page and works without any of it.

## where it stands and what comes next

solid is live. dashed is planned: nothing in the game promises it, and none of it has a date.

```mermaid
flowchart TB
    subgraph now [live since v4.17]
        D[a finished run] --> M[meter, economy.ts]
        M --> W[(wallet on this device)]
        D -->|inputs only| R[server drives it again] --> T[(league points and bests)]
        W -->|spend| G[garage: paints and power]
        Y[daily challenge] --> D
        G --> X[tuned cars, on boards of their own]
    end
    subgraph more [first: more to buy]
        C[cars, tyres, weight]
    end
    subgraph se [second: seasons]
        Q[a league keeps its winners] -.-> Z[a new table every few weeks]
    end
    G -.-> C
    T -.-> Q
```

1. **more to buy.** cars first, then weight. every car and paint that is free or earned today stays that way. anything that changes how a car drives goes the way of power: into the name of the car, onto the tuned boards
2. **seasons.** a weekly league forgets its winner on Monday. a season would keep the last tables and show who won. `points` is stored by day on the server, so past weeks can still be added up. nothing has to be collected first

### known limits

- the wallet lives in one browser. clearing its data clears the points, and somebody who opens the developer tools can write any number into it. that is fine as long as what they buy gives nobody a place over somebody who drove for it: paints do not, and power has boards of its own
- the server only counts for people in a league, from the day they join. somebody without one has a wallet and nothing on the server
- a new phone is a new player. moving a key between devices without an account needs a design of its own
