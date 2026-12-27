# leaderboard button — see the board without playing

Player feedback, 27 dec 2026, álvaro, marked by him as very important:
"poner un boton para ver el leaderboard sin tener que jugar al modo" —
a button to view the leaderboard without having to play the mode first.

## spec

- every mode card / menu entry gets a visible leaderboard button that
  opens that mode's board directly: daily stage, daily rush hour,
  highway, each stage, drift bowl, circuits when they land (PR #9).
- board shows: rank, display name, time/score, car, date; today's board
  and all-time where both exist; the player's own best pinned/highlighted
  if they have one, and a plain "you have not set a time yet — play"
  state if they have not.
- from the board, one tap to play that mode, and one tap to challenge/
  share the board link. checking rivals must be faster than racing them.
- read-only and instant: reuse the existing leaderboard data and
  re-simulation pipeline (PR #10 analytics aggregates the same source);
  no new backend, no account needed to look.
- empty boards say so honestly and invite the first time; never fake
  entries.

## acceptance criteria

- from the main menu, any mode's leaderboard is reachable in at most two
  taps without starting a run.
- boards load fast on a weak laptop and a phone; cached where sensible,
  refreshed after a submitted run.
- optimisation budgets hold; this is ui over existing data, it must not
  grow the bundle meaningfully or touch gameplay code paths.
