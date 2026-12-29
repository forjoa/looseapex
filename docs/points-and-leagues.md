# apex points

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
    C[catalogue: empty] -.-> P[shop, later] -.->|spend| W
```
