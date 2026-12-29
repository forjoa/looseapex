# apex points and the friends league

one currency for everything that is driven. this page says what is there now and what it was built to carry later. balance lives in [economy.ts](../src/config/economy.ts) and nowhere else.

## what pays

| | how much | what keeps it honest |
| --- | --- | --- |
| drift | metres slid, times the angle | on a road only new road counts, so circles on the spot are worth nothing. in the bowl most of it is paid for cleared zones |
| near misses | close 3, razor 7, threaded 8, times the root of the multiplier | only the highway has them, and only a pass at speed counts |
| pace | 45 a kilometre, by how close the time is to the ideal one | the ideal time is worked out from the curves and the grip of the road itself, so every day's new road has one |
| clean run | half of the pace again | no knock, nobody put back |
| roads of the day | a quarter more | |

a good minute is worth about 100 to 200 anywhere, a slow one 10 to 30. a single run never pays more than 5,000. points are paid when the run is finished, and a cruise pays nothing: it has no score on purpose.

## how it works

- `src/sim/meter.ts` reads the simulation and never touches it. the same inputs are worth the same points everywhere, which a test checks on a road, in the bowl and on the highway
- `src/wallet.ts` is a ledger on this device: every change is a line with a reason, the balance is earned minus spent. old lines are dropped, sums stay. it has a version and a step from each version to the next; a file it cannot read is set aside, and one from a newer game is not touched
- `catalogue` in the config is the shop: id, type (car, paint, upgrade), price, the car it fits and what has to be owned first. `wallet.spend(item)` buys once, in order, never on credit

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
| power +1, +2, +3, per car | 4,000, 10,000, 22,000 | 8, 16 and 25 % more power, half of that at the start |

a slow driver has the first paint in about a quarter of an hour. all the power of one car is three hours of nothing but good driving, six or more for most people. what was paid for the time before there were points is never enough for power.

```mermaid
flowchart LR
    W[(wallet)] -->|spend| C[catalogue] --> O[owned: ids in the wallet]
    O --> P[paint: chosen per car]
    O --> T[power: step chosen per car]
    T --> K["the car: coupe+2"] --> R[run: inputs and the name coupe+2]
    R --> S[server drives it with that power] --> B["board pass:5+"]
```

### why it is not pay to win

- points come from driving and from nowhere else
- a tuned run carries its step in the name of the car, `coupe+2`, in the trace, on the board and in storage. `carById` makes the car from it, in the browser and on the server, so a run driven with power and sent as a standard car comes out differently and is refused
- boards with a `+` at the end are for tuned cars, all others for standard ones, and the server turns away what does not fit. the highway has none: everyone has the standard car there
- the meter pays a tuned run a little less, 0.98, 0.96 and 0.93, which is about what the extra pace would bring. measured with the drivers of `tools/bot.ts` on six cars and six roads
- the bike has no steps: with more power it only falls over more often
- somebody can write a step into their own browser without having earned it. it puts them on the tuned boards and nowhere else

## the daily challenge

one road, one car, one mark a day. nobody picks it and nobody can change it: it comes out of the date, in UTC, in the browser and on the server alike.

```mermaid
flowchart LR
    D[date] --> S[seed] --> R["road: 13 in a shuffled order, each once per round"]
    S --> C[car of the day]
    R --> M["mark: src/config/dares.ts"]
    C --> M
    M --> P[run in the standard car]
    P -->|mark reached that day| K[streak + 1, on this device]
    P -->|server drives it again, checks the car| G["world board dare-2026-12-29:5"]
    P -->|same check, in a league| L[league bests and points, x 1.25]
```

- the marks are driven, not guessed. `tools/dares.ts` sends the drivers of `tools/bot.ts` over every road in every car, six times each. the mark is the best time plus ten per cent, or seventy per cent of the usual points in the bowl. a test refuses the table once the physics changes
- no power in it: a tuned car has no board there, and the server refuses any car but that of the day
- the board closes with the day, like the ones of the daily road and the rush hour
- the streak counts days on which the mark was reached, on the day itself. it lives on the device, buys nothing and is nobody else's business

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
- **offline.** the panel shows the last table it saw. finished runs wait in an outbox (40 runs at most, oldest go first) and are sent again when the connection is back. a road of the day still counts a week later. the wallet pays at once either way
- **what it costs a player:** the panel is fetched when somebody opens it, nothing is sent while driving, and without a league nothing is sent at all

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

1. **more to buy.** cars first, then tyres and weight. every car and paint that is free or earned today stays that way. anything that changes how a car drives goes the way of power: into the name of the car, onto the tuned boards
2. **seasons.** a weekly league forgets its winner on Monday. a season would keep the last tables and show who won. `points` is stored by day on the server, so past weeks can still be added up. nothing has to be collected first

### known limits

- the wallet lives in one browser. clearing its data clears the points, and somebody who opens the developer tools can write any number into it. that is fine as long as what they buy gives nobody a place over somebody who drove for it: paints do not, and power has boards of its own
- the server only counts for people in a league, from the day they join. somebody without one has a wallet and nothing on the server
- a new phone is a new player. moving a key between devices without an account needs a design of its own
