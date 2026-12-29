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
- `Item` and `catalogue` in the config are the shape of the shop: id, type (car, paint, upgrade), price, the car it fits and what has to be owned first. `wallet.spend(item)` buys once, in order, never on credit. the catalogue is empty and there is no button for it yet

```mermaid
flowchart LR
    I[inputs] --> S[simulation] --> M[meter] -->|finish| W[(wallet: ledger on this device)]
    E[economy.ts] --> M
    W --> H[menu and result]
```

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
    subgraph now [live since v4.15]
        D[a finished run] --> M[meter, economy.ts]
        M --> W[(wallet on this device)]
        D -->|inputs only| R[server drives it again] --> T[(league points and bests)]
    end
    subgraph shop [first: the shop]
        C[catalogue gets paints and cars] -.-> G[garage: what is owned]
    end
    subgraph up [second: upgrades]
        U[power, tyres, weight, in steps] -.-> X[a tuned car has boards of its own]
    end
    subgraph se [third: seasons]
        Q[a league keeps its winners] -.-> Z[a new table every few weeks]
    end
    W -.->|spend| C
    G -.-> U
    T -.-> Q
```

1. **the shop.** paints first: they change nothing but looks, so they are the safe way to find out whether the prices are right. then cars. every car and paint that is free or earned today stays that way. to do: fill `catalogue`, a panel, and a check of what a wallet owns where a car is chosen. `spend`, `owns` and the order of steps are there and tested
2. **upgrades.** they change the physics, and that is why they are second. a run has to say which parts the car had, or the server cannot drive it again. so: a new trace version with the parts in it, and separate boards for tuned cars. the public boards of today stay for standard cars, everyone in the same one. points can only be earned by driving, never bought
3. **seasons.** a weekly league forgets its winner on Monday. a season would keep the last tables and show who won. `points` is stored by day on the server, so past weeks can still be added up. nothing has to be collected first

### known limits, to decide before the shop

- the wallet lives in one browser. clearing its data clears the points, and somebody who opens the developer tools can write any number into it. that is fine while points buy nothing that others see. paints do not change that. anything that gives an advantage must be checked against what the server has counted, not against the wallet
- the server only counts for people in a league, from the day they join. somebody without one has a wallet and nothing on the server
- a new phone is a new player. moving a key between devices without an account needs a design of its own
