-- One row per player and board: their best run, and the inputs that prove it.
create table if not exists runs (
  board text not null,
  player text not null,           -- sha-256 of a random key that only the player's browser holds
  name text not null,
  car text not null,
  ticks integer not null,
  score integer,                  -- arenas only
  value integer not null,         -- what the board sorts by, lower is better: ticks, or minus the score
  trace text not null,
  created_at timestamptz not null default now(),
  primary key (board, player)
);
create index if not exists runs_rank on runs (board, value, created_at);
create unique index if not exists runs_copy on runs (board, md5(trace));
create index if not exists runs_player on runs (player);

-- Sums per day, nothing else: 'start pass', 'left coast 2', 'fps full'. The server makes it by itself if it is missing,
-- and visits and visit_days next to it: see TABLES in visits.ts, and docs/analytics.md for how long anything is kept.
create table if not exists counts (
  day date not null,
  what text not null,
  n integer not null,
  primary key (day, what)
);

-- Leagues have tables of their own, made by the server when it first needs them: see TABLES in league.ts.
