-- RehabVerse trial integrity, steps 4 to 6: withdrawal, the measures that are the same in both groups, and who may see what.
--
--  Step 4  rehab_study_withdrawals          a participant can leave the AI layer only, or the whole study (logged, cannot be undone from the app)
--  Step 5  rehab_staff_time                 therapist time, measured by the SERVER clock only (the primary outcome)
--          rehab_sus_responses              System Usability Scale: patients (week 12) and therapists (end of study), scored here
--          rehab_outside_ai_answers         "have you used another AI tool?" at weeks 2, 6 and 12
--          rehab_study__adherence(...)      the one adherence function: reads engagement and feedback only, never the group, AI logs or camera data
--  Step 6  rehab_study_keyholders           the independent person who holds the group key; the ONLY route to outcomes by group is their export
--          rehab_keyholder_export(swap)     de-identified rows, group coded X / Y, one row per participant and time point
--
-- Not applied to production by this file being in the repository (see PRODUCTION_STEPS.md).

-- ───────────────────────── Step 4: withdrawal ─────────────────────────
create table if not exists public.rehab_study_withdrawals (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  scope text not null check (scope in ('ai_only', 'study')),
  requested_by text not null check (requested_by in ('patient', 'staff')),
  allocated_arm text not null check (allocated_arm in ('ai', 'no_ai')),   -- kept for the intention-to-treat analysis; never shown to the participant
  reason text check (reason is null or char_length(btrim(reason)) between 2 and 500),
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (patient_id, scope)
);
alter table public.rehab_study_withdrawals enable row level security;
revoke all on public.rehab_study_withdrawals from anon, authenticated;
drop trigger if exists rehab_study_withdrawals_append_only on public.rehab_study_withdrawals;
create trigger rehab_study_withdrawals_append_only before update or delete on public.rehab_study_withdrawals
  for each row execute function public.rehab_study_append_only();

-- true unless the participant has withdrawn from the study (then no further study data are collected)
create or replace function public.rehab_study__collecting(p_patient uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (select 1 from public.rehab_study_withdrawals w where w.patient_id = p_patient and w.scope = 'study')
$$;
revoke all on function public.rehab_study__collecting(uuid) from public, anon, authenticated;

-- once someone has withdrawn (from the AI layer or the study) nothing can switch the AI back on
create or replace function public.rehab_study__withdrawn_no_ai() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.ai_assist is distinct from 'off' and exists (select 1 from public.rehab_study_withdrawals w where w.patient_id = new.id) then
    raise exception 'rehab: this participant has withdrawn; the AI cannot be switched on again' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_study__withdrawn_no_ai() from public, anon, authenticated;
drop trigger if exists rehab_study_withdrawn_no_ai on public.rehab_patients;
create trigger rehab_study_withdrawn_no_ai before update of ai_assist on public.rehab_patients for each row execute function public.rehab_study__withdrawn_no_ai();

create or replace function public.rehab_study__withdraw(p_patient uuid, p_scope text, p_by text, p_reason text, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare alloc public.rehab_study_allocations%rowtype; clean text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
begin
  if p_scope not in ('ai_only', 'study') then raise exception 'rehab: choose what to withdraw from' using errcode = '22023'; end if;
  perform 1 from public.rehab_patients where id = p_patient for update;
  select * into alloc from public.rehab_study_allocations where patient_id = p_patient;
  if not found then raise exception 'rehab: this person is not in the study' using errcode = '22023'; end if;
  if clean is not null and char_length(clean) < 2 then clean := null; end if;
  if p_by = 'staff' and clean is null then raise exception 'rehab: write the reason the participant gave' using errcode = '22023'; end if;
  if exists (select 1 from public.rehab_study_withdrawals where patient_id = p_patient and scope = p_scope) then
    return jsonb_build_object('withdrawn', true, 'already', true);
  end if;
  insert into public.rehab_study_withdrawals (study_id, patient_id, scope, requested_by, allocated_arm, reason, recorded_by)
  values (alloc.study_id, p_patient, p_scope, p_by, alloc.arm, clean, p_actor);
  -- the AI goes off in every case (for someone who never had it, nothing changes: the answer is the same either way)
  perform set_config('rehab.study_write', '1', true);
  update public.rehab_patients set ai_assist = 'off', ai_assist_changed_at = now(), ai_assist_changed_by = p_actor where id = p_patient and ai_assist <> 'off';
  perform set_config('rehab.study_write', '', true);
  perform public.rehab__audit('study.withdrawn', 'rehab_study_withdrawals', null, p_patient, jsonb_build_object('scope', p_scope, 'by', p_by));
  return jsonb_build_object('withdrawn', true, 'scope', p_scope);
end $$;
revoke all on function public.rehab_study__withdraw(uuid, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.rehab_patient_withdraw(p_scope text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient();
begin
  return public.rehab_study__withdraw(pid, p_scope, 'patient', p_reason, auth.uid());
end $$;

create or replace function public.rehab_admin_study_withdraw(p_patient_id uuid, p_scope text, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin();
begin
  return public.rehab_study__withdraw(p_patient_id, p_scope, 'staff', p_reason, uid);
end $$;

-- ───────────────────────── what a participant sees of the study ─────────────────────────
-- Never the group. Tells whether the study screen applies, whether they have withdrawn, and which study questions are due.
create or replace function public.rehab_my_study()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient(); alloc public.rehab_study_allocations%rowtype; st public.rehab_studies%rowtype; days int; collecting boolean; due jsonb := '[]'::jsonb; tp record;
begin
  select * into alloc from public.rehab_study_allocations where patient_id = pid;
  if not found then return jsonb_build_object('in_study', false); end if;
  select * into st from public.rehab_studies where id = alloc.study_id;
  days := floor(extract(epoch from (now() - alloc.allocated_at)) / 86400)::int;
  collecting := public.rehab_study__collecting(pid);
  if collecting then
    if days >= 77 and not exists (select 1 from public.rehab_sus_responses where patient_id = pid and respondent = 'patient') then
      due := due || jsonb_build_array(jsonb_build_object('kind', 'sus'));
    end if;
    for tp in select * from (values ('w2', 14), ('w6', 42), ('w12', 84)) v (tp, d) loop
      if days >= tp.d and not exists (select 1 from public.rehab_outside_ai_answers where patient_id = pid and timepoint = tp.tp) then
        due := due || jsonb_build_array(jsonb_build_object('kind', 'outside_ai', 'timepoint', tp.tp));
      end if;
    end loop;
  end if;
  return jsonb_build_object('in_study', true, 'study_code', st.code, 'consent_version', st.consent_version,
    'withdrawn_ai', exists (select 1 from public.rehab_study_withdrawals where patient_id = pid and scope = 'ai_only'),
    'withdrawn_study', not collecting, 'due', due);
end $$;

-- ───────────────────────── Step 5: therapist time, measured by the server ─────────────────────────
create table if not exists public.rehab_staff_time (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  kind text not null check (kind in ('history_review', 'daily_review')),
  ref_id uuid not null,                          -- the assessment (history review) or the day (daily review)
  staff_id uuid not null references auth.users (id) on delete restrict,
  opened_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_how text check (closed_how in ('save', 'close')),
  active_seconds integer not null default 0 check (active_seconds between 0 and 3600),
  idle_seconds integer not null default 0 check (idle_seconds >= 0),
  flags text[] not null default '{}' check (flags <@ array['idle_gap', 'capped', 'never_closed']::text[])
);
create index if not exists rehab_staff_time_patient_idx on public.rehab_staff_time (patient_id, kind, opened_at);
alter table public.rehab_staff_time enable row level security;
revoke all on public.rehab_staff_time from anon, authenticated;

-- a record is writable only while it is open; nothing is ever deleted
create or replace function public.rehab_staff_time_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' or old.closed_at is not null then raise exception 'rehab: a time record cannot be changed or removed' using errcode = '55000'; end if;
  return new;
end $$;
revoke all on function public.rehab_staff_time_guard() from public, anon, authenticated;
drop trigger if exists rehab_staff_time_guard on public.rehab_staff_time;
create trigger rehab_staff_time_guard before update or delete on public.rehab_staff_time for each row execute function public.rehab_staff_time_guard();

-- Opens the clock. Only the server's clock is used; the browser sends nothing about time. The same function for both groups, and it does not read the group.
-- Every patient is timed the same way (so the clinic cannot tell from the screen who is in the study); a participant who has withdrawn from the study is not timed.
-- Only study participants appear in the export.
create or replace function public.rehab_admin_time_open(p_kind text, p_ref_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); pid uuid; new_id uuid;
begin
  if p_kind = 'history_review' then
    select a.patient_id into pid from public.rehab_assessments a where a.id = p_ref_id;
  elsif p_kind = 'daily_review' then
    select pr.patient_id into pid from public.rehab_sessions s join public.rehab_programmes pr on pr.id = s.programme_id where s.id = p_ref_id;
  else
    raise exception 'rehab: unknown kind of review' using errcode = '22023';
  end if;
  if pid is null then raise exception 'rehab: nothing to review here' using errcode = 'P0002'; end if;
  if not public.rehab_study__collecting(pid) then
    return jsonb_build_object('tracked', false);
  end if;
  -- an earlier clock of this person on the same item that was never closed is closed first (it keeps what it measured)
  update public.rehab_staff_time set closed_at = last_seen_at, closed_how = 'close', flags = array_append(flags, 'never_closed')
   where staff_id = uid and ref_id = p_ref_id and kind = p_kind and closed_at is null;
  insert into public.rehab_staff_time (patient_id, kind, ref_id, staff_id) values (pid, p_kind, p_ref_id, uid) returning id into new_id;
  return jsonb_build_object('tracked', true, 'id', new_id);
end $$;

create or replace function public.rehab_staff_time__tick(p_id uuid, p_close text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); t public.rehab_staff_time%rowtype; delta int; add_active int := 0; add_idle int := 0; new_flags text[];
begin
  select * into t from public.rehab_staff_time where id = p_id and staff_id = uid for update;
  if not found then raise exception 'rehab: time record not found' using errcode = 'P0002'; end if;
  if t.closed_at is not null then return jsonb_build_object('closed', true, 'active_seconds', t.active_seconds); end if;
  delta := greatest(0, floor(extract(epoch from (now() - t.last_seen_at)))::int);
  new_flags := t.flags;
  -- a gap longer than 90 seconds between two signs of life (pings come every 30 seconds while the page is open and visible) is idle time, not work
  if delta <= 90 then add_active := delta; else add_idle := delta; if not 'idle_gap' = any (new_flags) then new_flags := array_append(new_flags, 'idle_gap'); end if; end if;
  if t.active_seconds + add_active > 3600 then add_active := 3600 - t.active_seconds; if not 'capped' = any (new_flags) then new_flags := array_append(new_flags, 'capped'); end if; end if;
  update public.rehab_staff_time
     set last_seen_at = now(), active_seconds = active_seconds + add_active, idle_seconds = idle_seconds + add_idle, flags = new_flags,
         closed_at = case when p_close is null then null else now() end, closed_how = p_close
   where id = p_id;
  return jsonb_build_object('closed', p_close is not null, 'active_seconds', t.active_seconds + add_active);
end $$;
revoke all on function public.rehab_staff_time__tick(uuid, text) from public, anon, authenticated;

create or replace function public.rehab_admin_time_ping(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin return public.rehab_staff_time__tick(p_id, null); end $$;
create or replace function public.rehab_admin_time_close(p_id uuid, p_how text default 'close') returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  if p_how not in ('save', 'close') then raise exception 'rehab: unknown way of closing' using errcode = '22023'; end if;
  return public.rehab_staff_time__tick(p_id, p_how);
end $$;

-- ───────────────────────── Step 5: System Usability Scale ─────────────────────────
create table if not exists public.rehab_sus_responses (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  respondent text not null check (respondent in ('patient', 'therapist')),
  patient_id uuid references public.rehab_patients (id) on delete restrict,
  staff_id uuid references auth.users (id) on delete restrict,
  language text not null check (language in ('en', 'ru')),
  answers smallint[] not null check (cardinality(answers) = 10 and answers <@ array[1, 2, 3, 4, 5]::smallint[]),
  score numeric(5, 1) not null check (score between 0 and 100),
  created_at timestamptz not null default now(),
  check ((respondent = 'patient' and patient_id is not null and staff_id is null) or (respondent = 'therapist' and staff_id is not null and patient_id is null))
);
create unique index if not exists rehab_sus_patient_once on public.rehab_sus_responses (study_id, patient_id) where respondent = 'patient';
create unique index if not exists rehab_sus_therapist_once on public.rehab_sus_responses (study_id, staff_id) where respondent = 'therapist';
alter table public.rehab_sus_responses enable row level security;
revoke all on public.rehab_sus_responses from anon, authenticated;
drop trigger if exists rehab_sus_responses_append_only on public.rehab_sus_responses;
create trigger rehab_sus_responses_append_only before update or delete on public.rehab_sus_responses for each row execute function public.rehab_study_append_only();

-- the standard rule: odd items score (answer - 1), even items score (5 - answer), the sum is multiplied by 2.5
create or replace function public.rehab_study__sus_score(p_answers smallint[]) returns numeric
language sql immutable as $$
  select (sum(case when i % 2 = 1 then a - 1 else 5 - a end) * 2.5)::numeric(5, 1) from unnest(p_answers) with ordinality as t (a, i)
$$;
revoke all on function public.rehab_study__sus_score(smallint[]) from public, anon, authenticated;

create or replace function public.rehab_study__sus_answers(p_in jsonb) returns smallint[]
language plpgsql immutable as $$
declare out smallint[] := '{}'; k int; v jsonb;
begin
  if jsonb_typeof(p_in) is distinct from 'array' or jsonb_array_length(p_in) <> 10 then raise exception 'rehab: answer all 10 statements' using errcode = '22023'; end if;
  for k in 0 .. 9 loop
    v := p_in -> k;
    if jsonb_typeof(v) is distinct from 'number' or (v #>> '{}') !~ '^[1-5]$' then raise exception 'rehab: each answer must be 1 to 5' using errcode = '22023'; end if;
    out := out || (v #>> '{}')::smallint;
  end loop;
  return out;
end $$;
revoke all on function public.rehab_study__sus_answers(jsonb) from public, anon, authenticated;

-- patient, from week 11 on (day 77), once; never through the AI chat
create or replace function public.rehab_patient_sus_submit(p_answers jsonb, p_language text default 'en')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient(); alloc public.rehab_study_allocations%rowtype; a smallint[];
begin
  select * into alloc from public.rehab_study_allocations where patient_id = pid;
  if not found then raise exception 'rehab: this is a study questionnaire' using errcode = '22023'; end if;
  if not public.rehab_study__collecting(pid) then raise exception 'rehab: you have withdrawn from the study; no more study questions are collected' using errcode = '55000'; end if;
  if now() < alloc.allocated_at + interval '77 days' then raise exception 'rehab: this questionnaire opens near the end of week 12' using errcode = '22023'; end if;
  a := public.rehab_study__sus_answers(p_answers);
  insert into public.rehab_sus_responses (study_id, respondent, patient_id, language, answers, score)
  values (alloc.study_id, 'patient', pid, case when p_language = 'ru' then 'ru' else 'en' end, a, public.rehab_study__sus_score(a))
  on conflict do nothing;
  return jsonb_build_object('saved', found);
end $$;

-- therapist, once per therapist, at the end of the study
create or replace function public.rehab_admin_sus_submit(p_answers jsonb, p_language text default 'en')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); st public.rehab_studies%rowtype; a smallint[]; n int;
begin
  select * into st from public.rehab_studies order by case status when 'recruiting' then 0 when 'draft' then 1 else 2 end, created_at desc limit 1;
  if not found then raise exception 'rehab: there is no study' using errcode = '22023'; end if;
  a := public.rehab_study__sus_answers(p_answers);
  insert into public.rehab_sus_responses (study_id, respondent, staff_id, language, answers, score)
  values (st.id, 'therapist', uid, case when p_language = 'ru' then 'ru' else 'en' end, a, public.rehab_study__sus_score(a)) on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('saved', n = 1);
end $$;

-- ───────────────────────── Step 5: the outside-AI question ─────────────────────────
create table if not exists public.rehab_outside_ai_answers (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  timepoint text not null check (timepoint in ('w2', 'w6', 'w12')),
  used boolean not null,
  language text not null check (language in ('en', 'ru')),
  created_at timestamptz not null default now(),
  unique (patient_id, timepoint)
);
alter table public.rehab_outside_ai_answers enable row level security;
revoke all on public.rehab_outside_ai_answers from anon, authenticated;
drop trigger if exists rehab_outside_ai_append_only on public.rehab_outside_ai_answers;
create trigger rehab_outside_ai_append_only before update or delete on public.rehab_outside_ai_answers for each row execute function public.rehab_study_append_only();

create or replace function public.rehab_patient_outside_ai_submit(p_timepoint text, p_used boolean, p_language text default 'en')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient(); alloc public.rehab_study_allocations%rowtype; d int; n int;
begin
  select * into alloc from public.rehab_study_allocations where patient_id = pid;
  if not found then raise exception 'rehab: this is a study question' using errcode = '22023'; end if;
  if p_timepoint not in ('w2', 'w6', 'w12') or p_used is null then raise exception 'rehab: answer yes or no' using errcode = '22023'; end if;
  if not public.rehab_study__collecting(pid) then raise exception 'rehab: you have withdrawn from the study; no more study questions are collected' using errcode = '55000'; end if;
  d := case p_timepoint when 'w2' then 14 when 'w6' then 42 else 84 end;
  if now() < alloc.allocated_at + make_interval(days => d) then raise exception 'rehab: this question is not due yet' using errcode = '22023'; end if;
  insert into public.rehab_outside_ai_answers (study_id, patient_id, timepoint, used, language)
  values (alloc.study_id, pid, p_timepoint, p_used, case when p_language = 'ru' then 'ru' else 'en' end) on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('saved', n = 1);
end $$;

-- ───────────────────────── Step 5: adherence, one function for both groups ─────────────────────────
-- Reads only what the participant did (engagement events, feedback sent, the days planned). It never reads the allocation, the AI switch, any AI log or camera data.
create or replace function public.rehab_study__adherence(p_patient uuid, p_until timestamptz default null)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'days_planned', (select count(*) from public.rehab_sessions s join public.rehab_programmes pr on pr.id = s.programme_id
                      where pr.patient_id = p_patient and s.status <> 'cancelled' and (p_until is null or s.created_at <= p_until)),
    'days_done', (select count(*) from public.rehab_feedback f where f.patient_id = p_patient and f.completion <> 'none' and (p_until is null or f.submitted_at <= p_until)),
    'active_days', (select count(distinct (e.created_at at time zone 'Asia/Karachi')::date) from public.rehab_engagement_events e where e.patient_id = p_patient and (p_until is null or e.created_at <= p_until)),
    'days_opened', (select count(*) from public.rehab_engagement_events e where e.patient_id = p_patient and e.event = 'day_opened' and (p_until is null or e.created_at <= p_until)),
    'exercises_done', (select count(*) from public.rehab_engagement_events e where e.patient_id = p_patient and e.event = 'exercise_done' and (p_until is null or e.created_at <= p_until)),
    'minutes', (select coalesce(round(sum(e.seconds) / 60.0, 1), 0) from public.rehab_engagement_events e where e.patient_id = p_patient and e.event in ('exercise_done', 'day_left') and (p_until is null or e.created_at <= p_until)))
$$;
revoke all on function public.rehab_study__adherence(uuid, timestamptz) from public, anon, authenticated;

-- the clinic's engagement view now uses the same function (so there is one definition of adherence)
create or replace function public.rehab_admin_engagement(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return public.rehab_study__adherence(p_patient_id) || jsonb_build_object(
    'feedback_sent', (select count(*) from public.rehab_engagement_events where patient_id = p_patient_id and event = 'feedback_sent'),
    'outcomes_sent', (select count(*) from public.rehab_engagement_events where patient_id = p_patient_id and event = 'outcome_sent'),
    'last_at', (select max(created_at) from public.rehab_engagement_events where patient_id = p_patient_id));
end $$;

-- ───────────────────────── a withdrawn participant: no further study data ─────────────────────────
create or replace function public.rehab_log_engagement(p_event text, p_session_id uuid default null, p_exercise text default null, p_seconds int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient(); today_count int;
begin
  if p_event is null or p_event not in ('day_opened', 'exercise_opened', 'exercise_done', 'day_left', 'feedback_sent', 'outcome_sent') then
    raise exception 'rehab: unknown event' using errcode = '22023';
  end if;
  if not public.rehab_study__collecting(pid) then return jsonb_build_object('logged', false); end if;
  if p_session_id is not null and not exists (
    select 1 from public.rehab_sessions s join public.rehab_programmes p on p.id = s.programme_id where s.id = p_session_id and p.patient_id = pid) then
    raise exception 'rehab: session not found' using errcode = 'P0002';
  end if;
  if p_exercise is not null and p_exercise !~ '^[a-z0-9_-]{1,80}$' then raise exception 'rehab: unknown exercise' using errcode = '22023'; end if;
  if p_seconds is not null and (p_seconds < 0 or p_seconds > 7200) then raise exception 'rehab: time out of range' using errcode = '22023'; end if;
  select count(*) into today_count from public.rehab_engagement_events where patient_id = pid and created_at > now() - interval '1 day';
  if today_count >= 1000 then return jsonb_build_object('logged', false); end if;
  insert into public.rehab_engagement_events (patient_id, session_id, event, exercise, seconds) values (pid, p_session_id, p_event, p_exercise, p_seconds);
  return jsonb_build_object('logged', true);
end $$;

create or replace function public.rehab_outcome_save(
  p_patient_id uuid, p_plan_id uuid, p_instrument text, p_version int, p_timepoint text, p_answers jsonb, p_score jsonb, p_language text, p_collected_by text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare plan_row public.rehab_outcome_plans%rowtype; new_id uuid;
begin
  if not exists (select 1 from public.rehab_patients where id = p_patient_id and status = 'active') then
    raise exception 'rehab: patient not found' using errcode = 'P0002';
  end if;
  if not public.rehab_study__collecting(p_patient_id) then
    raise exception 'rehab: this participant has withdrawn from the study; no further study data are collected' using errcode = '55000';
  end if;
  select * into plan_row from public.rehab_outcome_plans where patient_id = p_patient_id order by created_at desc limit 1;
  if not found or plan_row.id is distinct from p_plan_id
     or not exists (select 1 from jsonb_array_elements(plan_row.items) x where x ->> 'instrument' = p_instrument and (x ->> 'version')::int = p_version) then
    raise exception 'rehab: this instrument is not in the patient''s plan' using errcode = '22023';
  end if;
  insert into public.rehab_outcome_responses (patient_id, plan_id, instrument, instrument_version, timepoint, answers, score, language, collected_by)
  values (p_patient_id, p_plan_id, p_instrument, p_version, p_timepoint, p_answers, p_score, p_language, p_collected_by)
  on conflict (patient_id, instrument, timepoint) do nothing
  returning id into new_id;
  if new_id is not null then
    perform public.rehab__audit('outcomes.recorded', 'rehab_outcome_responses', new_id, p_patient_id,
      jsonb_build_object('instrument', p_instrument, 'timepoint', p_timepoint, 'collected_by', p_collected_by));
    if p_collected_by = 'patient' then
      perform public.rehab__notify_admin('outcomes_answered', 'info', 'Outcome questionnaire answered',
        p_instrument || ' (' || p_timepoint || ') was answered.', p_patient_id, jsonb_build_object('instrument', p_instrument), '/admin/rehabverse/patients/' || p_patient_id::text);
    end if;
  end if;
  return jsonb_build_object('saved', new_id is not null, 'id', new_id);
end $$;

-- an outcome record is never deleted either (it could already not be edited)
create or replace function public.rehab_outcome_responses_no_delete() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin raise exception 'rehab: an outcome record cannot be removed' using errcode = '55000'; end $$;
revoke all on function public.rehab_outcome_responses_no_delete() from public, anon, authenticated;
drop trigger if exists rehab_outcome_responses_no_delete on public.rehab_outcome_responses;
create trigger rehab_outcome_responses_no_delete before delete on public.rehab_outcome_responses for each row execute function public.rehab_outcome_responses_no_delete();

-- ───────────────────────── Step 6: the independent key holder and the coded export ─────────────────────────
create table if not exists public.rehab_study_keyholders (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default true,
  added_by uuid references auth.users (id) on delete set null,
  added_at timestamptz not null default now(),
  changed_at timestamptz not null default now()
);
alter table public.rehab_study_keyholders enable row level security;
revoke all on public.rehab_study_keyholders from anon, authenticated;

create or replace function public.rehab__require_keyholder() returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not exists (select 1 from public.rehab_study_keyholders where user_id = auth.uid() and active)
     or exists (select 1 from public.profiles where id = auth.uid() and role in ('owner', 'admin')) then
    raise exception 'rehab: not authorised' using errcode = '42501';
  end if;
  return auth.uid();
end $$;
revoke all on function public.rehab__require_keyholder() from public, anon, authenticated;

-- Staff name the key holder: an ordinary account that is not clinic staff, not a patient and not the blinded assessor.
create or replace function public.rehab_admin_study_set_keyholder(p_email text, p_active boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); target uuid;
begin
  select id into target from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if target is null then raise exception 'rehab: no account with that e-mail; ask the person to make an account first' using errcode = 'P0002'; end if;
  if coalesce(p_active, false) then
    if exists (select 1 from public.profiles where id = target and role in ('owner', 'admin')) then raise exception 'rehab: clinic staff cannot hold the group key' using errcode = '22023'; end if;
    if exists (select 1 from public.rehab_patients where user_id = target) then raise exception 'rehab: a patient account cannot hold the group key' using errcode = '22023'; end if;
    if exists (select 1 from public.rehab_study_assessors where user_id = target and active) then raise exception 'rehab: the blinded assessor cannot hold the group key' using errcode = '22023'; end if;
  end if;
  insert into public.rehab_study_keyholders (user_id, active, added_by) values (target, coalesce(p_active, false), uid)
  on conflict (user_id) do update set active = excluded.active, changed_at = now();
  perform public.rehab__audit(case when coalesce(p_active, false) then 'study.keyholder_added' else 'study.keyholder_removed' end, 'rehab_study_keyholders', target, null, '{}'::jsonb);
  return jsonb_build_object('user_id', target, 'active', coalesce(p_active, false));
end $$;

create or replace function public.rehab_admin_study_keyholders()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', k.user_id, 'email', u.email, 'active', k.active, 'added_at', k.added_at) order by k.added_at)
    from public.rehab_study_keyholders k join auth.users u on u.id = k.user_id), '[]'::jsonb);
end $$;

-- One row per participant and time point. The group is the letter X or Y; which arm each letter means is decided by p_swap, which only the key holder knows
-- (it is not stored anywhere). The rows hold no name, contact detail, free text from the participant, AI usage by feature, AI log or camera data.
create or replace function public.rehab_keyholder_export(p_swap boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare st public.rehab_studies%rowtype; swap boolean := coalesce(p_swap, false); rows jsonb; summary jsonb; sus jsonb;
begin
  perform public.rehab__require_keyholder();
  select * into st from public.rehab_studies order by case status when 'recruiting' then 0 when 'draft' then 1 else 2 end, created_at desc limit 1;
  if not found then raise exception 'rehab: there is no study' using errcode = '22023'; end if;

  create temporary table if not exists pg_temp.rv_export (participant text, grp text, timepoint text, day int, reached boolean, status text, withdrawn_at timestamptz, dropout_reason text,
    rmdq24 int, expectation int, sus_patient numeric, outside_ai_used boolean, days_planned int, days_done int, active_days int, days_opened int, exercises_done int, exercise_minutes numeric,
    min_history_review numeric, min_daily_review numeric, min_total numeric, min_per_week numeric, ae_count int, sae_count int, ae_detail text) on commit drop;
  truncate pg_temp.rv_export;

  insert into pg_temp.rv_export
  select pt.reference_code,
         case when (a.arm = 'ai') <> swap then 'X' else 'Y' end,
         tp.tp, tp.d, (now() >= a.allocated_at + make_interval(days => tp.d)),
         case when ws.id is not null then 'withdrew_study' when wa.id is not null then 'withdrew_ai' else 'active' end,
         coalesce(ws.created_at, wa.created_at),
         coalesce(ws.reason, wa.reason),
         (select (r.score ->> 'primary')::int from public.rehab_outcome_responses r where r.patient_id = a.patient_id and r.instrument = 'rmdq24' and r.timepoint = tp.tp),
         case when tp.tp = 'baseline' then b.expectation end,
         case when tp.tp = 'w12' then (select s.score from public.rehab_sus_responses s where s.patient_id = a.patient_id and s.respondent = 'patient') end,
         case when tp.tp <> 'baseline' then (select o.used from public.rehab_outside_ai_answers o where o.patient_id = a.patient_id and o.timepoint = tp.tp) end,
         null, null, null, null, null, null, null, null, null, null, null, null, null
    from public.rehab_study_allocations a
    join public.rehab_patients pt on pt.id = a.patient_id
    left join public.rehab_study_baseline b on b.patient_id = a.patient_id and b.study_id = a.study_id
    left join public.rehab_study_withdrawals ws on ws.patient_id = a.patient_id and ws.scope = 'study'
    left join public.rehab_study_withdrawals wa on wa.patient_id = a.patient_id and wa.scope = 'ai_only'
    cross join (values ('baseline', 0), ('w2', 14), ('w6', 42), ('w12', 84)) tp (tp, d)
   where a.study_id = st.id;

  -- adherence, therapist minutes and adverse events up to each time point (only once the time point has been reached)
  update pg_temp.rv_export e set
    days_planned = (ad ->> 'days_planned')::int, days_done = (ad ->> 'days_done')::int, active_days = (ad ->> 'active_days')::int, days_opened = (ad ->> 'days_opened')::int,
    exercises_done = (ad ->> 'exercises_done')::int, exercise_minutes = (ad ->> 'minutes')::numeric,
    min_history_review = round(th / 60.0, 2), min_daily_review = round(td / 60.0, 2), min_total = round((th + td) / 60.0, 2),
    min_per_week = case when e.day > 0 then round((th + td) / 60.0 / (e.day / 7.0), 2) end,
    ae_count = aec, sae_count = saec, ae_detail = aed
  from (select p.reference_code as code, x.tp as tpn,
               public.rehab_study__adherence(a.patient_id, a.allocated_at + make_interval(days => x.d)) as ad,
               coalesce((select sum(t.active_seconds) from public.rehab_staff_time t where t.patient_id = a.patient_id and t.kind = 'history_review' and t.opened_at <= a.allocated_at + make_interval(days => x.d)), 0) as th,
               coalesce((select sum(t.active_seconds) from public.rehab_staff_time t where t.patient_id = a.patient_id and t.kind = 'daily_review' and t.opened_at <= a.allocated_at + make_interval(days => x.d)), 0) as td,
               (select count(*) from public.rehab_adverse_events v where v.patient_id = a.patient_id and v.created_at <= a.allocated_at + make_interval(days => x.d))::int as aec,
               (select count(*) from public.rehab_adverse_events v join lateral (select * from public.rehab_safety_reports r where r.adverse_event_id = v.id order by r.version desc limit 1) r on true
                 where v.patient_id = a.patient_id and r.serious and v.created_at <= a.allocated_at + make_interval(days => x.d))::int as saec,
               (select string_agg(v.severity || ':' || coalesce(r.relatedness, 'unassessed') || ':' || coalesce(r.expectedness, 'unassessed') || ':' || case when coalesce(r.serious, false) then 'serious' else 'not_serious' end, '|' order by v.created_at)
                  from public.rehab_adverse_events v left join lateral (select * from public.rehab_safety_reports r where r.adverse_event_id = v.id order by r.version desc limit 1) r on true
                 where v.patient_id = a.patient_id and v.created_at <= a.allocated_at + make_interval(days => x.d)) as aed
          from public.rehab_study_allocations a join public.rehab_patients p on p.id = a.patient_id
          cross join (values ('baseline', 0), ('w2', 14), ('w6', 42), ('w12', 84)) x (tp, d) where a.study_id = st.id) q
  where e.participant = q.code and e.timepoint = q.tpn and e.reached;

  select coalesce(jsonb_agg(to_jsonb(e) - 'reached' order by e.participant, e.day), '[]'::jsonb) into rows from pg_temp.rv_export e;
  select coalesce(jsonb_agg(jsonb_build_object('group', g.grp, 'timepoint', g.timepoint, 'n', g.n, 'rmdq24_mean', g.m, 'rmdq24_sd', g.sd, 'min_per_week_mean', g.mpw, 'min_per_week_sd', g.mpwsd) order by g.grp, g.day), '[]'::jsonb)
    into summary from (select grp, timepoint, day, count(rmdq24) as n, round(avg(rmdq24), 2) as m, round(stddev_samp(rmdq24), 2) as sd, round(avg(min_per_week), 2) as mpw, round(stddev_samp(min_per_week), 2) as mpwsd
                         from pg_temp.rv_export group by grp, timepoint, day) g;
  select coalesce(jsonb_agg(jsonb_build_object('therapist', 'T' || n, 'sus', score) order by n), '[]'::jsonb)
    into sus from (select row_number() over (order by created_at) as n, score from public.rehab_sus_responses where study_id = st.id and respondent = 'therapist') s;

  perform public.rehab__audit('study.export', 'rehab_studies', st.id, null, jsonb_build_object('rows', jsonb_array_length(rows)));
  return jsonb_build_object('study', st.code, 'generated_at', now(), 'rows', rows, 'summary', summary, 'therapist_sus', sus,
                            'key', jsonb_build_object('X', case when swap then 'no_ai' else 'ai' end, 'Y', case when swap then 'ai' else 'no_ai' end));
end $$;

-- ───────────────────────── the older research export no longer carries the group of trial participants ─────────────────────────
-- It listed the AI switch (and the checker's arm) next to outcomes. For anyone enrolled in the trial those two columns are now empty: the group reaches an analyst
-- only through the key holder's coded export. (People from the earlier pilot, outside the trial, are unchanged.)
create or replace function public.rehab_admin_research_export(p_table text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare out jsonb;
begin
  perform public.rehab__require_admin();
  if p_table = 'participants' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'study_id', p.reference_code, 'age_band', public.rehab__age_band(p.age_years), 'sex', p.sex, 'enrolled_month', to_char(p.created_at, 'YYYY-MM'),
        'areas', (select array_to_string(a.regions, '|') from public.rehab_assessments a where a.patient_id = p.id order by a.submitted_at desc limit 1),
        'red_flag_level', (select a.red_flag_level from public.rehab_assessments a where a.patient_id = p.id order by a.submitted_at desc limit 1),
        'baseline_pain_now', (select a.pain_now from public.rehab_assessments a where a.patient_id = p.id order by a.submitted_at desc limit 1),
        'duration_band', (select a.duration from public.rehab_assessments a where a.patient_id = p.id order by a.submitted_at desc limit 1),
        'programme_status', (select pr.status from public.rehab_programmes pr where pr.patient_id = p.id and pr.status <> 'draft' order by pr.created_at desc limit 1),
        'days_planned', (select count(*)::int from public.rehab_sessions s join public.rehab_programmes pr on pr.id = s.programme_id where pr.patient_id = p.id and s.status <> 'cancelled'),
        'days_done', (select count(*)::int from public.rehab_feedback f where f.patient_id = p.id and f.completion <> 'none'),
        'ai_assist', case when exists (select 1 from public.rehab_study_allocations sa where sa.patient_id = p.id) then null else p.ai_assist end) order by p.reference_code), '[]'::jsonb)
      into out from public.rehab_patients p where p.status = 'active' and p.research_consent;
  elsif p_table = 'screening' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'study_id', p.reference_code, 'engine_version', k.engine_version, 'source', k.source, 'region', k.region, 'language', k.language,
        'answers', (select string_agg(x, '|' order by x) from jsonb_array_elements_text(k.answers) x),
        'pattern_1', k.top_patterns -> 0 ->> 'id', 'pattern_1_score', (k.top_patterns -> 0 ->> 'score')::int,
        'pattern_2', k.top_patterns -> 1 ->> 'id', 'pattern_2_score', (k.top_patterns -> 1 ->> 'score')::int,
        'pattern_3', k.top_patterns -> 2 ->> 'id', 'pattern_3_score', (k.top_patterns -> 2 ->> 'score')::int,
        'priority', k.priority, 'fracture_screen', k.fracture_screen, 'study_arm', case when exists (select 1 from public.rehab_study_allocations sa where sa.patient_id = p.id) then null else k.arm end, 'shown_to_patient', k.shown_to_patient_at is not null,
        'shown_month', to_char(k.shown_to_patient_at, 'YYYY-MM')) order by p.reference_code, k.created_at), '[]'::jsonb)
      into out from public.rehab_checker_snapshots k join public.rehab_patients p on p.id = k.patient_id where p.research_consent and p.status = 'active';
  elsif p_table = 'outcomes' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'study_id', p.reference_code, 'instrument', r.instrument, 'instrument_version', r.instrument_version, 'timepoint', r.timepoint,
        'score_primary', r.score -> 'primary', 'score_parts', r.score -> 'parts', 'band', r.score ->> 'band', 'language_shown', r.language, 'collected_by', r.collected_by,
        'days_from_plan_start', greatest(0, floor(extract(epoch from (r.taken_at - (select op.anchor_at from public.rehab_outcome_plans op where op.id = r.plan_id))) / 86400))::int)
        order by p.reference_code, r.taken_at), '[]'::jsonb)
      into out from public.rehab_outcome_responses r join public.rehab_patients p on p.id = r.patient_id where p.research_consent and p.status = 'active';
  elsif p_table = 'daily_feedback' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'study_id', p.reference_code, 'day_number', s.day_number, 'completion', f.completion, 'pain_before', f.pain_before, 'pain_during', f.pain_during,
        'pain_after', f.pain_after, 'difficulty', f.difficulty, 'unusual_symptoms', f.unusual_symptoms, 'safety_flags', cardinality(f.safety_flag_ids))
        order by p.reference_code, s.day_number), '[]'::jsonb)
      into out from public.rehab_feedback f join public.rehab_sessions s on s.id = f.session_id join public.rehab_patients p on p.id = f.patient_id
     where p.research_consent and p.status = 'active';
  elsif p_table = 'adverse_events' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'study_id', p.reference_code, 'severity', e.severity, 'source', e.source, 'status', e.status, 'flag_count', cardinality(e.flag_ids), 'month', to_char(e.created_at, 'YYYY-MM'))
        order by p.reference_code, e.created_at), '[]'::jsonb)
      into out from public.rehab_adverse_events e join public.rehab_patients p on p.id = e.patient_id where p.research_consent and p.status = 'active';
  else
    raise exception 'rehab: unknown export table' using errcode = '22023';
  end if;
  perform public.rehab__audit('research.export', 'research_export', null, null, jsonb_build_object('table', p_table, 'rows', jsonb_array_length(out)));
  return jsonb_build_object('table', p_table, 'rows', out);
end $$;

-- ───────────────────────── who may call what ─────────────────────────
do $$
declare f text;
begin
  foreach f in array array[
    'rehab_patient_withdraw(text, text)', 'rehab_admin_study_withdraw(uuid, text, text)', 'rehab_my_study()',
    'rehab_admin_time_open(text, uuid)', 'rehab_admin_time_ping(uuid)', 'rehab_admin_time_close(uuid, text)',
    'rehab_patient_sus_submit(jsonb, text)', 'rehab_admin_sus_submit(jsonb, text)', 'rehab_patient_outside_ai_submit(text, boolean, text)',
    'rehab_admin_study_set_keyholder(text, boolean)', 'rehab_admin_study_keyholders()', 'rehab_keyholder_export(boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
