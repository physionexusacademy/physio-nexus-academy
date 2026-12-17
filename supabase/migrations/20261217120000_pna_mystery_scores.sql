-- PNA Mystery Patient game: one friendly leaderboard row per device per day.
-- Only a nickname is stored (no email, no real name). Written and read by the web server's service-role client only.
create table if not exists public.pna_mystery_scores (
  id uuid primary key default gen_random_uuid(),
  play_day integer not null check (play_day between 20000 and 60000),
  device_id text not null check (char_length(device_id) between 16 and 64),
  nickname text not null check (char_length(nickname) between 2 and 24),
  tries smallint not null check (tries between 1 and 6),
  hints smallint not null default 0 check (hints between 0 and 3),
  won boolean not null,
  points smallint not null check (points between 0 and 100),
  created_at timestamptz not null default now(),
  constraint pna_mystery_one_row_per_day unique (play_day, device_id)
);
create index if not exists pna_mystery_by_day on public.pna_mystery_scores (play_day, points desc, created_at);
alter table public.pna_mystery_scores enable row level security;
revoke all on public.pna_mystery_scores from anon, authenticated;

create or replace function public.pna_mystery_leaderboard(p_period text, p_day integer, p_limit integer default 25)
returns table (place bigint, display_name text, points bigint, solved bigint, played bigint)
language sql
security definer
set search_path = public
as $$
  with scoped as (
    select * from public.pna_mystery_scores s
    where case p_period
      when 'today' then s.play_day = p_day
      when 'week' then s.play_day > p_day - 7 and s.play_day <= p_day
      else s.play_day <= p_day end
  ), totals as (
    select device_id,
      (array_agg(nickname order by play_day desc))[1] as display_name,
      sum(points)::bigint as points,
      count(*) filter (where won)::bigint as solved,
      count(*)::bigint as played
    from scoped group by device_id
  )
  select row_number() over (order by points desc, solved desc, played asc, display_name asc) as place,
    display_name, points, solved, played
  from totals
  order by place
  limit least(greatest(p_limit, 1), 100);
$$;
revoke all on function public.pna_mystery_leaderboard(text, integer, integer) from public, anon, authenticated;
grant execute on function public.pna_mystery_leaderboard(text, integer, integer) to service_role;
