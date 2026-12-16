-- Turn timer (docs/rules.md §19): the host may give each wait a time limit.
-- `turn_seconds` is 0 when the table has no timer. The game row remembers
-- what it is waiting on (`wait_key`: turn and player) and since when; the
-- views carry `wait_since` so every client can draw the same countdown, and
-- the `turn-timeout` function checks it before playing out a timeout.

alter table public.lobbies add column turn_seconds integer not null default 0
  check (turn_seconds = 0 or turn_seconds between 15 and 600);

alter table public.games add column wait_key text;
alter table public.games add column wait_since timestamptz;

alter table public.game_views add column wait_since timestamptz;

-- Append only: `create or replace view` may not reorder or drop columns.
create or replace view public.lobby_games with (security_invoker = true) as
  select game_id as id, join_code, status, host_user_id, max_players, board, winner, created_at, board_name, absent_after_ms, turn_seconds
  from public.lobbies;
