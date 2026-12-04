-- RehabVerse trial integrity, step 3: baseline measures are saved BEFORE allocation, and the running split by group is hidden while recruiting.
--
-- Order for every participant: eligibility -> consent -> baseline (RMDQ-24, pain score, PSFS, expectation 0-10) -> allocation. The server scores the questionnaires;
-- nothing the browser sends as a score is used. A baseline row cannot be changed or removed. A trigger refuses any allocation made without eligibility, consent and baseline,
-- so no other code path can skip them. Not applied to production by this file being in the repository (see OPEN_ITEMS.md).

create table if not exists public.rehab_study_baseline (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  language text not null check (language in ('en', 'ru')),
  rmdq_answers jsonb not null check (jsonb_typeof(rmdq_answers) = 'array' and jsonb_array_length(rmdq_answers) = 24),
  rmdq_score integer not null check (rmdq_score between 0 and 24),
  nprs integer not null check (nprs between 0 and 10),
  psfs_items jsonb not null check (jsonb_typeof(psfs_items) = 'array' and jsonb_array_length(psfs_items) between 1 and 5),
  psfs_mean numeric(4, 2) not null check (psfs_mean between 0 and 10),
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
  ans jsonb := p_in -> 'rmdq_answers'; items jsonb := p_in -> 'psfs_items'; it jsonb; score int := 0; k int; psfs_total numeric := 0; lang text := coalesce(p_in ->> 'language', 'en');
  nprs_v int; exp_v int; row_ public.rehab_study_baseline%rowtype;
begin
  if lang not in ('en', 'ru') then raise exception 'rehab: baseline language must be en or ru' using errcode = '22023'; end if;
  if jsonb_typeof(ans) is distinct from 'array' or jsonb_array_length(ans) <> 24 then raise exception 'rehab: answer all 24 RMDQ statements' using errcode = '22023'; end if;
  for k in 0 .. 23 loop
    if jsonb_typeof(ans -> k) is distinct from 'boolean' then raise exception 'rehab: answer all 24 RMDQ statements (yes or no)' using errcode = '22023'; end if;
    if (ans -> k) = 'true'::jsonb then score := score + 1; end if;
  end loop;
  if coalesce(p_in ->> 'nprs', '') !~ '^[0-9]{1,2}$' or (p_in ->> 'nprs')::int > 10 then raise exception 'rehab: the baseline pain score must be 0 to 10' using errcode = '22023'; end if;
  nprs_v := (p_in ->> 'nprs')::int;
  if coalesce(p_in ->> 'expectation', '') !~ '^[0-9]{1,2}$' or (p_in ->> 'expectation')::int > 10 then raise exception 'rehab: the expectation score must be 0 to 10' using errcode = '22023'; end if;
  exp_v := (p_in ->> 'expectation')::int;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 5 then raise exception 'rehab: give 1 to 5 PSFS activities' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(items) loop
    if jsonb_typeof(it) <> 'object' or char_length(btrim(coalesce(it ->> 'label', ''))) not between 2 and 80
       or coalesce(it ->> 'score', '') !~ '^[0-9]{1,2}$' or (it ->> 'score')::int > 10 then
      raise exception 'rehab: each PSFS activity needs a name and a score from 0 to 10' using errcode = '22023';
    end if;
    psfs_total := psfs_total + (it ->> 'score')::int;
  end loop;
  insert into public.rehab_study_baseline (study_id, patient_id, language, rmdq_answers, rmdq_score, nprs, psfs_items, psfs_mean, expectation, recorded_by)
  values (p_study, p_patient, lang, ans, score, nprs_v,
          (select jsonb_agg(jsonb_build_object('label', btrim(x ->> 'label'), 'score', (x ->> 'score')::int)) from jsonb_array_elements(items) x),
          round(psfs_total / jsonb_array_length(items), 2), exp_v, p_by)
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

  perform public.rehab__audit('study.enrolled', 'rehab_study_allocations', alloc_id, pat.id,
    jsonb_build_object('study', st.code, 'stratum', grp, 'arm', seq.arm, 'sequence_position', seq.position, 'consent_method', method));
  note_text := coalesce(nullif(cfg -> 'notify' ->> (case pat.preferred_language when 'en' then 'en' else 'ru' end), ''),
    'Your account is approved and you are taking part in the research study. Your physiotherapist will guide you from here.');
  perform public.rehab__notify_patient(pat.id, 'study_enrolled', 'info', 'Your account is approved', note_text, '{}'::jsonb, '/rehabverse/me');
  return jsonb_build_object('enrolled', true, 'arm', seq.arm, 'stratum', grp, 'full_name', pat.full_name, 'phone', pat.phone,
    'preferred_language', pat.preferred_language, 'plan_id', plan_id,
    'baseline', jsonb_build_object('rmdq_score', base.rmdq_score, 'nprs', base.nprs, 'psfs_mean', base.psfs_mean, 'expectation', base.expectation));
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
