-- ===== 20261208140000_rehab_study_baseline.sql =====
-- RehabVerse trial integrity, step 3: baseline measures are saved BEFORE allocation, and the running split by group is hidden while recruiting.
--
-- Order for every participant: eligibility -> consent -> baseline (RMDQ-24 and the 0-10 expectation question) -> allocation. The server scores the questionnaires;
-- nothing the browser sends as a score is used. A baseline row cannot be changed or removed. A trigger refuses any allocation made without eligibility, consent and baseline,
-- so no other code path can skip them. Not applied to production by this file being in the repository (see OPEN_ITEMS.md).

create table if not exists public.rehab_study_baseline (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  language text not null check (language in ('en', 'ru')),
  rmdq_answers jsonb not null check (jsonb_typeof(rmdq_answers) = 'array' and jsonb_array_length(rmdq_answers) = 24),
  rmdq_score integer not null check (rmdq_score between 0 and 24),
  expectation integer not null check (expectation between 0 and 10),
  recorded_by uuid not null references auth.users (id) on delete restrict,
  recorded_at timestamptz not null default now(),
  unique (study_id, patient_id)
);
alter table public.rehab_study_baseline enable row level security;
revoke all on public.rehab_study_baseline from anon, authenticated;
drop trigger if exists rehab_study_baseline_append_only on public.rehab_study_baseline;
create trigger rehab_study_baseline_append_only before update or delete on public.rehab_study_baseline
  for each row execute function public.rehab_study_append_only();

-- Validates and stores one baseline; the scores are computed here. Internal: called by the enrolment function only.
create or replace function public.rehab_study__save_baseline(p_study uuid, p_patient uuid, p_in jsonb, p_by uuid)
returns public.rehab_study_baseline language plpgsql security definer set search_path = public, pg_temp as $$
declare
  ans jsonb := p_in -> 'rmdq_answers'; score int := 0; k int; lang text := coalesce(p_in ->> 'language', 'en');
  exp_v int; row_ public.rehab_study_baseline%rowtype;
begin
  if lang not in ('en', 'ru') then raise exception 'rehab: baseline language must be en or ru' using errcode = '22023'; end if;
  if jsonb_typeof(ans) is distinct from 'array' or jsonb_array_length(ans) <> 24 then raise exception 'rehab: answer all 24 RMDQ statements' using errcode = '22023'; end if;
  for k in 0 .. 23 loop
    if jsonb_typeof(ans -> k) is distinct from 'boolean' then raise exception 'rehab: answer all 24 RMDQ statements (yes or no)' using errcode = '22023'; end if;
    if (ans -> k) = 'true'::jsonb then score := score + 1; end if;
  end loop;
  if coalesce(p_in ->> 'expectation', '') !~ '^[0-9]{1,2}$' or (p_in ->> 'expectation')::int > 10 then raise exception 'rehab: the expectation score must be 0 to 10' using errcode = '22023'; end if;
  exp_v := (p_in ->> 'expectation')::int;
  insert into public.rehab_study_baseline (study_id, patient_id, language, rmdq_answers, rmdq_score, expectation, recorded_by)
  values (p_study, p_patient, lang, ans, score, exp_v, p_by)
  returning * into row_;
  perform public.rehab__audit('study.baseline_saved', 'rehab_study_baseline', row_.id, p_patient, jsonb_build_object('study_id', p_study));
  return row_;
end $$;
revoke all on function public.rehab_study__save_baseline(uuid, uuid, jsonb, uuid) from public, anon, authenticated;

-- Belt and braces: whatever code inserts an allocation, eligibility, consent and baseline must already be on record.
create or replace function public.rehab_study__allocation_needs_baseline() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.rehab_study_screening s where s.study_id = new.study_id and s.patient_id = new.patient_id and s.outcome = 'eligible') then
    raise exception 'rehab: allocation needs an eligible screening on record' using errcode = '55000';
  end if;
  if not exists (select 1 from public.rehab_study_consents c where c.study_id = new.study_id and c.patient_id = new.patient_id) then
    raise exception 'rehab: allocation needs consent on record' using errcode = '55000';
  end if;
  if not exists (select 1 from public.rehab_study_baseline b where b.study_id = new.study_id and b.patient_id = new.patient_id) then
    raise exception 'rehab: allocation needs the baseline measures on record' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_study__allocation_needs_baseline() from public, anon, authenticated;
drop trigger if exists rehab_study_allocation_needs_baseline on public.rehab_study_allocations;
create trigger rehab_study_allocation_needs_baseline before insert on public.rehab_study_allocations
  for each row execute function public.rehab_study__allocation_needs_baseline();

-- The enrolment function, as before, with the baseline required (and saved) before the allocation list is touched.
drop function if exists public.rehab_admin_study_enrol(uuid, jsonb, jsonb);
create or replace function public.rehab_admin_study_enrol(p_patient_id uuid, p_screen jsonb, p_consent jsonb, p_baseline jsonb default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.rehab__require_admin(); st public.rehab_studies%rowtype; pat public.rehab_patients%rowtype; cfg jsonb;
  region text; nprs int; grp text; e jsonb; answered jsonb; ans jsonb; reasons text[] := '{}'; screen_id uuid; seq public.rehab_study_sequence%rowtype;
  alloc_id uuid; base public.rehab_study_baseline%rowtype; method text; obtained timestamptz; ver text; ai_state text; note_text text; plan_id uuid; items jsonb;
begin
  select * into st from public.rehab_studies where status = 'recruiting' limit 1;
  if not found then raise exception 'rehab: no study is recruiting' using errcode = '22023'; end if;
  cfg := st.config;
  select * into pat from public.rehab_patients where id = p_patient_id for update;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  if pat.status <> 'pending' then raise exception 'rehab: this account is not waiting for a decision' using errcode = '22023'; end if;
  if exists (select 1 from public.rehab_study_screening where study_id = st.id and patient_id = pat.id) then
    raise exception 'rehab: this person has already been screened for the study' using errcode = '22023';
  end if;
  if jsonb_typeof(p_screen) is distinct from 'object' or jsonb_typeof(p_consent) is distinct from 'object' then
    raise exception 'rehab: the screening form is incomplete' using errcode = '22023';
  end if;

  -- eligibility, judged here from the rules
  region := p_screen ->> 'region';
  if region is null or not (cfg -> 'regions' ? region) then reasons := array_append(reasons, ('region_not_in_study')::text); end if;
  if coalesce(p_screen ->> 'nprs', '') !~ '^[0-9]{1,2}$' or (p_screen ->> 'nprs')::int > 10 then
    raise exception 'rehab: enter the baseline pain score (0 to 10)' using errcode = '22023';
  end if;
  nprs := (p_screen ->> 'nprs')::int;
  if nprs < (cfg ->> 'min_nprs')::int then reasons := array_append(reasons, ('pain_below_minimum')::text); end if;
  if pat.age_years < (cfg ->> 'age_min')::int or pat.age_years > (cfg ->> 'age_max')::int then reasons := array_append(reasons, ('age_outside_range')::text); end if;
  answered := coalesce(p_screen -> 'answers', '{}'::jsonb);
  if jsonb_typeof(answered) is distinct from 'object' then raise exception 'rehab: the screening form is incomplete' using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(cfg -> 'eligibility') loop
    ans := answered -> (e ->> 'id');
    if ans is null or jsonb_typeof(ans) <> 'boolean' then raise exception 'rehab: answer every eligibility question' using errcode = '22023'; end if;
    if (e ->> 'kind') = 'include' and ans = 'false'::jsonb then reasons := array_append(reasons, (('not_' || (e ->> 'id')))::text); end if;
    if (e ->> 'kind') = 'exclude' and ans = 'true'::jsonb then reasons := array_append(reasons, ((e ->> 'id'))::text); end if;
  end loop;

  if array_length(reasons, 1) is not null then
    insert into public.rehab_study_screening (study_id, patient_id, region, baseline_nprs, answers, outcome, reasons, screened_by)
    values (st.id, pat.id, region, nprs, answered, 'excluded', reasons, uid);
    perform public.rehab__audit('study.screened_out', 'rehab_studies', st.id, pat.id, jsonb_build_object('reasons', reasons));
    return jsonb_build_object('enrolled', false, 'reasons', reasons);
  end if;

  -- consent evidence is required for anyone who is enrolled
  method := p_consent ->> 'method';
  ver := p_consent ->> 'version';
  if coalesce((p_consent ->> 'given')::boolean, false) is not true then raise exception 'rehab: consent has not been given' using errcode = '22023'; end if;
  if method is null or method not in ('in_person_written', 'remote_recorded', 'verbal_witnessed') then raise exception 'rehab: say how consent was obtained' using errcode = '22023'; end if;
  if ver is distinct from st.consent_version then raise exception 'rehab: the consent version does not match the study' using errcode = '22023'; end if;
  if coalesce(p_consent ->> 'obtained_at', '') = '' then raise exception 'rehab: record when consent was obtained' using errcode = '22023'; end if;
  obtained := (p_consent ->> 'obtained_at')::timestamptz;
  if obtained > now() + interval '5 minutes' then raise exception 'rehab: the consent time is in the future' using errcode = '22023'; end if;
  if method = 'verbal_witnessed' and char_length(btrim(coalesce(p_consent ->> 'witness', ''))) < 2 then
    raise exception 'rehab: a witness is needed for verbal consent' using errcode = '22023';
  end if;

  -- the baseline measures are saved BEFORE the allocation list is touched (nobody is allocated without them; a trigger on the allocations repeats this rule)
  if p_baseline is null or jsonb_typeof(p_baseline) <> 'object' then
    raise exception 'rehab: save the baseline measures (RMDQ-24, pain score, PSFS, expectation) before allocation' using errcode = '22023';
  end if;
  base := public.rehab_study__save_baseline(st.id, pat.id, p_baseline, uid);

  grp := public.rehab_study__stratum(cfg, nprs);
  -- one allocation at a time per group keeps the list strictly in order
  perform pg_advisory_xact_lock(hashtextextended('rehab_study:' || st.id::text || ':' || grp, 0));
  select * into seq from public.rehab_study_sequence where study_id = st.id and stratum = grp and used_at is null order by position limit 1;
  if not found then raise exception 'rehab: the allocation list for this group is used up; load more rows' using errcode = '22023'; end if;

  insert into public.rehab_study_screening (study_id, patient_id, region, baseline_nprs, answers, outcome, reasons, screened_by)
  values (st.id, pat.id, region, nprs, answered, 'eligible', '{}', uid) returning id into screen_id;
  insert into public.rehab_study_consents (study_id, patient_id, consent_version, method, obtained_at, witness, note, recorded_by)
  values (st.id, pat.id, ver, method, obtained, nullif(btrim(coalesce(p_consent ->> 'witness', '')), ''), nullif(left(btrim(coalesce(p_consent ->> 'note', '')), 500), ''), uid);

  update public.rehab_study_sequence set used_at = now(), patient_id = pat.id where id = seq.id;
  insert into public.rehab_study_allocations (study_id, patient_id, stratum, arm, sequence_id, screening_id, allocated_by)
  values (st.id, pat.id, grp, seq.arm, seq.id, screen_id, uid) returning id into alloc_id;

  -- approve the account and set the AI switch from the arm (the guard lets this one change through)
  ai_state := case seq.arm when 'ai' then 'on' else 'off' end;
  perform set_config('rehab.study_write', '1', true);
  update public.rehab_patients
     set status = 'active', decided_by = uid, decided_at = now(), decision_note = 'Enrolled in study ' || st.code,
         ai_assist = ai_state, ai_assist_changed_at = now(), ai_assist_changed_by = uid
   where id = pat.id;
  perform set_config('rehab.study_write', '', true);

  -- the same outcome plan for both arms
  items := cfg -> 'outcome_plan';
  insert into public.rehab_outcome_plans (patient_id, items, note, created_by)
  values (pat.id, items, 'Study plan, the same for every participant (' || st.code || ')', uid) returning id into plan_id;

  -- the baseline RMDQ-24 is also the 'baseline' answer of the outcome plan, so the participant is never asked it twice (same shape the questionnaire screen saves)
  if exists (select 1 from jsonb_array_elements(items) x where x ->> 'instrument' = 'rmdq24') then
    insert into public.rehab_outcome_responses (patient_id, plan_id, instrument, instrument_version, timepoint, answers, score, language, collected_by)
    values (pat.id, plan_id, 'rmdq24', 1, 'baseline',
      jsonb_build_object('ticked', coalesce((select jsonb_agg('q' || (k + 1)::text order by k) from generate_series(0, 23) k where (base.rmdq_answers -> k) = 'true'::jsonb), '[]'::jsonb)),
      jsonb_build_object('primary', base.rmdq_score, 'parts', '{}'::jsonb, 'band', null), base.language, 'therapist');
  end if;

  perform public.rehab__audit('study.enrolled', 'rehab_study_allocations', alloc_id, pat.id,
    jsonb_build_object('study', st.code, 'stratum', grp, 'arm', seq.arm, 'sequence_position', seq.position, 'consent_method', method));
  note_text := coalesce(nullif(cfg -> 'notify' ->> (case pat.preferred_language when 'en' then 'en' else 'ru' end), ''),
    'Your account is approved and you are taking part in the research study. Your physiotherapist will guide you from here.');
  perform public.rehab__notify_patient(pat.id, 'study_enrolled', 'info', 'Your account is approved', note_text, '{}'::jsonb, '/rehabverse/me');
  return jsonb_build_object('enrolled', true, 'arm', seq.arm, 'stratum', grp, 'full_name', pat.full_name, 'phone', pat.phone,
    'preferred_language', pat.preferred_language, 'plan_id', plan_id,
    'baseline', jsonb_build_object('rmdq_score', base.rmdq_score, 'expectation', base.expectation));
end $$;

revoke all on function public.rehab_admin_study_enrol(uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.rehab_admin_study_enrol(uuid, jsonb, jsonb, jsonb) to authenticated, service_role;


-- The set-up screen, as before, but the running split by group is hidden while the study is recruiting.
create or replace function public.rehab_admin_study_overview()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare st public.rehab_studies%rowtype;
begin
  perform public.rehab__require_admin();
  select * into st from public.rehab_studies order by case status when 'recruiting' then 0 when 'draft' then 1 else 2 end, created_at desc limit 1;
  if not found then return jsonb_build_object('study', null); end if;
  return jsonb_build_object(
    'study', jsonb_build_object('id', st.id, 'code', st.code, 'title', st.title, 'version', st.version, 'status', st.status, 'config', st.config,
      'ethics_ref', st.ethics_ref, 'ethics_date', st.ethics_date, 'registry_id', st.registry_id, 'consent_version', st.consent_version,
      'sequence_source', st.sequence_source, 'frozen_at', st.frozen_at, 'frozen_hash', st.frozen_hash, 'closed_at', st.closed_at),
    'list', coalesce((select jsonb_agg(jsonb_build_object('stratum', x.stratum, 'total', x.total, 'left', x.remaining) order by x.stratum)
        from (select stratum, count(*) as total, count(*) filter (where used_at is null) as remaining
                from public.rehab_study_sequence where study_id = st.id group by stratum) x), '[]'::jsonb),
    'flow', jsonb_build_object(
      'screened', (select count(*) from public.rehab_study_screening where study_id = st.id),
      'excluded', (select count(*) from public.rehab_study_screening where study_id = st.id and outcome = 'excluded'),
      'declined', (select count(*) from public.rehab_study_screening where study_id = st.id and outcome = 'declined'),
      'allocated', (select count(*) from public.rehab_study_allocations where study_id = st.id),
      -- the running split by group stays hidden while recruiting: with permuted blocks it would tell the recruiter what comes next
      'allocated_ai', case when st.status = 'recruiting' then null else (select count(*) from public.rehab_study_allocations where study_id = st.id and arm = 'ai') end,
      'allocated_no_ai', case when st.status = 'recruiting' then null else (select count(*) from public.rehab_study_allocations where study_id = st.id and arm = 'no_ai') end,
      'deviations', (select count(*) from public.rehab_study_deviations where study_id = st.id)),
    'exclusion_reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', r.reason, 'n', r.n) order by r.n desc)
        from (select u.reason, count(*) as n from public.rehab_study_screening s, unnest(s.reasons) u (reason)
               where s.study_id = st.id and s.outcome <> 'eligible' group by u.reason) r), '[]'::jsonb));
end $$;


-- ===== 20261209120000_rehab_trial_measures.sql =====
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


-- ===== 20261210120000_rehab_trial_safety_flags.sql =====
-- RehabVerse trial integrity, steps 7 to 9 (version 2 plan).
--   * the study's primary outcome can be the therapist's time per patient per week (measured by the server)
--   * stop rules and the retention period are part of the frozen study rules; recruiting cannot start while a stop rule has no threshold
--   * the camera form check and the Roman Urdu AI stay OFF for study participants until a validation record is written (and Roman Urdu readers cannot be enrolled meanwhile,
--     so both groups are treated the same)
--   * the AI accuracy audit (omissions, errors, fabrications), done separately from the timed review, for AI histories only
--   * the staff screen can see whether a participant has withdrawn
--   * automatic release of the next day is OFF for every participant (the physiotherapist opens each day); it is part of the frozen study rules
--   * an interim manual safety check on each decision that continues the programme, until the researcher supplies the stop-rule thresholds
--   * an explicit rule: only English readers are enrolled until the Roman Urdu AI is validated
-- Not applied to production by this file being in the repository: it is applied only after the owner approves it (see PRODUCTION_STEPS.md).

-- ───────────────── the primary outcome and the new study rules ─────────────────
create or replace function public.rehab_study__check_config(p_config jsonb)
returns void language plpgsql immutable set search_path = public, pg_temp as $$
declare e jsonb; seen text[] := '{}'; prev int := -1; c int; n int;
begin
  if jsonb_typeof(p_config) is distinct from 'object' then raise exception 'rehab: study rules are missing' using errcode = '22023'; end if;
  if coalesce(p_config ->> 'age_min', '') !~ '^[0-9]{1,3}$' or coalesce(p_config ->> 'age_max', '') !~ '^[0-9]{1,3}$'
     or (p_config ->> 'age_min')::int < 18 or (p_config ->> 'age_max')::int < (p_config ->> 'age_min')::int or (p_config ->> 'age_max')::int > 110 then
    raise exception 'rehab: the age range must be between 18 and 110' using errcode = '22023';
  end if;
  if coalesce(p_config ->> 'min_nprs', '') !~ '^[0-9]{1,2}$' or (p_config ->> 'min_nprs')::int > 9 then
    raise exception 'rehab: the lowest pain score must be 0 to 9' using errcode = '22023';
  end if;
  if jsonb_typeof(p_config -> 'strata_cuts') is distinct from 'array' or jsonb_array_length(p_config -> 'strata_cuts') > 3 then
    raise exception 'rehab: use at most 3 cut points for the pain bands' using errcode = '22023';
  end if;
  for c in select x::int from jsonb_array_elements_text(p_config -> 'strata_cuts') x loop
    if c <= prev or c <= (p_config ->> 'min_nprs')::int or c > 10 then raise exception 'rehab: pain cut points must rise and sit above the lowest score' using errcode = '22023'; end if;
    prev := c;
  end loop;
  if jsonb_typeof(p_config -> 'regions') is distinct from 'array' or jsonb_array_length(p_config -> 'regions') not between 1 and 2
     or exists (select 1 from jsonb_array_elements_text(p_config -> 'regions') r where r not in ('low_back', 'neck')) then
    raise exception 'rehab: choose low back and/or neck' using errcode = '22023';
  end if;
  if jsonb_typeof(p_config -> 'eligibility') is distinct from 'array' or jsonb_array_length(p_config -> 'eligibility') not between 1 and 20 then
    raise exception 'rehab: give between 1 and 20 eligibility questions' using errcode = '22023';
  end if;
  for e in select * from jsonb_array_elements(p_config -> 'eligibility') loop
    if jsonb_typeof(e) is distinct from 'object' or coalesce(e ->> 'id', '') !~ '^[a-z][a-z0-9_]{1,30}$'
       or coalesce(e ->> 'kind', '') not in ('include', 'exclude') or char_length(btrim(coalesce(e ->> 'en', ''))) < 5 then
      raise exception 'rehab: an eligibility question is not valid' using errcode = '22023';
    end if;
    if (e ->> 'id') = any (seen) then raise exception 'rehab: an eligibility question is repeated' using errcode = '22023'; end if;
    seen := seen || (e ->> 'id');
  end loop;
  if jsonb_typeof(p_config -> 'outcome_plan') is distinct from 'array' or jsonb_array_length(p_config -> 'outcome_plan') not between 1 and 8 then
    raise exception 'rehab: choose between 1 and 8 outcome measures' using errcode = '22023';
  end if;
  seen := '{}';
  for e in select * from jsonb_array_elements(p_config -> 'outcome_plan') loop
    if jsonb_typeof(e) is distinct from 'object' or coalesce(e ->> 'instrument', '') !~ '^[a-z0-9_]{2,30}$'
       or coalesce(e ->> 'version', '') !~ '^[0-9]{1,3}$' or coalesce(e ->> 'schedule', '') not in ('standard', 'intensive', 'single') then
      raise exception 'rehab: an outcome measure is not valid' using errcode = '22023';
    end if;
    if (e ->> 'instrument') = any (seen) then raise exception 'rehab: an outcome measure is chosen twice' using errcode = '22023'; end if;
    seen := seen || (e ->> 'instrument');
  end loop;
  -- the trial's primary outcome is the therapist's time per patient per week, measured by the server (not a questionnaire); any other primary must be a chosen questionnaire
  if not (p_config -> 'primary' ? 'instrument')
     or not (p_config -> 'primary' ->> 'instrument' = 'therapist_minutes_per_week' or seen @> array[p_config -> 'primary' ->> 'instrument']) then
    raise exception 'rehab: the primary outcome must be the therapist time measure or one of the chosen outcome measures' using errcode = '22023';
  end if;
  -- stop rules: each has an id, a wording and a threshold (a whole number, or null while the researcher has not decided). Their shape is checked here; their content is the researcher's.
  if p_config ? 'stop_rules' then
    if jsonb_typeof(p_config -> 'stop_rules') is distinct from 'array' or jsonb_array_length(p_config -> 'stop_rules') > 12 then
      raise exception 'rehab: stop rules must be a list of at most 12' using errcode = '22023';
    end if;
    for e in select * from jsonb_array_elements(p_config -> 'stop_rules') loop
      if jsonb_typeof(e) is distinct from 'object' or coalesce(e ->> 'id', '') !~ '^[a-z][a-z0-9_]{1,30}$' or char_length(btrim(coalesce(e ->> 'text', ''))) < 5
         or (e ->> 'threshold' is not null and e ->> 'threshold' !~ '^[0-9]{1,3}$') then
        raise exception 'rehab: a stop rule is not valid' using errcode = '22023';
      end if;
    end loop;
  end if;
  -- the trial's fixed choices, written into the frozen rules so they cannot be changed quietly
  if p_config ? 'auto_release' and p_config ->> 'auto_release' is distinct from 'false' then
    raise exception 'rehab: automatic release of the next day must be off in the trial' using errcode = '22023';
  end if;
  if p_config ? 'enrolment_language' and p_config ->> 'enrolment_language' is distinct from 'english_only_until_roman_urdu_validated' then
    raise exception 'rehab: the enrolment language rule is not valid' using errcode = '22023';
  end if;
  if p_config ? 'retention' and (jsonb_typeof(p_config -> 'retention') is distinct from 'object'
     or (p_config -> 'retention' ->> 'years' is not null and p_config -> 'retention' ->> 'years' !~ '^[0-9]{1,2}$')) then
    raise exception 'rehab: the retention period must be a whole number of years' using errcode = '22023';
  end if;
  n := coalesce((p_config ->> 'target_per_arm')::int, 0);
  if n < 0 or n > 5000 then raise exception 'rehab: the target per arm is not valid' using errcode = '22023'; end if;
end $$;

-- Recruiting needs a registered frozen AI configuration (step 2) AND stop rules with thresholds (step 7).
create or replace function public.rehab_study_config_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'recruiting' and old.status is distinct from 'recruiting' then
    if not exists (select 1 from public.rehab_ai_config_log) then
      raise exception 'rehab: register the frozen AI configuration before recruiting starts' using errcode = '55000';
    end if;
    if jsonb_typeof(new.config -> 'stop_rules') is distinct from 'array' or jsonb_array_length(new.config -> 'stop_rules') = 0
       or exists (select 1 from jsonb_array_elements(new.config -> 'stop_rules') r where r ->> 'threshold' is null or r ->> 'text' like '%CLINICAL CONTENT%') then
      raise exception 'rehab: every stop rule needs its wording and threshold before recruiting starts' using errcode = '55000';
    end if;
    if new.config ->> 'auto_release' is distinct from 'false' then
      raise exception 'rehab: the study rules must say that automatic release of the next day is off' using errcode = '55000';
    end if;
    if new.config ->> 'enrolment_language' is distinct from 'english_only_until_roman_urdu_validated' then
      raise exception 'rehab: the study rules must state the enrolment language rule' using errcode = '55000';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.rehab_study_config_guard() from public, anon, authenticated;

-- ───────────────── features that stay OFF until a validation is recorded ─────────────────
create table if not exists public.rehab_feature_validation (
  id uuid primary key default gen_random_uuid(),
  feature text not null check (feature in ('camera', 'roman_urdu_ai')),
  record text not null check (char_length(btrim(record)) between 10 and 500),   -- what was validated, by whom, where the report is
  validated_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.rehab_feature_validation enable row level security;
revoke all on public.rehab_feature_validation from anon, authenticated;
drop trigger if exists rehab_feature_validation_append_only on public.rehab_feature_validation;
create trigger rehab_feature_validation_append_only before update or delete on public.rehab_feature_validation for each row execute function public.rehab_study_append_only();

-- Is this feature allowed for study participants? Only with a validation record (the camera also needs the study's own camera switch).
create or replace function public.rehab__feature_on(p_feature text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.rehab_feature_validation v where v.feature = p_feature)
     and (p_feature <> 'camera' or coalesce((select (s.config ->> 'camera')::boolean from public.rehab_studies s order by case s.status when 'recruiting' then 0 when 'draft' then 1 else 2 end, s.created_at desc limit 1), false))
$$;
revoke all on function public.rehab__feature_on(text) from public, anon, authenticated;

create or replace function public.rehab_admin_feature_validation_add(p_feature text, p_record text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); new_id uuid;
begin
  if p_feature not in ('camera', 'roman_urdu_ai') then raise exception 'rehab: unknown feature' using errcode = '22023'; end if;
  insert into public.rehab_feature_validation (feature, record, validated_by) values (p_feature, btrim(coalesce(p_record, '')), uid) returning id into new_id;
  perform public.rehab__audit('feature.validated', 'rehab_feature_validation', new_id, null, jsonb_build_object('feature', p_feature));
  return jsonb_build_object('id', new_id);
end $$;

create or replace function public.rehab_admin_feature_validations()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'records', coalesce((select jsonb_agg(jsonb_build_object('feature', v.feature, 'record', v.record, 'created_at', v.created_at) order by v.created_at desc) from public.rehab_feature_validation v), '[]'::jsonb),
    'on', jsonb_build_object('camera', public.rehab__feature_on('camera'), 'roman_urdu_ai', public.rehab__feature_on('roman_urdu_ai')));
end $$;

-- The gate, with two more reasons to refuse a study participant.
create or replace function public.rehab_ai_gate(p_feature text, p_endpoint text, p_patient_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  pat public.rehab_patients%rowtype;
  target public.rehab_patients%rowtype;
  alloc public.rehab_study_allocations%rowtype;
  in_study boolean := false;
  allowed boolean := false;
  why text := 'unknown';
  endpoint text := left(coalesce(nullif(btrim(p_endpoint), ''), 'unknown'), 120);
begin
  if p_feature is null or p_feature not in ('intake', 'coach', 'checkin', 'camera', 'public_assistant', 'staff_polish', 'selftest') then
    return jsonb_build_object('allowed', false, 'in_study', false);
  end if;

  if p_feature = 'selftest' then
    return jsonb_build_object('allowed', coalesce(public.is_admin(), false), 'in_study', false);
  end if;

  if p_feature = 'public_assistant' then
    if uid is null then return jsonb_build_object('allowed', true, 'in_study', false); end if;     -- an anonymous visitor: nobody to look up
    select * into pat from public.rehab_patients where user_id = uid;
    if found and exists (select 1 from public.rehab_study_allocations a where a.patient_id = pat.id) then
      insert into public.rehab_ai_gate_log (patient_id, participant_code, feature, endpoint, kind, reason)
      values (pat.id, pat.reference_code, p_feature, endpoint, 'blocked', 'enrolled_participant');
      return jsonb_build_object('allowed', false, 'patient_id', pat.id, 'participant_code', pat.reference_code, 'in_study', true);
    end if;
    return jsonb_build_object('allowed', true, 'in_study', false);
  end if;

  if uid is null then return jsonb_build_object('allowed', false, 'in_study', false); end if;

  if p_feature = 'staff_polish' then
    if not coalesce(public.is_admin(), false) then return jsonb_build_object('allowed', false, 'in_study', false); end if;
    select * into target from public.rehab_patients where id = p_patient_id;
    if not found then return jsonb_build_object('allowed', false, 'in_study', false); end if;
    select * into alloc from public.rehab_study_allocations where patient_id = target.id;
    in_study := found;
    if in_study and alloc.arm <> 'ai' then
      insert into public.rehab_ai_gate_log (patient_id, participant_code, actor_id, feature, endpoint, kind, reason)
      values (target.id, target.reference_code, uid, p_feature, endpoint, 'blocked', 'allocated_to_group_b');
      return jsonb_build_object('allowed', false, 'patient_id', target.id, 'participant_code', target.reference_code, 'in_study', true);
    end if;
    if in_study and target.ai_assist <> 'on' then
      insert into public.rehab_ai_gate_log (patient_id, participant_code, actor_id, feature, endpoint, kind, reason)
      values (target.id, target.reference_code, uid, p_feature, endpoint, 'blocked', 'ai_switch_off');
      return jsonb_build_object('allowed', false, 'patient_id', target.id, 'participant_code', target.reference_code, 'in_study', true);
    end if;
    return jsonb_build_object('allowed', true, 'patient_id', target.id, 'participant_code', target.reference_code, 'in_study', in_study);
  end if;

  -- the study AI features: the signed-in participant
  select * into pat from public.rehab_patients where user_id = uid;
  if not found then return jsonb_build_object('allowed', false, 'in_study', false); end if;
  select * into alloc from public.rehab_study_allocations where patient_id = pat.id;
  in_study := found;
  if pat.status <> 'active' then why := 'account_not_active';
  elsif in_study and alloc.arm <> 'ai' then why := 'allocated_to_group_b';
  elsif pat.ai_assist <> 'on' then why := 'ai_switch_off';
  elsif in_study and p_feature = 'camera' and not public.rehab__feature_on('camera') then why := 'camera_not_validated';
  elsif in_study and pat.preferred_language = 'ru' and not public.rehab__feature_on('roman_urdu_ai') then why := 'roman_urdu_not_validated';
  else allowed := true; end if;

  if not allowed then
    insert into public.rehab_ai_gate_log (patient_id, participant_code, feature, endpoint, kind, reason)
    values (pat.id, pat.reference_code, p_feature, endpoint, 'blocked', why);
  end if;
  return jsonb_build_object('allowed', allowed, 'patient_id', pat.id, 'participant_code', pat.reference_code, 'in_study', in_study);
end $$;

-- Both groups are treated the same: while the Roman Urdu AI is not validated, a participant who reads Roman Urdu cannot be enrolled (Group A could not use the AI in their language).
create or replace function public.rehab_study_allocation_language() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare lang text;
begin
  select preferred_language into lang from public.rehab_patients where id = new.patient_id;
  if lang = 'ru' and not public.rehab__feature_on('roman_urdu_ai') then
    raise exception 'rehab: the Roman Urdu AI has not been validated, so Roman Urdu participants cannot be enrolled yet' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_study_allocation_language() from public, anon, authenticated;
drop trigger if exists rehab_study_allocation_language on public.rehab_study_allocations;
create trigger rehab_study_allocation_language before insert on public.rehab_study_allocations for each row execute function public.rehab_study_allocation_language();

-- What the screens may offer: the same two booleans for everyone (no group, no patient data). The camera button is drawn only when the database would accept the camera record.
create or replace function public.rehab_my_features() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('camera', public.rehab__feature_on('camera'), 'roman_urdu_ai', public.rehab__feature_on('roman_urdu_ai'))
$$;
revoke all on function public.rehab_my_features() from public, anon;
grant execute on function public.rehab_my_features() to authenticated, service_role;

-- ───────────────── automatic release is off for participants ─────────────────
-- The physiotherapist opens every day. A participant's programme cannot use the "auto-release after safe feedback" rule: a programme that has it is switched to the clinician-approval rule
-- when the participant is enrolled (recorded in the audit log), and a new or edited programme for a participant cannot choose it.
create or replace function public.rehab_programme_no_autorelease() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.unlock_mode <> 'admin_approval' and exists (select 1 from public.rehab_study_allocations a where a.patient_id = new.patient_id) then
    raise exception 'rehab: automatic release of the next day is off for study participants; the physiotherapist opens each day' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.rehab_programme_no_autorelease() from public, anon, authenticated;
drop trigger if exists rehab_programme_no_autorelease on public.rehab_programmes;
create trigger rehab_programme_no_autorelease before insert or update of unlock_mode on public.rehab_programmes for each row execute function public.rehab_programme_no_autorelease();

create or replace function public.rehab_allocation_no_autorelease() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin
  for r in select id from public.rehab_programmes where patient_id = new.patient_id and unlock_mode <> 'admin_approval' loop
    update public.rehab_programmes set unlock_mode = 'admin_approval' where id = r.id;
    perform public.rehab__audit('programme.autorelease_switched_off', 'rehab_programmes', r.id, new.patient_id, jsonb_build_object('reason', 'enrolled in the study'));
  end loop;
  return new;
end $$;
revoke all on function public.rehab_allocation_no_autorelease() from public, anon, authenticated;
drop trigger if exists rehab_allocation_no_autorelease on public.rehab_study_allocations;
create trigger rehab_allocation_no_autorelease before insert on public.rehab_study_allocations for each row execute function public.rehab_allocation_no_autorelease();

-- ───────────────── interim manual safety check (until the stop-rule thresholds are supplied) ─────────────────
-- A decision that CONTINUES a participant's programme (progress, maintain, regress, modify) must carry the physiotherapist's confirmation that they read the pain scores, the
-- unusual-symptom note and the safety flags in the feedback. Pausing, reassessing and discontinuing need no confirmation (they are the safe choices).
create or replace function public.rehab_review_manual_check() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.reviewer_id is not null and new.decision in ('progress', 'maintain', 'regress', 'modify')
     and exists (select 1 from public.rehab_study_allocations a where a.patient_id = new.patient_id)
     and coalesce(new.suggestion ->> 'manual_safety_check', '') <> 'true' then
    raise exception 'rehab: confirm that you read the pain and symptom answers in this feedback before continuing a study participant' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.rehab_review_manual_check() from public, anon, authenticated;
drop trigger if exists rehab_review_manual_check on public.rehab_reviews;
create trigger rehab_review_manual_check before insert on public.rehab_reviews for each row execute function public.rehab_review_manual_check();

-- ───────────────── the AI accuracy audit ─────────────────
-- A second look at an AI-organised history: the patient's own words beside the AI's summary, and three counts. It is NOT part of the timed review (so it does not add to the
-- therapist's minutes in one group only), and it exists only for histories an AI organised, which only Group A can have. Appended once per history; never edited.
create table if not exists public.rehab_ai_accuracy_audits (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null unique references public.rehab_assessments (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  conversation_id uuid not null references public.rehab_ai_conversations (id) on delete restrict,
  omissions smallint not null check (omissions between 0 and 50),       -- said by the patient, missing from the AI's summary
  errors smallint not null check (errors between 0 and 50),             -- in the summary, but wrong
  fabrications smallint not null check (fabrications between 0 and 50), -- in the summary, never said by the patient
  note text check (char_length(note) <= 500),
  audited_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.rehab_ai_accuracy_audits enable row level security;
revoke all on public.rehab_ai_accuracy_audits from anon, authenticated;
drop trigger if exists rehab_ai_accuracy_audits_append_only on public.rehab_ai_accuracy_audits;
create trigger rehab_ai_accuracy_audits_append_only before update or delete on public.rehab_ai_accuracy_audits for each row execute function public.rehab_study_append_only();

create or replace function public.rehab_admin_ai_audit_save(p_assessment_id uuid, p_omissions int, p_errors int, p_fabrications int, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); a public.rehab_assessments%rowtype; conv public.rehab_ai_conversations%rowtype; alloc public.rehab_study_allocations%rowtype; new_id uuid;
begin
  select * into a from public.rehab_assessments where id = p_assessment_id;
  if not found then raise exception 'rehab: history not found' using errcode = 'P0002'; end if;
  select * into conv from public.rehab_ai_conversations c where c.assessment_id = a.id and c.kind = 'intake' order by c.created_at desc limit 1;
  if not found then raise exception 'rehab: no AI organised this history, so there is nothing to audit' using errcode = '22023'; end if;
  select * into alloc from public.rehab_study_allocations where patient_id = a.patient_id;
  if found and alloc.arm <> 'ai' then raise exception 'rehab: this participant is not in the AI group' using errcode = '22023'; end if;
  if p_omissions is null or p_errors is null or p_fabrications is null or least(p_omissions, p_errors, p_fabrications) < 0 or greatest(p_omissions, p_errors, p_fabrications) > 50 then
    raise exception 'rehab: counts must be between 0 and 50' using errcode = '22023';
  end if;
  insert into public.rehab_ai_accuracy_audits (assessment_id, patient_id, conversation_id, omissions, errors, fabrications, note, audited_by)
  values (a.id, a.patient_id, conv.id, p_omissions, p_errors, p_fabrications, nullif(left(btrim(coalesce(p_note, '')), 500), ''), uid)
  on conflict (assessment_id) do nothing returning id into new_id;
  if new_id is null then raise exception 'rehab: this history has already been audited' using errcode = '23505'; end if;
  perform public.rehab__audit('ai.accuracy_audit', 'rehab_ai_accuracy_audits', new_id, a.patient_id, jsonb_build_object('omissions', p_omissions, 'errors', p_errors, 'fabrications', p_fabrications));
  return jsonb_build_object('id', new_id);
end $$;

-- The audit of one patient's AI histories (null if none) and, for staff, the list of AI histories still waiting for an audit.
create or replace function public.rehab_admin_ai_audit_for(p_assessment_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return (select jsonb_build_object('omissions', x.omissions, 'errors', x.errors, 'fabrications', x.fabrications, 'note', x.note, 'created_at', x.created_at)
            from public.rehab_ai_accuracy_audits x where x.assessment_id = p_assessment_id);
end $$;

create or replace function public.rehab_admin_ai_audit_summary()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'audited', (select count(*) from public.rehab_ai_accuracy_audits),
    'waiting', (select count(distinct c.assessment_id) from public.rehab_ai_conversations c where c.kind = 'intake' and c.assessment_id is not null
                  and not exists (select 1 from public.rehab_ai_accuracy_audits x where x.assessment_id = c.assessment_id)),
    'omissions', (select coalesce(sum(omissions), 0) from public.rehab_ai_accuracy_audits),
    'errors', (select coalesce(sum(errors), 0) from public.rehab_ai_accuracy_audits),
    'fabrications', (select coalesce(sum(fabrications), 0) from public.rehab_ai_accuracy_audits));
end $$;

-- ───────────────── staff: has this participant withdrawn? ─────────────────
create or replace function public.rehab_admin_study_patient(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare a public.rehab_study_allocations%rowtype;
begin
  perform public.rehab__require_admin();
  select * into a from public.rehab_study_allocations where patient_id = p_patient_id;
  if not found then return jsonb_build_object('enrolled', false); end if;
  return jsonb_build_object('enrolled', true, 'arm', a.arm, 'stratum', a.stratum, 'allocated_at', a.allocated_at,
    'withdrawn_ai', exists (select 1 from public.rehab_study_withdrawals w where w.patient_id = p_patient_id and w.scope = 'ai_only'),
    'withdrawn_study', exists (select 1 from public.rehab_study_withdrawals w where w.patient_id = p_patient_id and w.scope = 'study'),
    'deviations', coalesce((select jsonb_agg(jsonb_build_object('received_ai', d.received_ai, 'reason', d.reason, 'recorded_at', d.recorded_at) order by d.recorded_at)
        from public.rehab_study_deviations d where d.patient_id = p_patient_id), '[]'::jsonb));
end $$;

-- The monitor: with a therapist-time primary outcome, completeness of the questionnaire follow-up is counted on the RMDQ-24.
create or replace function public.rehab_admin_study_monitor()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare st public.rehab_studies%rowtype; prim text; prim_tp text; tps jsonb := '{"baseline":0,"w1":7,"w2":14,"w4":28,"w6":42,"w12":84}'::jsonb; threshold int;
begin
  perform public.rehab__require_admin();
  select * into st from public.rehab_studies order by case status when 'recruiting' then 0 when 'draft' then 1 else 2 end, created_at desc limit 1;
  if not found then return jsonb_build_object('study', null); end if;
  prim := coalesce(st.config -> 'primary' ->> 'instrument', 'rmdq24');
  -- when the primary outcome is the therapist's time (measured by the server, not a questionnaire), follow-up completeness is tracked on the RMDQ-24
  if prim = 'therapist_minutes_per_week' then prim := 'rmdq24'; end if;
  prim_tp := coalesce(st.config -> 'primary' ->> 'timepoint', 'w12');
  threshold := greatest(1, coalesce((st.config ->> 'safety_review_after')::int, 1));
  return (
    with alloc as (
      select a.patient_id, a.arm, a.stratum, a.allocated_at, s.baseline_nprs, p.age_years, p.sex
        from public.rehab_study_allocations a
        join public.rehab_study_screening s on s.id = a.screening_id
        join public.rehab_patients p on p.id = a.patient_id
       where a.study_id = st.id),
    latest_sr as (
      select distinct on (r.adverse_event_id) r.* from public.rehab_safety_reports r join alloc on alloc.patient_id = r.patient_id
       order by r.adverse_event_id, r.version desc),
    tp_list as (select key as tp, (value #>> '{}')::int as days from jsonb_each(tps) where key in ('baseline', 'w2', 'w6', 'w12') or key = prim_tp)
    select jsonb_build_object(
      'study', jsonb_build_object('code', st.code, 'status', st.status, 'primary', prim, 'primary_timepoint', prim_tp, 'target_per_arm', coalesce((st.config ->> 'target_per_arm')::int, 0)),
      'recruitment', jsonb_build_object(
        'allocated', (select count(*) from alloc),
        'by_arm', jsonb_build_object('ai', (select count(*) from alloc where arm = 'ai'), 'no_ai', (select count(*) from alloc where arm = 'no_ai')),
        'first_at', (select min(allocated_at) from alloc), 'last_at', (select max(allocated_at) from alloc),
        'by_month', coalesce((select jsonb_agg(jsonb_build_object('month', m, 'n', n) order by m)
                              from (select to_char(allocated_at at time zone 'Asia/Karachi', 'YYYY-MM') as m, count(*) as n from alloc group by 1) x), '[]'::jsonb)),
      -- follow-up completeness of the primary outcome: due (its window has opened) and collected, by arm; never the scores
      'followup', coalesce((select jsonb_agg(jsonb_build_object('timepoint', t.tp,
          'ai_due', (select count(*) from alloc where arm = 'ai' and allocated_at + make_interval(days => t.days) <= now()),
          'ai_done', (select count(*) from alloc join public.rehab_outcome_responses r on r.patient_id = alloc.patient_id and r.instrument = prim and r.timepoint = t.tp where arm = 'ai'),
          'no_ai_due', (select count(*) from alloc where arm = 'no_ai' and allocated_at + make_interval(days => t.days) <= now()),
          'no_ai_done', (select count(*) from alloc join public.rehab_outcome_responses r on r.patient_id = alloc.patient_id and r.instrument = prim and r.timepoint = t.tp where arm = 'no_ai')
        ) order by t.days) from tp_list t), '[]'::jsonb),
      -- missing the primary outcome two weeks after its window opened
      'lost_primary', jsonb_build_object(
        'ai', (select count(*) from alloc where arm = 'ai' and allocated_at + make_interval(days => (tps ->> prim_tp)::int + 14) <= now()
                 and not exists (select 1 from public.rehab_outcome_responses r where r.patient_id = alloc.patient_id and r.instrument = prim and r.timepoint = prim_tp)),
        'no_ai', (select count(*) from alloc where arm = 'no_ai' and allocated_at + make_interval(days => (tps ->> prim_tp)::int + 14) <= now()
                 and not exists (select 1 from public.rehab_outcome_responses r where r.patient_id = alloc.patient_id and r.instrument = prim and r.timepoint = prim_tp))),
      'discontinued', jsonb_build_object(
        'ai', (select count(distinct alloc.patient_id) from alloc join public.rehab_programmes pr on pr.patient_id = alloc.patient_id where arm = 'ai' and pr.status = 'discontinued'),
        'no_ai', (select count(distinct alloc.patient_id) from alloc join public.rehab_programmes pr on pr.patient_id = alloc.patient_id where arm = 'no_ai' and pr.status = 'discontinued')),
      'balance', coalesce((select jsonb_agg(jsonb_build_object('arm', arm, 'n', n, 'age_mean', age_mean, 'age_sd', age_sd, 'nprs_mean', nprs_mean, 'nprs_sd', nprs_sd,
            'female', female, 'male', male, 'strata', strata) order by arm)
          from (select arm, count(*) as n, round(avg(age_years)::numeric, 1) as age_mean, round(stddev_samp(age_years)::numeric, 1) as age_sd,
                       round(avg(baseline_nprs)::numeric, 1) as nprs_mean, round(stddev_samp(baseline_nprs)::numeric, 1) as nprs_sd,
                       count(*) filter (where sex = 'female') as female, count(*) filter (where sex = 'male') as male,
                       (select jsonb_object_agg(stratum, k) from (select stratum, count(*) as k from alloc a2 where a2.arm = alloc.arm group by stratum) z) as strata
                  from alloc group by arm) b), '[]'::jsonb),
      'deviations', jsonb_build_object(
        'ai_override', (select count(*) from public.rehab_study_deviations where study_id = st.id),
        'other', coalesce((select jsonb_object_agg(kind, n) from (select kind, count(*) as n from public.rehab_study_protocol_deviations where study_id = st.id group by kind) d), '{}'::jsonb)),
      'safety', jsonb_build_object(
        'adverse_events', jsonb_build_object(
          'ai', (select count(*) from public.rehab_adverse_events e join alloc on alloc.patient_id = e.patient_id where arm = 'ai' and e.created_at >= alloc.allocated_at),
          'no_ai', (select count(*) from public.rehab_adverse_events e join alloc on alloc.patient_id = e.patient_id where arm = 'no_ai' and e.created_at >= alloc.allocated_at)),
        'serious', jsonb_build_object(
          'ai', (select count(*) from latest_sr r join alloc on alloc.patient_id = r.patient_id where arm = 'ai' and r.serious),
          'no_ai', (select count(*) from latest_sr r join alloc on alloc.patient_id = r.patient_id where arm = 'no_ai' and r.serious)),
        'serious_related', (select count(*) from latest_sr r where r.serious and r.relatedness in ('possible', 'probable', 'definite')),
        'not_assessed', (select count(*) from public.rehab_adverse_events e join alloc on alloc.patient_id = e.patient_id
                          where e.created_at >= alloc.allocated_at and not exists (select 1 from public.rehab_safety_reports r where r.adverse_event_id = e.id)),
        'overdue', (select count(*) from latest_sr r where r.report_due_at is not null and r.ethics_reported_at is null and r.report_due_at < now()),
        'due_soon', (select count(*) from latest_sr r where r.report_due_at is not null and r.ethics_reported_at is null and r.report_due_at >= now() and r.report_due_at < now() + interval '3 days'),
        'review_threshold', threshold,
        'review_needed', (select count(*) from latest_sr r where r.serious and r.relatedness in ('possible', 'probable', 'definite')) >= threshold)
    ));
end $$;
revoke all on function public.rehab_admin_study_monitor() from public, anon;
grant execute on function public.rehab_admin_study_monitor() to authenticated, service_role;

-- ───────────────── go-live facts the database knows (the app adds the ones only the code knows) ─────────────────
create or replace function public.rehab_admin_study_readiness()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare st public.rehab_studies%rowtype;
begin
  perform public.rehab__require_admin();
  select * into st from public.rehab_studies order by case status when 'recruiting' then 0 when 'draft' then 1 else 2 end, created_at desc limit 1;
  return jsonb_build_object(
    'study', st.code, 'status', st.status,
    'primary', st.config -> 'primary' ->> 'instrument',
    'stop_rules_total', coalesce(jsonb_array_length(st.config -> 'stop_rules'), 0),
    'stop_rules_set', coalesce((select count(*) from jsonb_array_elements(st.config -> 'stop_rules') r where r ->> 'threshold' is not null and r ->> 'text' not like '%CLINICAL CONTENT%'), 0),
    'retention_years', st.config -> 'retention' -> 'years',
    'auto_release_off', st.config ->> 'auto_release' = 'false',
    'english_only_rule', st.config ->> 'enrolment_language' = 'english_only_until_roman_urdu_validated',
    'consent_version', st.consent_version, 'ethics_ref', st.ethics_ref,
    'ai_config_registered', exists (select 1 from public.rehab_ai_config_log),
    'assessor_named', exists (select 1 from public.rehab_study_assessors where active),
    'keyholder_named', exists (select 1 from public.rehab_study_keyholders where active),
    'camera_on', public.rehab__feature_on('camera'), 'roman_urdu_ai_on', public.rehab__feature_on('roman_urdu_ai'));
end $$;

do $$
declare f text;
begin
  foreach f in array array['rehab_admin_feature_validation_add(text, text)', 'rehab_admin_feature_validations()', 'rehab_admin_ai_audit_save(uuid, integer, integer, integer, text)',
    'rehab_admin_ai_audit_for(uuid)', 'rehab_admin_ai_audit_summary()', 'rehab_admin_study_patient(uuid)', 'rehab_admin_study_readiness()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  revoke all on function public.rehab_ai_gate(text, text, uuid) from public, anon;
  grant execute on function public.rehab_ai_gate(text, text, uuid) to authenticated, service_role;
  revoke all on function public.rehab_study__check_config(jsonb) from public, anon, authenticated;
end $$;


-- ===== 20261211120000_rehab_dp_assessment.sql =====
-- RehabVerse trial: DRAFT record of the baseline McKenzie-based assessment (repeated movements, directional preference, centralization, peripheralization)
-- and of the assessing therapist's credential. For Dr. Raza's review: every field below is a proposal; the clinical wording of the options is hers to confirm.
--
-- What it does:
--   * stores one assessment per participant (corrections are new revisions; nothing is edited or deleted);
--   * works out the programme pathway from the result: a directional preference (extension, flexion, lateral left or right) is "dp_positive",
--     no directional preference is "no_dp" (the standardized alternative active programme: nobody is forced into extension or flexion);
--   * records how the therapist is qualified, so the study can say "McKenzie" only where that is true and otherwise "McKenzie-informed".
-- It does not change allocation, the AI gate or any existing function, and it is not applied to production by this file being in the repository.

create table if not exists public.rehab_study_dp_assessment (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  revision integer not null check (revision >= 1),
  -- repeated movements tested: each {movement, pain_before 0-10, pain_after 0-10, effect}; effect says what the symptoms did
  movements jsonb not null check (jsonb_typeof(movements) = 'array' and jsonb_array_length(movements) between 1 and 12),
  directional_preference text not null check (directional_preference in ('extension', 'flexion', 'lateral_left', 'lateral_right', 'none')),
  centralization text not null check (centralization in ('yes', 'no', 'not_assessed')),
  peripheralization text not null check (peripheralization in ('yes', 'no', 'not_assessed')),
  most_distal_before text not null check (most_distal_before in ('central_back', 'buttock', 'thigh', 'below_knee', 'no_leg_symptoms')),
  most_distal_after text not null check (most_distal_after in ('central_back', 'buttock', 'thigh', 'below_knee', 'no_leg_symptoms')),
  pathway text not null check (pathway in ('dp_positive', 'no_dp')),
  assessor_credential text not null check (assessor_credential in ('mckenzie_credentialed', 'mckenzie_diploma', 'mckenzie_trained_not_credentialed', 'not_mckenzie_trained')),
  assessor_note text check (assessor_note is null or char_length(assessor_note) <= 500),
  recorded_by uuid not null references auth.users (id) on delete restrict,
  recorded_at timestamptz not null default now(),
  unique (study_id, patient_id, revision)
);
alter table public.rehab_study_dp_assessment enable row level security;
revoke all on public.rehab_study_dp_assessment from anon, authenticated;
drop trigger if exists rehab_study_dp_assessment_append_only on public.rehab_study_dp_assessment;
create trigger rehab_study_dp_assessment_append_only before update or delete on public.rehab_study_dp_assessment
  for each row execute function public.rehab_study_append_only();

-- Saves one assessment (a new revision if one exists). Staff only. The pathway is worked out here from the directional preference; the browser's word is not used.
-- The result never contains the group (A or B).
create or replace function public.rehab_admin_dp_save(p_patient_id uuid, p_in jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.rehab__require_admin(); a public.rehab_study_allocations%rowtype; mv jsonb; rev int; dp text; cent text; peri text; d0 text; d1 text; cred text; pth text; note_text text;
begin
  select * into a from public.rehab_study_allocations where patient_id = p_patient_id;
  if not found then raise exception 'rehab: this person is not enrolled in the study' using errcode = '22023'; end if;
  if jsonb_typeof(p_in) is distinct from 'object' then raise exception 'rehab: the assessment is incomplete' using errcode = '22023'; end if;
  mv := p_in -> 'movements';
  if jsonb_typeof(mv) is distinct from 'array' or jsonb_array_length(mv) not between 1 and 12 then
    raise exception 'rehab: record at least one repeated movement (up to 12)' using errcode = '22023';
  end if;
  for i in 0 .. jsonb_array_length(mv) - 1 loop
    if jsonb_typeof(mv -> i) is distinct from 'object'
       or coalesce(mv -> i ->> 'movement', '') !~ '^[a-z][a-z0-9_]{2,40}$'
       or coalesce(mv -> i ->> 'pain_before', '') !~ '^([0-9]|10)$' or coalesce(mv -> i ->> 'pain_after', '') !~ '^([0-9]|10)$'
       or coalesce(mv -> i ->> 'effect', '') not in ('better', 'worse', 'no_change', 'centralizing', 'peripheralizing') then
      raise exception 'rehab: a repeated movement is not complete (movement, pain before and after 0 to 10, effect)' using errcode = '22023';
    end if;
  end loop;
  dp := p_in ->> 'directional_preference'; cent := p_in ->> 'centralization'; peri := p_in ->> 'peripheralization';
  d0 := p_in ->> 'most_distal_before'; d1 := p_in ->> 'most_distal_after'; cred := p_in ->> 'assessor_credential';
  if dp is null or dp not in ('extension', 'flexion', 'lateral_left', 'lateral_right', 'none') then raise exception 'rehab: choose the directional preference (or none)' using errcode = '22023'; end if;
  if cent is null or cent not in ('yes', 'no', 'not_assessed') then raise exception 'rehab: record centralization (yes, no or not assessed)' using errcode = '22023'; end if;
  if peri is null or peri not in ('yes', 'no', 'not_assessed') then raise exception 'rehab: record peripheralization (yes, no or not assessed)' using errcode = '22023'; end if;
  if d0 is null or d1 is null or d0 not in ('central_back', 'buttock', 'thigh', 'below_knee', 'no_leg_symptoms') or d1 not in ('central_back', 'buttock', 'thigh', 'below_knee', 'no_leg_symptoms') then
    raise exception 'rehab: record the most distal symptom before and after the movements' using errcode = '22023';
  end if;
  if cred is null or cred not in ('mckenzie_credentialed', 'mckenzie_diploma', 'mckenzie_trained_not_credentialed', 'not_mckenzie_trained') then
    raise exception 'rehab: record how the assessing therapist is qualified' using errcode = '22023';
  end if;
  note_text := nullif(btrim(coalesce(p_in ->> 'assessor_note', '')), '');
  if note_text is not null and char_length(note_text) > 500 then raise exception 'rehab: the note is too long (500 characters)' using errcode = '22023'; end if;
  pth := case when dp = 'none' then 'no_dp' else 'dp_positive' end;
  select coalesce(max(revision), 0) + 1 into rev from public.rehab_study_dp_assessment where study_id = a.study_id and patient_id = p_patient_id;
  insert into public.rehab_study_dp_assessment (study_id, patient_id, revision, movements, directional_preference, centralization, peripheralization, most_distal_before, most_distal_after, pathway, assessor_credential, assessor_note, recorded_by)
  values (a.study_id, p_patient_id, rev, mv, dp, cent, peri, d0, d1, pth, cred, note_text, uid);
  return jsonb_build_object('saved', true, 'revision', rev, 'pathway', pth);
end $$;

-- The latest assessment and how many revisions exist. Staff only; no group in the result.
create or replace function public.rehab_admin_dp_get(p_patient_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp stable as $$
declare r public.rehab_study_dp_assessment%rowtype; n int;
begin
  perform public.rehab__require_admin();
  select * into r from public.rehab_study_dp_assessment where patient_id = p_patient_id order by revision desc limit 1;
  if not found then return jsonb_build_object('recorded', false); end if;
  select count(*) into n from public.rehab_study_dp_assessment where patient_id = p_patient_id;
  return jsonb_build_object('recorded', true, 'revision', r.revision, 'revisions', n, 'movements', r.movements, 'directional_preference', r.directional_preference,
    'centralization', r.centralization, 'peripheralization', r.peripheralization, 'most_distal_before', r.most_distal_before, 'most_distal_after', r.most_distal_after,
    'pathway', r.pathway, 'assessor_credential', r.assessor_credential, 'assessor_note', r.assessor_note, 'recorded_at', r.recorded_at);
end $$;

revoke all on function public.rehab_admin_dp_save(uuid, jsonb) from public, anon;
grant execute on function public.rehab_admin_dp_save(uuid, jsonb) to authenticated, service_role;
revoke all on function public.rehab_admin_dp_get(uuid) from public, anon;
grant execute on function public.rehab_admin_dp_get(uuid) to authenticated, service_role;


-- ===== 20261212120000_rehab_research_mode.sql =====
-- Research mode switch (pause / resume).
-- OFF: the study is paused. No new enrolment or randomisation; new accounts are approved as ordinary clinic patients; the camera and AI follow the
--      normal (non-study) rules for people who are NOT in the study. People already enrolled keep the study rules at all times (Group B never gets an AI).
-- ON : exactly as before (default; nothing changes until an admin turns it off).
-- Every change is written to an append-only log (who, when, why) and to the audit log. Only an admin (not an assessor) can change it.
create table if not exists public.rehab_research_mode (
  singleton boolean primary key default true check (singleton),
  is_on boolean not null default true,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null
);
insert into public.rehab_research_mode (singleton, is_on) values (true, true) on conflict (singleton) do nothing;
alter table public.rehab_research_mode enable row level security;
revoke all on public.rehab_research_mode from anon, authenticated;

create table if not exists public.rehab_research_mode_log (
  id uuid primary key default gen_random_uuid(),
  is_on boolean not null,
  reason text not null check (char_length(btrim(reason)) between 5 and 300),
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
alter table public.rehab_research_mode_log enable row level security;
revoke all on public.rehab_research_mode_log from anon, authenticated;
drop trigger if exists rehab_research_mode_log_append_only on public.rehab_research_mode_log;
create trigger rehab_research_mode_log_append_only before update or delete on public.rehab_research_mode_log for each row execute function public.rehab_study_append_only();

create or replace function public.rehab__research_mode_on() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select is_on from public.rehab_research_mode where singleton), true)
$$;
revoke all on function public.rehab__research_mode_on() from public, anon, authenticated;

-- Admin reads / sets the switch.
create or replace function public.rehab_admin_research_mode()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'on', public.rehab__research_mode_on(),
    'recruiting', exists (select 1 from public.rehab_studies where status = 'recruiting'),
    'enrolled', (select count(*) from public.rehab_study_allocations),
    'changed_at', (select changed_at from public.rehab_research_mode where singleton),
    'log', coalesce((select jsonb_agg(jsonb_build_object('on', l.is_on, 'reason', l.reason, 'at', l.changed_at) order by l.changed_at desc)
                       from (select * from public.rehab_research_mode_log order by changed_at desc limit 10) l), '[]'::jsonb));
end $$;
revoke all on function public.rehab_admin_research_mode() from public, anon;
grant execute on function public.rehab_admin_research_mode() to authenticated, service_role;

create or replace function public.rehab_admin_set_research_mode(p_on boolean, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); why text := btrim(coalesce(p_reason, ''));
begin
  if p_on is null then raise exception 'rehab: choose on or off' using errcode = '22023'; end if;
  if char_length(why) < 5 then raise exception 'rehab: give a short reason' using errcode = '22023'; end if;
  update public.rehab_research_mode set is_on = p_on, changed_at = now(), changed_by = uid where singleton;
  insert into public.rehab_research_mode_log (is_on, reason, changed_by) values (p_on, left(why, 300), uid);
  perform public.rehab__audit(case when p_on then 'research_mode.on' else 'research_mode.off' end, 'rehab_research_mode', null, null, jsonb_build_object('reason', left(why, 300)));
  return jsonb_build_object('on', p_on);
end $$;
revoke all on function public.rehab_admin_set_research_mode(boolean, text) from public, anon;
grant execute on function public.rehab_admin_set_research_mode(boolean, text) to authenticated, service_role;

-- Approval: the "a study is recruiting, enrol instead" rule applies only while research mode is ON.
create or replace function public.rehab_admin_decide_patient(p_patient_id uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype; next_status text; st public.rehab_studies%rowtype; screened text;
begin
  perform public.rehab__require_admin();
  if p_decision not in ('approve', 'reject') then raise exception 'rehab: unknown decision' using errcode = '22023'; end if;
  select * into pat from public.rehab_patients where id = p_patient_id for update;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  if pat.status not in ('pending', 'rejected') then
    raise exception 'rehab: this account is not waiting for a decision' using errcode = '22023';
  end if;
  select * into st from public.rehab_studies where status = 'recruiting' limit 1;
  if found and public.rehab__research_mode_on() then
    select outcome into screened from public.rehab_study_screening where study_id = st.id and patient_id = pat.id;
    if p_decision = 'approve' and screened is distinct from 'excluded' and screened is distinct from 'declined' then
      raise exception 'rehab: a study is recruiting; approve this person through study enrolment' using errcode = '22023';
    end if;
    if p_decision = 'reject' and screened is null then
      insert into public.rehab_study_screening (study_id, patient_id, outcome, reasons, note, screened_by)
      values (st.id, pat.id, 'excluded', array['rejected_at_approval'], nullif(left(btrim(coalesce(p_note, '')), 500), ''), auth.uid());
    end if;
  end if;
  next_status := case p_decision when 'approve' then 'active' else 'rejected' end;
  update public.rehab_patients
     set status = next_status, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = pat.id;
  perform public.rehab__audit('patient.' || p_decision, 'patient', pat.id, pat.id, jsonb_build_object('note', left(coalesce(p_note, ''), 500)));
  return jsonb_build_object('id', pat.id, 'status', next_status, 'full_name', pat.full_name, 'phone', pat.phone, 'preferred_language', pat.preferred_language);
end $$;

-- Enrolment is refused while research mode is OFF: a trigger on the allocation list, so no code path can randomise a person while paused.
create or replace function public.rehab_study__paused_no_allocation() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.rehab__research_mode_on() then
    raise exception 'rehab: research mode is off; turn it on to enrol' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_study__paused_no_allocation() from public, anon, authenticated;
drop trigger if exists rehab_study_paused_no_allocation on public.rehab_study_allocations;
create trigger rehab_study_paused_no_allocation before insert on public.rehab_study_allocations
  for each row execute function public.rehab_study__paused_no_allocation();


-- ===== 20261219090000_rehab_women_logs.sql =====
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


-- ===== Standalone defaults =====
-- This product starts with research switched OFF: no enrolment, no randomisation, new accounts are ordinary clinic patients. The owner turns it on
-- (Admin > Research room) only after her own ethics approval, consent text and AI configuration are registered. No study is registered here.
update public.rehab_research_mode set is_on = false, changed_at = now() where singleton;
