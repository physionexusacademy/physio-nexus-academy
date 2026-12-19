-- Women's pelvic health: the patient's own self-timed log (hold seconds, reps, quick flicks, effort, optional comfort).
-- Private by design: NO leak counts, NO pad counts. Additive only: one new table, one new function; nothing existing is changed.
create table if not exists public.rehab_women_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  session_id uuid not null references public.rehab_sessions (id) on delete cascade,
  exercise_id text not null check (char_length(exercise_id) <= 80),
  hold_seconds smallint check (hold_seconds between 0 and 120),
  reps smallint check (reps between 0 and 100),
  flicks smallint check (flicks between 0 and 200),
  effort smallint check (effort between 0 and 10),
  comfort text check (comfort in ('better', 'same', 'worse', 'prefer_not')),
  logged_at timestamptz not null default now(),
  unique (session_id, exercise_id)
);
create index if not exists rehab_women_logs_patient_idx on public.rehab_women_logs (patient_id, logged_at desc);

alter table public.rehab_women_logs enable row level security;
revoke all on public.rehab_women_logs from anon, authenticated;
grant select on public.rehab_women_logs to authenticated;
drop policy if exists rehab_women_logs_read on public.rehab_women_logs;
create policy rehab_women_logs_read on public.rehab_women_logs for select to authenticated
  using (patient_id = public.rehab_my_patient_id() or public.is_admin());

-- The patient saves her own log for one of her own days (no direct table writes).
create or replace function public.rehab_log_women(p_session_id uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  pid uuid := public.rehab__require_patient();
  s public.rehab_sessions%rowtype; pr public.rehab_programmes%rowtype;
  ex text; c text;
begin
  select * into s from public.rehab_sessions where id = p_session_id;
  if not found then raise exception 'rehab: session not found' using errcode = 'P0002'; end if;
  select * into pr from public.rehab_programmes where id = s.programme_id;
  if pr.patient_id <> pid then raise exception 'rehab: session not found' using errcode = 'P0002'; end if;
  ex := public.rehab__text(p_payload, 'exercise_id', 80, true);
  c := public.rehab__text(p_payload, 'comfort', 12, false);
  if c is not null and c not in ('better', 'same', 'worse', 'prefer_not') then raise exception 'rehab: invalid comfort' using errcode = '22023'; end if;
  insert into public.rehab_women_logs (patient_id, session_id, exercise_id, hold_seconds, reps, flicks, effort, comfort)
  values (pid, s.id, ex,
          public.rehab__int(p_payload, 'hold', 0, 120, false), public.rehab__int(p_payload, 'reps', 0, 100, false),
          public.rehab__int(p_payload, 'flicks', 0, 200, false), public.rehab__int(p_payload, 'effort', 0, 10, false), c)
  on conflict (session_id, exercise_id) do update
    set hold_seconds = excluded.hold_seconds, reps = excluded.reps, flicks = excluded.flicks,
        effort = excluded.effort, comfort = excluded.comfort, logged_at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.rehab_log_women(uuid, jsonb) from public, anon;
grant execute on function public.rehab_log_women(uuid, jsonb) to authenticated;
