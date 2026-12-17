-- Leaderboard for the PNA arcade games (Nerve Runner, Reflex Hammer, Disease Boss Battle).
-- Private: only the server (service role) can read or write. Only a nickname and a score are kept.
create table if not exists public.pna_game_scores (
  id uuid primary key default gen_random_uuid(),
  game text not null check (game in ('nerve-runner','reflex-hammer','boss-battle')),
  play_day integer not null check (play_day between 20000 and 60000),
  device_id text not null check (char_length(device_id) between 16 and 64),
  nickname text not null check (char_length(nickname) between 2 and 24),
  score integer not null check (score between 0 and 100000),
  plays integer not null default 1 check (plays >= 1),
  updated_at timestamptz not null default now(),
  constraint pna_game_one_best_per_day unique (game, play_day, device_id)
);
create index if not exists pna_game_by_day on public.pna_game_scores (game, play_day, score desc);
alter table public.pna_game_scores enable row level security;
revoke all on public.pna_game_scores from anon, authenticated;

create or replace function public.pna_game_submit(p_game text, p_day integer, p_device text, p_nick text, p_score integer)
returns integer language sql security definer set search_path = public as $$
  insert into public.pna_game_scores as g (game, play_day, device_id, nickname, score)
  values (p_game, p_day, p_device, p_nick, p_score)
  on conflict (game, play_day, device_id) do update
    set score = greatest(g.score, excluded.score), nickname = excluded.nickname, plays = g.plays + 1, updated_at = now()
  returning score;
$$;
revoke all on function public.pna_game_submit(text, integer, text, text, integer) from public, anon, authenticated;
grant execute on function public.pna_game_submit(text, integer, text, text, integer) to service_role;

create or replace function public.pna_game_leaderboard(p_game text, p_period text, p_day integer, p_limit integer default 25)
returns table (place bigint, display_name text, best bigint, plays bigint)
language sql security definer set search_path = public as $$
  with scoped as (
    select * from public.pna_game_scores s
    where s.game = p_game and case p_period
      when 'today' then s.play_day = p_day
      when 'week' then s.play_day > p_day - 7 and s.play_day <= p_day
      else s.play_day <= p_day end
  ), per_device as (
    select device_id, (array_agg(nickname order by play_day desc))[1] as display_name, max(score)::bigint as best, sum(plays)::bigint as plays
    from scoped group by device_id
  )
  select row_number() over (order by best desc, plays asc, display_name asc) as place, display_name, best, plays
  from per_device order by place limit least(greatest(p_limit, 1), 100);
$$;
revoke all on function public.pna_game_leaderboard(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.pna_game_leaderboard(text, text, integer, integer) to service_role;
