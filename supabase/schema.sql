-- Run this once in the Supabase SQL editor (free plan is enough).
create table if not exists players (
  player_id text primary key,
  name text not null default 'Player',
  points integer not null default 0,
  solved integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists solves (
  puzzle_key text not null,
  player_id text not null references players(player_id) on delete cascade deferrable initially deferred,
  seconds integer not null,
  points integer not null,
  created_at timestamptz not null default now(),
  primary key (puzzle_key, player_id)
);
create index if not exists solves_puzzle_idx on solves (puzzle_key);
create index if not exists players_points_idx on players (points desc);

alter table players enable row level security;
alter table solves enable row level security;

-- Anyone may read the leaderboard and solve counts.
create policy "read players" on players for select using (true);
create policy "read solves" on solves for select using (true);
-- The app writes with the public anon key. Basic sanity limits stop silly values.
create policy "write players" on players for insert with check (points between 0 and 300000 and char_length(name) <= 24);
create policy "update players" on players for update using (true) with check (points between 0 and 300000 and char_length(name) <= 24);
create policy "write solves" on solves for insert with check (seconds > 5 and points between 0 and 3000);
create policy "update solves" on solves for update using (true) with check (seconds > 5 and points between 0 and 3000);
