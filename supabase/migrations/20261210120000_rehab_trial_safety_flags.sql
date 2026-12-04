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
