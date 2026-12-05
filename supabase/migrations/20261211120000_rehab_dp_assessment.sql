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
