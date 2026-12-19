-- ===== 20261202120000_rehab_research_room.sql =====
-- RehabVerse Research Room, phase 1: study set-up, screening, consent evidence and concealed randomisation (2 Dec 2026).
--
-- What this adds (all new; nothing existing is changed except where stated at the bottom):
--   rehab_studies             one study record: title, version, ethics and registry numbers, the rules (config), and a hash taken when recruiting starts.
--   rehab_study_sequence      the allocation list, prepared in advance per stratum. The next unused row decides the arm. Nobody can read it through the API.
--   rehab_study_screening     every person assessed for the study, including those who were not eligible or who declined, with the reasons (append only).
--   rehab_study_consents      consent evidence: which version, how it was obtained, when, who recorded it (append only).
--   rehab_study_allocations   the arm each participant was randomised to. One per person, never changed or deleted (append only).
--   rehab_study_deviations    every departure from the allocated arm, with a reason (append only).
--
-- The rules this enforces in the database (not only in the app):
--   * Randomisation happens in ONE step with approval (rehab_admin_study_enrol): eligibility is judged here from the study rules, consent is
--     required, the stratum comes from the baseline pain score, the arm comes from the next unused row of the prepared list, and the patient's AI
--     switch is set from the arm. The therapist never chooses the arm and cannot see the list.
--   * After allocation the AI switch of a participant cannot be changed by the patient, the therapist or any other function. The only way is the
--     logged override rehab_admin_study_override_ai, which needs a reason and is recorded as a deviation (the person stays in the arm they were
--     allocated to for the analysis).
--   * A study cannot start recruiting until an ethics reference and date, a consent version and a complete allocation list exist. The rules are
--     then frozen (their hash is stored).
--   * While a study is recruiting, an account request is approved through enrolment. A person who is not eligible or who declines is logged and can
--     still be approved as an ordinary clinic patient (outside the study, AI switch by hand as before).
--   * Existing patients are not touched.

-- ───────────────────────────────── tables ─────────────────────────────────
create table if not exists public.rehab_studies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{1,18}[A-Z0-9]$'),
  title text not null check (char_length(btrim(title)) between 5 and 300),
  version text not null default '1.0' check (char_length(version) between 1 and 20),
  status text not null default 'draft' check (status in ('draft', 'recruiting', 'closed')),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 30000),
  ethics_ref text check (ethics_ref is null or char_length(btrim(ethics_ref)) between 3 and 120),
  ethics_date date,
  registry_id text check (registry_id is null or char_length(btrim(registry_id)) between 3 and 60),
  consent_version text check (consent_version is null or char_length(btrim(consent_version)) between 1 and 40),
  sequence_source text check (sequence_source in ('independent', 'generated')),
  frozen_at timestamptz,
  frozen_hash text,
  closed_at timestamptz,
  closed_reason text check (closed_reason is null or char_length(closed_reason) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Only one study may be open (draft or recruiting) at a time.
create unique index if not exists rehab_studies_one_open on public.rehab_studies ((true)) where status in ('draft', 'recruiting');
alter table public.rehab_studies enable row level security;
revoke all on public.rehab_studies from anon, authenticated;

create table if not exists public.rehab_study_sequence (
  id bigint generated always as identity primary key,
  study_id uuid not null references public.rehab_studies (id) on delete cascade,
  stratum text not null check (char_length(stratum) between 1 and 40),
  position int not null check (position >= 1),
  arm text not null check (arm in ('ai', 'no_ai')),
  used_at timestamptz,
  patient_id uuid references public.rehab_patients (id) on delete restrict,
  unique (study_id, stratum, position)
);
alter table public.rehab_study_sequence enable row level security;
revoke all on public.rehab_study_sequence from anon, authenticated;

create table if not exists public.rehab_study_screening (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  region text check (region is null or region in ('low_back', 'neck')),
  baseline_nprs smallint check (baseline_nprs is null or baseline_nprs between 0 and 10),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 6000),
  outcome text not null check (outcome in ('eligible', 'excluded', 'declined')),
  reasons text[] not null default '{}',
  note text check (note is null or char_length(note) <= 500),
  screened_by uuid references auth.users (id) on delete set null,
  screened_at timestamptz not null default now(),
  unique (study_id, patient_id)
);
create index if not exists rehab_study_screening_study_idx on public.rehab_study_screening (study_id, screened_at desc);
alter table public.rehab_study_screening enable row level security;
revoke all on public.rehab_study_screening from anon, authenticated;

create table if not exists public.rehab_study_consents (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  consent_version text not null,
  method text not null check (method in ('in_person_written', 'remote_recorded', 'verbal_witnessed')),
  obtained_at timestamptz not null,
  witness text check (witness is null or char_length(witness) <= 120),
  note text check (note is null or char_length(note) <= 500),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_at timestamptz not null default now(),
  unique (study_id, patient_id)
);
alter table public.rehab_study_consents enable row level security;
revoke all on public.rehab_study_consents from anon, authenticated;

create table if not exists public.rehab_study_allocations (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  stratum text not null,
  arm text not null check (arm in ('ai', 'no_ai')),
  sequence_id bigint not null unique references public.rehab_study_sequence (id) on delete restrict,
  screening_id uuid not null references public.rehab_study_screening (id) on delete restrict,
  allocated_by uuid references auth.users (id) on delete set null,
  allocated_at timestamptz not null default now(),
  unique (patient_id)
);
create index if not exists rehab_study_allocations_study_idx on public.rehab_study_allocations (study_id, allocated_at);
alter table public.rehab_study_allocations enable row level security;
revoke all on public.rehab_study_allocations from anon, authenticated;

create table if not exists public.rehab_study_deviations (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  kind text not null check (kind in ('ai_override')),
  allocated_arm text not null check (allocated_arm in ('ai', 'no_ai')),
  received_ai text not null check (received_ai in ('on', 'off')),
  reason text not null check (char_length(btrim(reason)) between 10 and 500),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_at timestamptz not null default now()
);
create index if not exists rehab_study_deviations_patient_idx on public.rehab_study_deviations (patient_id, recorded_at);
alter table public.rehab_study_deviations enable row level security;
revoke all on public.rehab_study_deviations from anon, authenticated;

-- Records that were written cannot be changed or removed.
create or replace function public.rehab_study_append_only() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'rehab: a study record cannot be changed or removed' using errcode = '55000';
end $$;
revoke all on function public.rehab_study_append_only() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['rehab_study_screening', 'rehab_study_consents', 'rehab_study_allocations', 'rehab_study_deviations'] loop
    execute format('drop trigger if exists %I_append_only on public.%I', t, t);
    execute format('create trigger %I_append_only before update or delete on public.%I for each row execute function public.rehab_study_append_only()', t, t);
  end loop;
end $$;

-- A participant's AI switch is set by the allocation. Nothing else may change it, unless the change goes through the two functions below,
-- which raise the flag for the length of their own transaction.
create or replace function public.rehab_study_ai_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.ai_assist is distinct from old.ai_assist
     and coalesce(current_setting('rehab.study_write', true), '') <> '1'
     and exists (select 1 from public.rehab_study_allocations a where a.patient_id = old.id) then
    raise exception 'rehab: AI assistance for a study participant is set by the study, not by hand' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_study_ai_guard() from public, anon, authenticated;
drop trigger if exists rehab_study_ai_guard on public.rehab_patients;
create trigger rehab_study_ai_guard before update on public.rehab_patients
  for each row execute function public.rehab_study_ai_guard();

-- ─────────────────────────────── helpers ───────────────────────────────
-- The strata come from the baseline pain score: the lowest eligible score, then each cut point starts a new band ("3-5", "6-10").
create or replace function public.rehab_study__strata(p_config jsonb)
returns text[] language plpgsql immutable set search_path = public, pg_temp as $$
declare lo int := (p_config ->> 'min_nprs')::int; cuts int[]; out text[] := '{}'; c int; start_at int;
begin
  select coalesce(array_agg(x::int order by x::int), '{}') into cuts from jsonb_array_elements_text(p_config -> 'strata_cuts') x;
  start_at := lo;
  foreach c in array cuts loop
    out := out || (start_at || '-' || (c - 1));
    start_at := c;
  end loop;
  out := out || (start_at || '-10');
  return out;
end $$;

create or replace function public.rehab_study__stratum(p_config jsonb, p_nprs int)
returns text language plpgsql immutable set search_path = public, pg_temp as $$
declare s text; lo int; hi int;
begin
  if p_nprs is null or p_nprs < (p_config ->> 'min_nprs')::int or p_nprs > 10 then return null; end if;
  foreach s in array public.rehab_study__strata(p_config) loop
    lo := split_part(s, '-', 1)::int; hi := split_part(s, '-', 2)::int;
    if p_nprs between lo and hi then return s; end if;
  end loop;
  return null;
end $$;

-- The rules the database depends on are checked here; the app checks the rest (wording, instruments).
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
  if not (p_config -> 'primary' ? 'instrument') or not (seen @> array[p_config -> 'primary' ->> 'instrument']) then
    raise exception 'rehab: the primary outcome must be one of the chosen outcome measures' using errcode = '22023';
  end if;
  n := coalesce((p_config ->> 'target_per_arm')::int, 0);
  if n < 0 or n > 5000 then raise exception 'rehab: the target per arm is not valid' using errcode = '22023'; end if;
end $$;

create or replace function public.rehab_study__open()
returns public.rehab_studies language sql stable security definer set search_path = public, pg_temp as $$
  select * from public.rehab_studies where status in ('draft', 'recruiting') limit 1
$$;
revoke all on function public.rehab_study__open() from public, anon, authenticated;

-- ─────────────────────────────── study set-up ───────────────────────────────
-- Create or update the draft. Once recruiting has started the study cannot be edited (a change is a new version, made on purpose).
create or replace function public.rehab_admin_study_save(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); cur public.rehab_studies%rowtype; cfg jsonb; new_code text; new_title text; new_version text;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'rehab: invalid study' using errcode = '22023'; end if;
  cfg := p_payload -> 'config';
  perform public.rehab_study__check_config(cfg);
  new_code := upper(btrim(coalesce(p_payload ->> 'code', '')));
  new_title := btrim(coalesce(p_payload ->> 'title', ''));
  new_version := coalesce(nullif(btrim(coalesce(p_payload ->> 'version', '')), ''), '1.0');
  select * into cur from public.rehab_studies where status in ('draft', 'recruiting') limit 1;
  if found and cur.status = 'recruiting' then raise exception 'rehab: the study is recruiting and its rules are frozen' using errcode = '55000'; end if;
  if found then
    update public.rehab_studies
       set code = new_code, title = new_title, version = new_version, config = cfg,
           ethics_ref = nullif(btrim(coalesce(p_payload ->> 'ethics_ref', '')), ''),
           ethics_date = nullif(p_payload ->> 'ethics_date', '')::date,
           registry_id = nullif(btrim(coalesce(p_payload ->> 'registry_id', '')), ''),
           consent_version = nullif(btrim(coalesce(p_payload ->> 'consent_version', '')), ''),
           updated_at = now()
     where id = cur.id;
    -- A changed set of pain bands makes the prepared list wrong: it must be loaded again.
    if public.rehab_study__strata(cfg) is distinct from public.rehab_study__strata(cur.config) then
      delete from public.rehab_study_sequence where study_id = cur.id;
      update public.rehab_studies set sequence_source = null where id = cur.id;
    end if;
    perform public.rehab__audit('study.updated', 'rehab_studies', cur.id, null, jsonb_build_object('code', new_code, 'version', new_version));
    return jsonb_build_object('id', cur.id, 'created', false);
  end if;
  insert into public.rehab_studies (code, title, version, config, ethics_ref, ethics_date, registry_id, consent_version, created_by)
  values (new_code, new_title, new_version, cfg,
          nullif(btrim(coalesce(p_payload ->> 'ethics_ref', '')), ''), nullif(p_payload ->> 'ethics_date', '')::date,
          nullif(btrim(coalesce(p_payload ->> 'registry_id', '')), ''), nullif(btrim(coalesce(p_payload ->> 'consent_version', '')), ''), uid)
  returning id into cur.id;
  perform public.rehab__audit('study.created', 'rehab_studies', cur.id, null, jsonb_build_object('code', new_code));
  return jsonb_build_object('id', cur.id, 'created', true);
end $$;

-- Load the prepared allocation list (replaces any earlier one while the study is a draft). Rows: [{stratum, position, arm}].
create or replace function public.rehab_admin_study_load_sequence(p_rows jsonb, p_source text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cur public.rehab_studies%rowtype; strata text[]; s text; n int; got int; hi int; r jsonb;
begin
  perform public.rehab__require_admin();
  select * into cur from public.rehab_studies where status in ('draft', 'recruiting') limit 1;
  if not found then raise exception 'rehab: there is no study yet' using errcode = 'P0002'; end if;
  if cur.status <> 'draft' then raise exception 'rehab: the study is recruiting and its allocation list is frozen' using errcode = '55000'; end if;
  if p_source not in ('independent', 'generated') then raise exception 'rehab: say whether the list came from an independent person' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 2 and 20000 then
    raise exception 'rehab: the allocation list has the wrong size' using errcode = '22023';
  end if;
  strata := public.rehab_study__strata(cur.config);
  for r in select * from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(r) is distinct from 'object' or not ((r ->> 'stratum') = any (strata)) or coalesce(r ->> 'arm', '') not in ('ai', 'no_ai')
       or coalesce(r ->> 'position', '') !~ '^[0-9]{1,5}$' or (r ->> 'position')::int < 1 then
      raise exception 'rehab: the allocation list has a row that does not match the study (stratum, position or arm)' using errcode = '22023';
    end if;
  end loop;
  foreach s in array strata loop
    select count(*), count(distinct (x ->> 'position')::int), coalesce(max((x ->> 'position')::int), 0) into n, got, hi
      from jsonb_array_elements(p_rows) x where x ->> 'stratum' = s;
    if n = 0 then raise exception 'rehab: the allocation list has no rows for the group %', s using errcode = '22023'; end if;
    -- rows, distinct positions and the highest position must all agree: 1..n with no gap and no repeat
    if got <> n or hi <> n then
      raise exception 'rehab: positions in group % must run 1, 2, 3 ... with no gap or repeat', s using errcode = '22023';
    end if;
  end loop;
  delete from public.rehab_study_sequence where study_id = cur.id;
  insert into public.rehab_study_sequence (study_id, stratum, position, arm)
  select cur.id, x ->> 'stratum', (x ->> 'position')::int, x ->> 'arm' from jsonb_array_elements(p_rows) x;
  update public.rehab_studies set sequence_source = p_source, updated_at = now() where id = cur.id;
  perform public.rehab__audit('study.sequence_loaded', 'rehab_studies', cur.id, null,
    jsonb_build_object('rows', jsonb_array_length(p_rows), 'source', p_source));
  return jsonb_build_object('rows', jsonb_array_length(p_rows), 'source', p_source);
end $$;

-- draft → recruiting (needs ethics, consent version and a complete list; freezes the rules) and recruiting → closed (needs a reason).
create or replace function public.rehab_admin_study_set_status(p_to text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cur public.rehab_studies%rowtype; strata text[]; s text; digest text; clean text := btrim(coalesce(p_reason, ''));
begin
  perform public.rehab__require_admin();
  select * into cur from public.rehab_studies where status in ('draft', 'recruiting') limit 1 for update;
  if not found then raise exception 'rehab: there is no open study' using errcode = 'P0002'; end if;
  if p_to = 'recruiting' then
    if cur.status <> 'draft' then raise exception 'rehab: the study is already recruiting' using errcode = '22023'; end if;
    perform public.rehab_study__check_config(cur.config);
    if cur.ethics_ref is null or cur.ethics_date is null then raise exception 'rehab: record the ethics approval number and date first' using errcode = '22023'; end if;
    if cur.ethics_date > current_date then raise exception 'rehab: the ethics approval date is in the future' using errcode = '22023'; end if;
    if cur.consent_version is null then raise exception 'rehab: record the consent version first' using errcode = '22023'; end if;
    if cur.sequence_source is null then raise exception 'rehab: load the allocation list first' using errcode = '22023'; end if;
    strata := public.rehab_study__strata(cur.config);
    foreach s in array strata loop
      if (select count(*) from public.rehab_study_sequence where study_id = cur.id and stratum = s) < 4 then
        raise exception 'rehab: the allocation list needs at least 4 rows in group %', s using errcode = '22023';
      end if;
    end loop;
    digest := encode(sha256(convert_to(jsonb_build_object('code', cur.code, 'title', cur.title, 'version', cur.version, 'config', cur.config,
              'ethics_ref', cur.ethics_ref, 'ethics_date', cur.ethics_date, 'registry_id', cur.registry_id, 'consent_version', cur.consent_version,
              'sequence_source', cur.sequence_source)::text, 'UTF8')), 'hex');
    update public.rehab_studies set status = 'recruiting', frozen_at = now(), frozen_hash = digest, updated_at = now() where id = cur.id;
    perform public.rehab__audit('study.recruiting_started', 'rehab_studies', cur.id, null, jsonb_build_object('hash', digest, 'code', cur.code));
    return jsonb_build_object('status', 'recruiting', 'hash', digest);
  elsif p_to = 'closed' then
    if cur.status <> 'recruiting' then raise exception 'rehab: only a recruiting study can be closed' using errcode = '22023'; end if;
    if char_length(clean) < 10 then raise exception 'rehab: give a reason of at least 10 characters' using errcode = '22023'; end if;
    update public.rehab_studies set status = 'closed', closed_at = now(), closed_reason = left(clean, 500), updated_at = now() where id = cur.id;
    perform public.rehab__audit('study.closed', 'rehab_studies', cur.id, null, jsonb_build_object('reason', left(clean, 500)));
    return jsonb_build_object('status', 'closed');
  end if;
  raise exception 'rehab: unknown status' using errcode = '22023';
end $$;

-- ──────────────────────── screening, consent, randomisation ────────────────────────
-- The one step that approves a study participant: judge eligibility from the study rules, record consent, randomise, set the AI switch,
-- give both arms the same outcome plan, tell the patient. Everything happens together or not at all.
create or replace function public.rehab_admin_study_enrol(p_patient_id uuid, p_screen jsonb, p_consent jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.rehab__require_admin(); st public.rehab_studies%rowtype; pat public.rehab_patients%rowtype; cfg jsonb;
  region text; nprs int; grp text; e jsonb; answered jsonb; ans jsonb; reasons text[] := '{}'; screen_id uuid; seq public.rehab_study_sequence%rowtype;
  alloc_id uuid; method text; obtained timestamptz; ver text; ai_state text; note_text text; plan_id uuid; items jsonb;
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
    'preferred_language', pat.preferred_language, 'plan_id', plan_id);
end $$;

-- Not enrolled: the person declines, or the clinician judges they cannot take part. Logged for the flow diagram. The account stays waiting, and
-- can then be approved as an ordinary clinic patient or rejected.
create or replace function public.rehab_admin_study_screen_out(p_patient_id uuid, p_outcome text, p_reasons text[], p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); st public.rehab_studies%rowtype; pat public.rehab_patients%rowtype; r text;
begin
  select * into st from public.rehab_studies where status = 'recruiting' limit 1;
  if not found then raise exception 'rehab: no study is recruiting' using errcode = '22023'; end if;
  if p_outcome not in ('excluded', 'declined') then raise exception 'rehab: unknown outcome' using errcode = '22023'; end if;
  if p_reasons is null or coalesce(array_length(p_reasons, 1), 0) not between 1 and 6 then raise exception 'rehab: give a reason' using errcode = '22023'; end if;
  foreach r in array p_reasons loop
    if r !~ '^[a-z][a-z0-9_]{1,40}$' then raise exception 'rehab: invalid reason' using errcode = '22023'; end if;
  end loop;
  select * into pat from public.rehab_patients where id = p_patient_id for update;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  if pat.status not in ('pending', 'rejected') then raise exception 'rehab: this account is not waiting for a decision' using errcode = '22023'; end if;
  if exists (select 1 from public.rehab_study_screening where study_id = st.id and patient_id = pat.id) then
    raise exception 'rehab: this person has already been screened for the study' using errcode = '22023';
  end if;
  insert into public.rehab_study_screening (study_id, patient_id, outcome, reasons, note, screened_by)
  values (st.id, pat.id, p_outcome, p_reasons, nullif(left(btrim(coalesce(p_note, '')), 500), ''), uid);
  perform public.rehab__audit('study.' || p_outcome, 'rehab_studies', st.id, pat.id, jsonb_build_object('reasons', p_reasons));
  return jsonb_build_object('outcome', p_outcome);
end $$;

-- The one allowed way to change a participant's AI switch after allocation. They stay in the arm they were allocated to for the analysis.
create or replace function public.rehab_admin_study_override_ai(p_patient_id uuid, p_ai_on boolean, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); alloc public.rehab_study_allocations%rowtype; cur text; nxt text; clean text := btrim(coalesce(p_reason, ''));
begin
  select * into alloc from public.rehab_study_allocations where patient_id = p_patient_id;
  if not found then raise exception 'rehab: this patient is not in the study' using errcode = 'P0002'; end if;
  if char_length(clean) < 10 then raise exception 'rehab: give a reason of at least 10 characters' using errcode = '22023'; end if;
  nxt := case when p_ai_on then 'on' else 'off' end;
  select ai_assist into cur from public.rehab_patients where id = p_patient_id for update;
  if nxt = cur then raise exception 'rehab: the AI switch is already %', nxt using errcode = '22023'; end if;
  perform set_config('rehab.study_write', '1', true);
  update public.rehab_patients set ai_assist = nxt, ai_assist_changed_at = now(), ai_assist_changed_by = uid where id = p_patient_id;
  perform set_config('rehab.study_write', '', true);
  insert into public.rehab_study_deviations (study_id, patient_id, kind, allocated_arm, received_ai, reason, recorded_by)
  values (alloc.study_id, p_patient_id, 'ai_override', alloc.arm, nxt, left(clean, 500), uid);
  perform public.rehab__audit('study.ai_override', 'rehab_study_allocations', alloc.id, p_patient_id,
    jsonb_build_object('from', cur, 'to', nxt, 'allocated_arm', alloc.arm));
  return jsonb_build_object('ai_assist', nxt);
end $$;

-- ───────────────────────────────── reading ─────────────────────────────────
-- The set-up screen: the open (or last) study, how many list rows are left per group (never which arm), and the counts for the flow diagram.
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
      'allocated_ai', (select count(*) from public.rehab_study_allocations where study_id = st.id and arm = 'ai'),
      'allocated_no_ai', (select count(*) from public.rehab_study_allocations where study_id = st.id and arm = 'no_ai'),
      'deviations', (select count(*) from public.rehab_study_deviations where study_id = st.id)),
    'exclusion_reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', r.reason, 'n', r.n) order by r.n desc)
        from (select u.reason, count(*) as n from public.rehab_study_screening s, unnest(s.reasons) u (reason)
               where s.study_id = st.id and s.outcome <> 'eligible' group by u.reason) r), '[]'::jsonb));
end $$;

-- The people who can be enrolled right now (waiting accounts) and what is known about each of them in the study.
create or replace function public.rehab_admin_study_queue()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'recruiting', exists (select 1 from public.rehab_studies where status = 'recruiting'),
    'waiting', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'reference_code', p.reference_code, 'full_name', p.full_name,
        'age_years', p.age_years, 'sex', p.sex, 'city', p.city, 'phone', p.phone, 'preferred_language', p.preferred_language, 'created_at', p.created_at,
        'screened', (select s.outcome from public.rehab_study_screening s join public.rehab_studies st on st.id = s.study_id and st.status = 'recruiting' where s.patient_id = p.id)) order by p.created_at)
        from public.rehab_patients p where p.status in ('pending', 'rejected')), '[]'::jsonb));
end $$;

-- One patient: are they in the study, and in which arm (the clinician is not blinded to arm; a blinded assessor view comes later).
create or replace function public.rehab_admin_study_patient(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare a public.rehab_study_allocations%rowtype;
begin
  perform public.rehab__require_admin();
  select * into a from public.rehab_study_allocations where patient_id = p_patient_id;
  if not found then return jsonb_build_object('enrolled', false); end if;
  return jsonb_build_object('enrolled', true, 'arm', a.arm, 'stratum', a.stratum, 'allocated_at', a.allocated_at,
    'deviations', coalesce((select jsonb_agg(jsonb_build_object('received_ai', d.received_ai, 'reason', d.reason, 'recorded_at', d.recorded_at) order by d.recorded_at)
        from public.rehab_study_deviations d where d.patient_id = p_patient_id), '[]'::jsonb));
end $$;

-- The log of everyone screened and everyone allocated.
create or replace function public.rehab_admin_study_log()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'screening', coalesce((select jsonb_agg(jsonb_build_object('reference_code', p.reference_code, 'full_name', p.full_name, 'outcome', s.outcome,
        'reasons', s.reasons, 'baseline_nprs', s.baseline_nprs, 'screened_at', s.screened_at) order by s.screened_at desc)
        from public.rehab_study_screening s join public.rehab_patients p on p.id = s.patient_id), '[]'::jsonb),
    'allocations', coalesce((select jsonb_agg(jsonb_build_object('reference_code', p.reference_code, 'full_name', p.full_name, 'stratum', a.stratum,
        'arm', a.arm, 'allocated_at', a.allocated_at) order by a.allocated_at desc)
        from public.rehab_study_allocations a join public.rehab_patients p on p.id = a.patient_id), '[]'::jsonb));
end $$;

-- ─────────────── what changes in existing functions (and why) ───────────────
-- 1. While a study is recruiting, a waiting account is approved through enrolment (rehab_admin_study_enrol). A person who was screened out or
--    who declined can still be approved as an ordinary clinic patient. A rejection while a study is recruiting is written to the screening log.
-- 2. A patient cannot ask for AI assistance for themselves once they are in a study (the trigger above refuses it; the function says so clearly).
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
  if found then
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

do $$
declare f text;
begin
  foreach f in array array[
    'rehab_admin_study_save(jsonb)', 'rehab_admin_study_load_sequence(jsonb, text)', 'rehab_admin_study_set_status(text, text)',
    'rehab_admin_study_enrol(uuid, jsonb, jsonb)', 'rehab_admin_study_screen_out(uuid, text, text[], text)',
    'rehab_admin_study_override_ai(uuid, boolean, text)', 'rehab_admin_study_overview()', 'rehab_admin_study_queue()',
    'rehab_admin_study_patient(uuid)', 'rehab_admin_study_log()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.rehab_study__strata(jsonb) from public, anon, authenticated;
  revoke all on function public.rehab_study__stratum(jsonb, int) from public, anon, authenticated;
  revoke all on function public.rehab_study__check_config(jsonb) from public, anon, authenticated;
end $$;


-- ===== 20261204120000_rehab_research_phase2.sql =====
-- RehabVerse Research Room, phase 2: symmetric measurement, a blinded outcome assessor, and the review of each history (AI accuracy and workload).
--
-- 1. Engagement events: the same server-side record of what each patient did (day opened, exercise opened or done with time on task, feedback and
--    outcome sent), written by the same code path in both arms. Objective adherence is then measured the same way for AI and no-AI participants.
-- 2. Assessors: a person who is NOT a clinic admin can be named an outcome assessor. Assessors see only study participants, under a participant code,
--    with their outcome plan and what has been recorded. Nothing they can call returns the arm, the AI switch or anything AI-related.
--    Outcomes they collect are stored with collected_by = 'assessor'.
-- 3. History reviews: for every assessment the physiotherapist records how long the review took (both arms, a workload outcome). When the history was
--    organised by the AI, they also count omissions, errors and invented details. Which case applies is decided here, not by the browser.
-- Every new record is append-only; nothing is readable through the API except through these functions.

-- ---------- 1. engagement events ----------
create table if not exists public.rehab_engagement_events (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  session_id uuid references public.rehab_sessions (id) on delete set null,
  event text not null check (event in ('day_opened', 'exercise_opened', 'exercise_done', 'day_left', 'feedback_sent', 'outcome_sent')),
  exercise text check (exercise is null or exercise ~ '^[a-z0-9_-]{1,80}$'),
  seconds int check (seconds is null or seconds between 0 and 7200),
  created_at timestamptz not null default now()
);
create index if not exists rehab_engagement_events_patient_idx on public.rehab_engagement_events (patient_id, created_at);
alter table public.rehab_engagement_events enable row level security;
revoke all on public.rehab_engagement_events from anon, authenticated;

-- ---------- 2. assessors ----------
create table if not exists public.rehab_study_assessors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default true,
  added_by uuid references auth.users (id) on delete set null,
  added_at timestamptz not null default now(),
  changed_at timestamptz not null default now()
);
alter table public.rehab_study_assessors enable row level security;
revoke all on public.rehab_study_assessors from anon, authenticated;

alter table public.rehab_outcome_responses drop constraint if exists rehab_outcome_responses_collected_by_check;
alter table public.rehab_outcome_responses add constraint rehab_outcome_responses_collected_by_check check (collected_by in ('patient', 'therapist', 'assessor'));

-- ---------- 3. history reviews ----------
create table if not exists public.rehab_history_reviews (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  assessment_id uuid not null unique references public.rehab_assessments (id) on delete restrict,
  ai_organised boolean not null,
  review_seconds int not null check (review_seconds between 1 and 7200),
  omissions smallint check (omissions between 0 and 50),
  errors smallint check (errors between 0 and 50),
  invented smallint check (invented between 0 and 50),
  note text check (char_length(note) <= 1000),
  reviewed_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  -- the AI counts belong to AI-organised histories only, and are then all required
  check ((ai_organised and omissions is not null and errors is not null and invented is not null)
      or (not ai_organised and omissions is null and errors is null and invented is null))
);
alter table public.rehab_history_reviews enable row level security;
revoke all on public.rehab_history_reviews from anon, authenticated;

-- the new records cannot be changed or removed
do $$
declare t text;
begin
  foreach t in array array['rehab_engagement_events', 'rehab_history_reviews'] loop
    execute format('drop trigger if exists %I_append_only on public.%I', t, t);
    execute format('create trigger %I_append_only before update or delete on public.%I for each row execute function public.rehab_study_append_only()', t, t);
  end loop;
end $$;

-- ---------- patient: log an engagement event (both arms call exactly this) ----------
create or replace function public.rehab_log_engagement(p_event text, p_session_id uuid default null, p_exercise text default null, p_seconds int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient(); today_count int;
begin
  if p_event is null or p_event not in ('day_opened', 'exercise_opened', 'exercise_done', 'day_left', 'feedback_sent', 'outcome_sent') then
    raise exception 'rehab: unknown event' using errcode = '22023';
  end if;
  if p_session_id is not null and not exists (
    select 1 from public.rehab_sessions s join public.rehab_programmes p on p.id = s.programme_id where s.id = p_session_id and p.patient_id = pid) then
    raise exception 'rehab: session not found' using errcode = 'P0002';
  end if;
  if p_exercise is not null and p_exercise !~ '^[a-z0-9_-]{1,80}$' then raise exception 'rehab: unknown exercise' using errcode = '22023'; end if;
  if p_seconds is not null and (p_seconds < 0 or p_seconds > 7200) then raise exception 'rehab: time out of range' using errcode = '22023'; end if;
  -- a generous daily cap keeps a stuck page from filling the table; nothing is lost from a normal day
  select count(*) into today_count from public.rehab_engagement_events where patient_id = pid and created_at > now() - interval '1 day';
  if today_count >= 1000 then return jsonb_build_object('logged', false); end if;
  insert into public.rehab_engagement_events (patient_id, session_id, event, exercise, seconds) values (pid, p_session_id, p_event, p_exercise, p_seconds);
  return jsonb_build_object('logged', true);
end $$;
revoke all on function public.rehab_log_engagement(text, uuid, text, int) from public, anon;
grant execute on function public.rehab_log_engagement(text, uuid, text, int) to authenticated;

-- ---------- admin: name or remove an assessor; read engagement and reviews ----------
create or replace function public.rehab_admin_study_set_assessor(p_email text, p_active boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); target uuid; is_staff boolean;
begin
  select id into target from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if target is null then raise exception 'rehab: no account with that e-mail; ask the person to make an account first' using errcode = 'P0002'; end if;
  select exists (select 1 from public.profiles where id = target and role in ('owner', 'admin')) into is_staff;
  if coalesce(p_active, false) and is_staff then
    raise exception 'rehab: a clinic admin can see every arm, so an admin cannot be the blinded assessor' using errcode = '22023';
  end if;
  if exists (select 1 from public.rehab_patients where user_id = target) then
    raise exception 'rehab: a patient account cannot be an assessor' using errcode = '22023';
  end if;
  insert into public.rehab_study_assessors (user_id, active, added_by) values (target, coalesce(p_active, false), uid)
  on conflict (user_id) do update set active = excluded.active, changed_at = now();
  perform public.rehab__audit(case when coalesce(p_active, false) then 'study.assessor_added' else 'study.assessor_removed' end, 'rehab_study_assessors', target, null,
    jsonb_build_object('email', lower(btrim(p_email))));
  return jsonb_build_object('user_id', target, 'active', coalesce(p_active, false));
end $$;

create or replace function public.rehab_admin_study_assessors()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'email', u.email, 'active', a.active, 'added_at', a.added_at) order by a.added_at)
    from public.rehab_study_assessors a join auth.users u on u.id = a.user_id), '[]'::jsonb);
end $$;

-- per participant: days with activity, exercises done, minutes, feedback and outcomes sent (the same measures for every arm)
create or replace function public.rehab_admin_engagement(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'active_days', (select count(distinct (created_at at time zone 'Asia/Karachi')::date) from public.rehab_engagement_events where patient_id = p_patient_id),
    'days_opened', (select count(*) from public.rehab_engagement_events where patient_id = p_patient_id and event = 'day_opened'),
    'exercises_done', (select count(*) from public.rehab_engagement_events where patient_id = p_patient_id and event = 'exercise_done'),
    'minutes', (select coalesce(round(sum(seconds) / 60.0), 0) from public.rehab_engagement_events where patient_id = p_patient_id and event in ('exercise_done', 'day_left')),
    'feedback_sent', (select count(*) from public.rehab_engagement_events where patient_id = p_patient_id and event = 'feedback_sent'),
    'outcomes_sent', (select count(*) from public.rehab_engagement_events where patient_id = p_patient_id and event = 'outcome_sent'),
    'last_at', (select max(created_at) from public.rehab_engagement_events where patient_id = p_patient_id));
end $$;

-- ---------- admin: review a history ----------
create or replace function public.rehab_admin_history_review(p_assessment_id uuid, p_seconds int, p_omissions int default null, p_errors int default null, p_invented int default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); a public.rehab_assessments%rowtype; via_ai boolean; new_id uuid;
begin
  select * into a from public.rehab_assessments where id = p_assessment_id;
  if not found then raise exception 'rehab: assessment not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.rehab_history_reviews where assessment_id = a.id) then
    raise exception 'rehab: this history has already been reviewed (reviews are not edited)' using errcode = '22023';
  end if;
  if p_seconds is null or p_seconds < 1 or p_seconds > 7200 then raise exception 'rehab: review time out of range' using errcode = '22023'; end if;
  via_ai := exists (select 1 from public.rehab_ai_conversations c where c.assessment_id = a.id);
  if via_ai and (p_omissions is null or p_errors is null or p_invented is null) then
    raise exception 'rehab: count the omissions, errors and invented details of the AI history (0 if none)' using errcode = '22023';
  end if;
  if not via_ai and (p_omissions is not null or p_errors is not null or p_invented is not null) then
    raise exception 'rehab: this history was not organised by the AI' using errcode = '22023';
  end if;
  insert into public.rehab_history_reviews (patient_id, assessment_id, ai_organised, review_seconds, omissions, errors, invented, note, reviewed_by)
  values (a.patient_id, a.id, via_ai, p_seconds,
          case when via_ai then p_omissions end, case when via_ai then p_errors end, case when via_ai then p_invented end,
          nullif(left(btrim(coalesce(p_note, '')), 1000), ''), uid)
  returning id into new_id;
  perform public.rehab__audit('history.reviewed', 'rehab_history_reviews', new_id, a.patient_id, jsonb_build_object('ai_organised', via_ai, 'seconds', p_seconds));
  return jsonb_build_object('id', new_id, 'ai_organised', via_ai);
end $$;

create or replace function public.rehab_admin_history_reviews(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('assessment_id', r.assessment_id, 'ai_organised', r.ai_organised, 'review_seconds', r.review_seconds,
      'omissions', r.omissions, 'errors', r.errors, 'invented', r.invented, 'note', r.note, 'created_at', r.created_at) order by r.created_at)
    from public.rehab_history_reviews r where r.patient_id = p_patient_id), '[]'::jsonb);
end $$;

-- ---------- assessor (blinded) ----------
create or replace function public.rehab__require_assessor() returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not exists (select 1 from public.rehab_study_assessors where user_id = auth.uid() and active)
     or exists (select 1 from public.profiles where id = auth.uid() and role in ('owner', 'admin')) then
    raise exception 'rehab: not authorised' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

-- Participants of the latest study under a participant code (P001, P002, ... in order of enrolment), with what the plan asks for and what is recorded.
-- No arm, no AI switch, no stratum: the assessor only sees what is needed to collect outcomes.
create or replace function public.rehab_assessor_queue()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare st public.rehab_studies%rowtype;
begin
  perform public.rehab__require_assessor();
  select * into st from public.rehab_studies order by created_at desc limit 1;
  if not found then return jsonb_build_object('study', null, 'participants', '[]'::jsonb); end if;
  return jsonb_build_object(
    'study', jsonb_build_object('code', st.code, 'title', st.title, 'status', st.status),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', 'P' || lpad(x.n::text, 3, '0'), 'patient_id', x.patient_id, 'full_name', p.full_name, 'phone', p.phone,
        'preferred_language', p.preferred_language, 'enrolled_at', x.allocated_at,
        'plan', (select o.items from public.rehab_outcome_plans o where o.patient_id = x.patient_id order by o.created_at desc limit 1),
        'psfs_activities', coalesce((select jsonb_agg(a ->> 'name') from public.rehab_outcome_responses r, jsonb_array_elements(r.answers -> 'activities') a
                                     where r.patient_id = x.patient_id and r.instrument = 'psfs' and r.timepoint = 'baseline'), '[]'::jsonb),
        'recorded', coalesce((select jsonb_agg(jsonb_build_object('instrument', r.instrument, 'timepoint', r.timepoint, 'collected_by', r.collected_by, 'taken_at', r.taken_at))
                               from public.rehab_outcome_responses r where r.patient_id = x.patient_id), '[]'::jsonb)
      ) order by x.n)
      from (select a.patient_id, a.allocated_at, row_number() over (order by a.allocated_at, a.id) as n from public.rehab_study_allocations a where a.study_id = st.id) x
      join public.rehab_patients p on p.id = x.patient_id), '[]'::jsonb));
end $$;

-- What the server needs to save an assessor's record for one participant (the live plan); refused for anyone outside the study.
create or replace function public.rehab_assessor_plan(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare plan_row public.rehab_outcome_plans%rowtype;
begin
  perform public.rehab__require_assessor();
  if not exists (select 1 from public.rehab_study_allocations where patient_id = p_patient_id) then
    raise exception 'rehab: not a study participant' using errcode = 'P0002';
  end if;
  select * into plan_row from public.rehab_outcome_plans where patient_id = p_patient_id order by created_at desc limit 1;
  if not found then raise exception 'rehab: no outcome plan' using errcode = 'P0002'; end if;
  return jsonb_build_object('plan_id', plan_row.id, 'items', plan_row.items,
    'recorded', coalesce((select jsonb_agg(jsonb_build_object('instrument', r.instrument, 'timepoint', r.timepoint, 'answers', r.answers))
                          from public.rehab_outcome_responses r where r.patient_id = p_patient_id), '[]'::jsonb));
end $$;

revoke all on function public.rehab__require_assessor() from public, anon, authenticated;
revoke all on function public.rehab_admin_study_set_assessor(text, boolean) from public, anon;
revoke all on function public.rehab_admin_study_assessors() from public, anon;
revoke all on function public.rehab_admin_engagement(uuid) from public, anon;
revoke all on function public.rehab_admin_history_review(uuid, int, int, int, int, text) from public, anon;
revoke all on function public.rehab_admin_history_reviews(uuid) from public, anon;
revoke all on function public.rehab_assessor_queue() from public, anon;
revoke all on function public.rehab_assessor_plan(uuid) from public, anon;
grant execute on function public.rehab_admin_study_set_assessor(text, boolean) to authenticated;
grant execute on function public.rehab_admin_study_assessors() to authenticated;
grant execute on function public.rehab_admin_engagement(uuid) to authenticated;
grant execute on function public.rehab_admin_history_review(uuid, int, int, int, int, text) to authenticated;
grant execute on function public.rehab_admin_history_reviews(uuid) to authenticated;
grant execute on function public.rehab_assessor_queue() to authenticated;
grant execute on function public.rehab_assessor_plan(uuid) to authenticated;


-- ===== 20261205120000_rehab_research_phase3.sql =====
-- RehabVerse Research Room, phase 3: trial safety reporting, protocol deviations and the monitoring dashboard.
--
-- 1. Safety reports: every adverse event can carry the trial assessment an ethics committee asks for:
--    - whether it is serious (and by which criterion), how related it is to the intervention, whether it was expected, and its outcome;
--    - the date of onset and the date the team became aware;
--    - when it was reported to the ethics committee.
--    Each change is a new version, and nothing is edited. The report deadline is worked out here:
--    - 7 days from awareness for a fatal or life-threatening event that is unexpected and at least possibly related;
--    - 15 days for any other serious event.
--    A serious event that is at least possibly related raises a safety review alarm (the threshold is in the study rules, 'safety_review_after', default 1).
-- 2. Protocol deviations other than the AI override (already recorded in phase 1): wrong eligibility, an outcome outside its window, a missed or
--    extra contact, unblinding of the assessor, and other.
-- 3. Monitoring: CONSORT flow, recruitment against the target, follow-up completeness of the primary outcome by time point, baseline balance,
--    discontinuations, deviations and safety. Outcome scores are never shown by arm (that is for the final analysis), only whether they were collected.

-- ---------- 1. safety reports ----------
create table if not exists public.rehab_safety_reports (
  id uuid primary key default gen_random_uuid(),
  adverse_event_id uuid not null references public.rehab_adverse_events (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  version int not null check (version >= 1),
  serious boolean not null,
  criteria text[] not null default '{}' check (criteria <@ array['death', 'life_threatening', 'hospitalisation', 'disability', 'other_important']::text[]),
  relatedness text not null check (relatedness in ('unrelated', 'unlikely', 'possible', 'probable', 'definite')),
  expectedness text not null check (expectedness in ('expected', 'unexpected')),
  outcome text not null check (outcome in ('recovering', 'recovered', 'recovered_with_sequelae', 'not_recovered', 'fatal', 'unknown')),
  onset_date date not null,
  aware_at timestamptz not null,
  report_due_at timestamptz,
  ethics_reported_at timestamptz,
  ethics_ref text check (char_length(ethics_ref) <= 120),
  note text check (char_length(note) <= 2000),
  recorded_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (adverse_event_id, version),
  check (serious = (cardinality(criteria) > 0)),
  check (outcome <> 'fatal' or 'death' = any (criteria)),
  check (onset_date <= (aware_at at time zone 'Asia/Karachi')::date)
);
create index if not exists rehab_safety_reports_event_idx on public.rehab_safety_reports (adverse_event_id, version desc);
alter table public.rehab_safety_reports enable row level security;
revoke all on public.rehab_safety_reports from anon, authenticated;

-- ---------- 2. protocol deviations ----------
create table if not exists public.rehab_study_protocol_deviations (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.rehab_studies (id) on delete restrict,
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  kind text not null check (kind in ('eligibility', 'outcome_window', 'missed_contact', 'extra_contact', 'assessor_unblinded', 'other')),
  description text not null check (char_length(btrim(description)) between 10 and 1000),
  occurred_on date not null,
  recorded_by uuid not null references auth.users (id) on delete restrict,
  recorded_at timestamptz not null default now()
);
alter table public.rehab_study_protocol_deviations enable row level security;
revoke all on public.rehab_study_protocol_deviations from anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['rehab_safety_reports', 'rehab_study_protocol_deviations'] loop
    execute format('drop trigger if exists %I_append_only on public.%I', t, t);
    execute format('create trigger %I_append_only before update or delete on public.%I for each row execute function public.rehab_study_append_only()', t, t);
  end loop;
end $$;

-- the deadline for reporting a serious event to the ethics committee (null when the event is not serious)
create or replace function public.rehab__safety_due(p_serious boolean, p_criteria text[], p_relatedness text, p_expectedness text, p_aware_at timestamptz)
returns timestamptz language sql immutable as $$
  select case
    when not p_serious then null
    when (p_criteria && array['death', 'life_threatening']) and p_expectedness = 'unexpected' and p_relatedness in ('possible', 'probable', 'definite')
      then p_aware_at + interval '7 days'
    else p_aware_at + interval '15 days' end
$$;

create or replace function public.rehab_admin_safety_report(p_adverse_event_id uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); ev public.rehab_adverse_events%rowtype; crit text[]; serious boolean; rel text; exp text; outc text;
  onset date; aware timestamptz; reported timestamptz; next_version int; due timestamptz; new_id uuid; prev public.rehab_safety_reports%rowtype;
begin
  select * into ev from public.rehab_adverse_events where id = p_adverse_event_id;
  if not found then raise exception 'rehab: adverse event not found' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'rehab: the report is incomplete' using errcode = '22023'; end if;
  crit := public.rehab__list(p_payload, 'criteria', array['death', 'life_threatening', 'hospitalisation', 'disability', 'other_important'], 0, 5);
  serious := cardinality(crit) > 0;
  rel := p_payload ->> 'relatedness';
  exp := p_payload ->> 'expectedness';
  outc := p_payload ->> 'outcome';
  if rel is null or rel not in ('unrelated', 'unlikely', 'possible', 'probable', 'definite') then raise exception 'rehab: say how related the event is to the intervention' using errcode = '22023'; end if;
  if exp is null or exp not in ('expected', 'unexpected') then raise exception 'rehab: say whether the event was expected' using errcode = '22023'; end if;
  if outc is null or outc not in ('recovering', 'recovered', 'recovered_with_sequelae', 'not_recovered', 'fatal', 'unknown') then raise exception 'rehab: give the outcome of the event' using errcode = '22023'; end if;
  if outc = 'fatal' and not ('death' = any (crit)) then raise exception 'rehab: a fatal outcome must be marked serious (death)' using errcode = '22023'; end if;
  if coalesce(p_payload ->> 'onset_date', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'rehab: give the date the event began' using errcode = '22023'; end if;
  onset := (p_payload ->> 'onset_date')::date;
  if coalesce(p_payload ->> 'aware_at', '') = '' then raise exception 'rehab: give when the team became aware' using errcode = '22023'; end if;
  aware := (p_payload ->> 'aware_at')::timestamptz;
  if aware > now() + interval '5 minutes' then raise exception 'rehab: the awareness time is in the future' using errcode = '22023'; end if;
  if onset > (aware at time zone 'Asia/Karachi')::date then raise exception 'rehab: the event cannot begin after the team became aware of it' using errcode = '22023'; end if;
  reported := nullif(p_payload ->> 'ethics_reported_at', '')::timestamptz;
  if reported is not null and reported > now() + interval '5 minutes' then raise exception 'rehab: the report time is in the future' using errcode = '22023'; end if;

  select * into prev from public.rehab_safety_reports where adverse_event_id = ev.id order by version desc limit 1;
  next_version := coalesce(prev.version, 0) + 1;
  -- awareness cannot move later in a follow-up report: the clock starts when the team first knew
  if found and aware > prev.aware_at then aware := prev.aware_at; end if;
  due := public.rehab__safety_due(serious, crit, rel, exp, aware);
  insert into public.rehab_safety_reports (adverse_event_id, patient_id, version, serious, criteria, relatedness, expectedness, outcome, onset_date, aware_at,
                                           report_due_at, ethics_reported_at, ethics_ref, note, recorded_by)
  values (ev.id, ev.patient_id, next_version, serious, crit, rel, exp, outc, onset, aware, due, reported,
          nullif(left(btrim(coalesce(p_payload ->> 'ethics_ref', '')), 120), ''), nullif(left(btrim(coalesce(p_payload ->> 'note', '')), 2000), ''), uid)
  returning id into new_id;
  perform public.rehab__audit('safety.reported', 'rehab_safety_reports', new_id, ev.patient_id,
    jsonb_build_object('version', next_version, 'serious', serious, 'relatedness', rel, 'expectedness', exp, 'outcome', outc));
  if serious and rel in ('possible', 'probable', 'definite') and next_version = 1 then
    perform public.rehab__notify_admin('safety_review', 'urgent', 'Serious adverse event, possibly related',
      'A serious adverse event that may be related to the intervention was recorded. Report it to the ethics committee by the deadline and review the study safety.',
      ev.patient_id, jsonb_build_object('due', due), '/admin/rehabverse/research-room');
  end if;
  return jsonb_build_object('id', new_id, 'version', next_version, 'serious', serious, 'report_due_at', due);
end $$;

create or replace function public.rehab_admin_safety_reports(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(to_jsonb(r) - 'recorded_by' order by r.adverse_event_id, r.version) from public.rehab_safety_reports r where r.patient_id = p_patient_id), '[]'::jsonb);
end $$;

create or replace function public.rehab_admin_study_log_deviation(p_patient_id uuid, p_kind text, p_description text, p_occurred_on date)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); a public.rehab_study_allocations%rowtype; new_id uuid;
begin
  select * into a from public.rehab_study_allocations where patient_id = p_patient_id;
  if not found then raise exception 'rehab: not a study participant' using errcode = 'P0002'; end if;
  if p_kind is null or p_kind not in ('eligibility', 'outcome_window', 'missed_contact', 'extra_contact', 'assessor_unblinded', 'other') then
    raise exception 'rehab: unknown kind of deviation' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_description, ''))) < 10 then raise exception 'rehab: describe the deviation (at least 10 characters)' using errcode = '22023'; end if;
  if p_occurred_on is null or p_occurred_on > current_date or p_occurred_on < (a.allocated_at at time zone 'Asia/Karachi')::date - 1 then
    raise exception 'rehab: the date must be between enrolment and today' using errcode = '22023';
  end if;
  insert into public.rehab_study_protocol_deviations (study_id, patient_id, kind, description, occurred_on, recorded_by)
  values (a.study_id, p_patient_id, p_kind, left(btrim(p_description), 1000), p_occurred_on, uid) returning id into new_id;
  perform public.rehab__audit('study.deviation', 'rehab_study_protocol_deviations', new_id, p_patient_id, jsonb_build_object('kind', p_kind));
  return jsonb_build_object('id', new_id);
end $$;

-- ---------- 3. monitoring ----------
create or replace function public.rehab_admin_study_monitor()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare st public.rehab_studies%rowtype; prim text; prim_tp text; tps jsonb := '{"baseline":0,"w1":7,"w2":14,"w4":28,"w6":42,"w12":84}'::jsonb; threshold int;
begin
  perform public.rehab__require_admin();
  select * into st from public.rehab_studies order by case status when 'recruiting' then 0 when 'draft' then 1 else 2 end, created_at desc limit 1;
  if not found then return jsonb_build_object('study', null); end if;
  prim := coalesce(st.config -> 'primary' ->> 'instrument', 'rmdq24');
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

revoke all on function public.rehab__safety_due(boolean, text[], text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.rehab_admin_safety_report(uuid, jsonb) from public, anon;
revoke all on function public.rehab_admin_safety_reports(uuid) from public, anon;
revoke all on function public.rehab_admin_study_log_deviation(uuid, text, text, date) from public, anon;
revoke all on function public.rehab_admin_study_monitor() from public, anon;
grant execute on function public.rehab_admin_safety_report(uuid, jsonb) to authenticated;
grant execute on function public.rehab_admin_safety_reports(uuid) to authenticated;
grant execute on function public.rehab_admin_study_log_deviation(uuid, text, text, date) to authenticated;
grant execute on function public.rehab_admin_study_monitor() to authenticated;


-- ===== 20261206120000_rehab_phone_and_guardian.sql =====
-- RehabVerse: easier sign-up (6 Dec 2026).
--
--   * A patient may sign up with a phone number only. The server then signs them in with an internal address
--     (p<digits>@phone.physionexusacademy.com) that is never shown and never mailed: it is not stored as the patient's e-mail.
--   * Children and teenagers (under 18) may be registered by a parent or guardian: the guardian's name and relation are
--     required and stored with the record, and the guardian gives the consent. The clinic still approves every account.

alter table public.rehab_patients add column if not exists guardian_name text check (guardian_name is null or char_length(guardian_name) <= 100);
alter table public.rehab_patients add column if not exists guardian_relation text check (guardian_relation is null or char_length(guardian_relation) <= 40);

-- children and teenagers are now allowed (with a guardian); 1 year is the lowest age a record may hold
alter table public.rehab_patients drop constraint if exists rehab_patients_age_years_check;
alter table public.rehab_patients add constraint rehab_patients_age_years_check check (age_years between 1 and 110);

create or replace function public.rehab_register_patient(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); age int; mail text; rec_id uuid; rec_code text; rec_lang text; rec_status text; is_new boolean; person text;
        guardian text; relation text;
begin
  if uid is null then raise exception 'rehab: not authorised' using errcode = '42501'; end if;
  if public.is_admin() then raise exception 'rehab: staff accounts cannot be patients' using errcode = '42501'; end if;
  age := public.rehab__int(p_payload, 'age_years', 1, 110, true);
  guardian := public.rehab__text(p_payload, 'guardian_name', 100);
  relation := public.rehab__text(p_payload, 'guardian_relation', 40);
  if age < 18 and (guardian is null or char_length(btrim(guardian)) < 2) then
    raise exception 'rehab: guardian_required' using errcode = '22023';
  end if;
  if age >= 18 then guardian := null; relation := null; end if;
  if not public.rehab__bool(p_payload, 'consent', false) then
    raise exception 'rehab: consent is required' using errcode = '22023';
  end if;
  mail := nullif(btrim(coalesce(auth.jwt() ->> 'email', '')), '');
  -- a phone-only sign-up: the internal sign-in address is not an e-mail the patient reads
  if mail like '%@phone.physionexusacademy.com' then mail := null; end if;
  person := public.rehab__text(p_payload, 'full_name', 100, true);
  insert into public.rehab_patients (user_id, full_name, email, age_years, sex, phone, city, preferred_language, consent_version, status, guardian_name, guardian_relation)
  values (
    uid,
    person,
    mail,
    age,
    public.rehab__text(p_payload, 'sex', 20),
    public.rehab__text(p_payload, 'phone', 30, true),
    public.rehab__text(p_payload, 'city', 80),
    coalesce(public.rehab__text(p_payload, 'preferred_language', 2), 'ru'),
    coalesce(public.rehab__text(p_payload, 'consent_version', 40), 'v1'),
    'pending',
    guardian,
    relation
  )
  on conflict (user_id) do update
    set full_name = excluded.full_name, age_years = excluded.age_years, sex = excluded.sex, phone = excluded.phone,
        city = excluded.city, preferred_language = excluded.preferred_language, email = coalesce(excluded.email, public.rehab_patients.email),
        guardian_name = excluded.guardian_name, guardian_relation = excluded.guardian_relation
  returning id, reference_code, preferred_language, status, (xmax = 0) into rec_id, rec_code, rec_lang, rec_status, is_new;
  if is_new then
    perform public.rehab__audit('patient.registration_requested', 'patient', rec_id, rec_id, jsonb_build_object('reference_code', rec_code, 'guardian', guardian is not null));
    perform public.rehab__notify_admin('registration', 'info', 'New account request: ' || person || case when guardian is not null then ' (under 18, guardian: ' || guardian || ')' else '' end,
      'Waiting for your approval in Account requests.', rec_id, jsonb_build_object('reference_code', rec_code), '/admin/rehabverse');
  end if;
  return jsonb_build_object('id', rec_id, 'reference_code', rec_code, 'preferred_language', rec_lang, 'status', rec_status);
end $$;

-- The waiting requests now also show the parent or guardian of a child.
create or replace function public.rehab_admin_registrations()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'pending', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'reference_code', p.reference_code, 'full_name', p.full_name,
        'email', p.email, 'phone', p.phone, 'city', p.city, 'age_years', p.age_years, 'sex', p.sex,
        'guardian_name', p.guardian_name, 'guardian_relation', p.guardian_relation,
        'preferred_language', p.preferred_language, 'created_at', p.created_at) order by p.created_at)
        from public.rehab_patients p where p.status = 'pending'), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by (x ->> 'decided_at') desc) from (
        select jsonb_build_object('id', p.id, 'reference_code', p.reference_code, 'full_name', p.full_name, 'phone', p.phone,
               'preferred_language', p.preferred_language, 'status', p.status, 'decided_at', p.decided_at, 'decision_note', p.decision_note) x
        from public.rehab_patients p where p.decided_at is not null order by p.decided_at desc limit 8) t), '[]'::jsonb)
  );
end $$;


-- ===== 20261207120000_rehab_whatsapp.sql =====
-- RehabVerse: WhatsApp updates for patients who signed up with a phone number (7 Dec 2026).
--
--   * Nothing is sent unless the patient ticked "WhatsApp me updates" (whatsapp_optin, default false), at sign-up or later in their follow-up card. They can switch it off
--     there, or by replying STOP to a message (the webhook calls rehab_whatsapp_optout with the number, service_role only).
--   * The message only says that something changed and links to the sign-in: never symptoms, scores or notes (same rule as the e-mails).
--   * The send itself happens in the web server with the clinic's WhatsApp Business (Cloud API) credentials, which are Worker secrets; this file stores only the choice.

alter table public.rehab_patients add column if not exists whatsapp_optin boolean not null default false;
alter table public.rehab_patients add column if not exists whatsapp_optin_at timestamptz;

-- the patient's own switch. Works for a patient whose account is still waiting for approval too (the box is ticked at sign-up), so it looks the patient up by sign-in, not by status.
create or replace function public.rehab_set_whatsapp(p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'rehab: not authorised' using errcode = '42501'; end if;
  select id into pid from public.rehab_patients where user_id = auth.uid();
  if pid is null then raise exception 'rehab: patient profile required' using errcode = '42501'; end if;
  update public.rehab_patients
     set whatsapp_optin = coalesce(p_enabled, false),
         whatsapp_optin_at = case when coalesce(p_enabled, false) then now() else whatsapp_optin_at end,
         updated_at = now()
   where id = pid;
  return jsonb_build_object('whatsapp_optin', coalesce(p_enabled, false));
end $$;

-- the follow-up card also needs to know the choice and whether there is a phone number
create or replace function public.rehab_my_followup()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient();
begin
  return jsonb_build_object(
    'remind_email', (select remind_email from public.rehab_patients where id = pid),
    'has_email', (select email is not null from public.rehab_patients where id = pid),
    'last_reminder_at', (select max(sent_at) from public.pna_reminder_log where subject = pid and kind in ('rehab_checkin', 'rehab_day') and status = 'sent'),
    'whatsapp_optin', (select whatsapp_optin from public.rehab_patients where id = pid),
    'has_phone', (select phone is not null from public.rehab_patients where id = pid)
  );
end $$;

-- what the server needs to message a patient: staff only
create or replace function public.rehab_admin_whatsapp_target(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype;
begin
  perform public.rehab__require_admin();
  select * into pat from public.rehab_patients where id = p_patient_id;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('phone', pat.phone, 'optin', pat.whatsapp_optin, 'language', pat.preferred_language, 'first_name', split_part(pat.full_name, ' ', 1));
end $$;

-- a patient replied STOP: switch it off for every account with that number (service_role only; matches the last 10 digits so 0300…, 92300… and +92300… are the same number)
create or replace function public.rehab_whatsapp_optout(p_digits text)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare tail text := right(regexp_replace(coalesce(p_digits, ''), '\D', '', 'g'), 10); n integer;
begin
  if char_length(tail) < 10 then return 0; end if;
  update public.rehab_patients set whatsapp_optin = false, updated_at = now()
   where whatsapp_optin and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = tail;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.rehab_set_whatsapp(boolean), public.rehab_my_followup(), public.rehab_admin_whatsapp_target(uuid), public.rehab_whatsapp_optout(text) from public, anon;
revoke all on function public.rehab_whatsapp_optout(text), public.rehab_admin_whatsapp_target(uuid) from authenticated;
grant execute on function public.rehab_set_whatsapp(boolean), public.rehab_my_followup() to authenticated;
grant execute on function public.rehab_admin_whatsapp_target(uuid) to authenticated; -- refuses anyone who is not staff (rehab__require_admin)
grant execute on function public.rehab_whatsapp_optout(text) to service_role;


-- ===== 20261208120000_rehab_ai_gate.sql =====
-- RehabVerse trial integrity, step 1: ONE gate for every AI call, and a log of every call it refuses.
--
-- Why: in the trial, Group B must never reach an AI. The gate below is the only place that decides, from the participant's LOCKED group (the allocation),
-- never from anything the browser sends. Every refusal is written to an append-only log with the participant code, the endpoint and the time.
-- The log never holds message text.
--
-- Not applied to production by this file being in the repository: it is applied only after the owner approves it (see OPEN_ITEMS.md).

-- ───────────────────────────── the log ─────────────────────────────
create table if not exists public.rehab_ai_gate_log (
  id bigint generated always as identity primary key,
  patient_id uuid references public.rehab_patients (id) on delete restrict,
  participant_code text,                                   -- the patient's reference code (no name, no contact detail)
  actor_id uuid,                                           -- who acted (a clinician polishing a message for the patient); null when the participant acted
  feature text not null check (feature in ('intake', 'coach', 'checkin', 'camera', 'public_assistant', 'staff_polish', 'selftest')),
  endpoint text not null check (char_length(endpoint) between 1 and 120),
  kind text not null check (kind in ('blocked', 'config', 'kill_switch', 'provider_fail')),
  reason text not null check (char_length(reason) between 1 and 200),
  config_version integer,
  created_at timestamptz not null default now()
);
create index if not exists rehab_ai_gate_log_patient_idx on public.rehab_ai_gate_log (patient_id, created_at);
alter table public.rehab_ai_gate_log enable row level security;
revoke all on public.rehab_ai_gate_log from anon, authenticated;

drop trigger if exists rehab_ai_gate_log_append_only on public.rehab_ai_gate_log;
create trigger rehab_ai_gate_log_append_only before update or delete on public.rehab_ai_gate_log
  for each row execute function public.rehab_study_append_only();

-- ───────────────────────────── the gate ─────────────────────────────
-- Callable by signed-in users only (an anonymous visitor of the public assistant is let through by the server without a call).
-- Returns {allowed, patient_id, participant_code, in_study}. The browser only ever learns "allowed" (the server code keeps the rest to itself).
--   p_feature   'intake' | 'coach' | 'checkin' | 'camera'   the study AI features: the signed-in patient must be active, switched on, and (in a study) allocated to the AI arm
--               'staff_polish'                               a clinician asks an AI to smooth a message to patient p_patient_id: refused for a study participant of Group B
--               'public_assistant'                           the public site assistant: anonymous visitors pass; an account enrolled in the study never does
--               'selftest'                                   the admin model test: staff only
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
  else allowed := true; end if;

  if not allowed then
    insert into public.rehab_ai_gate_log (patient_id, participant_code, feature, endpoint, kind, reason)
    values (pat.id, pat.reference_code, p_feature, endpoint, 'blocked', why);
  end if;
  return jsonb_build_object('allowed', allowed, 'patient_id', pat.id, 'participant_code', pat.reference_code, 'in_study', in_study);
end $$;

-- The server records events that are not a refusal by the gate itself (the kill switch, a bad or missing AI configuration, a provider that did not answer).
-- It names no message text. Only an identified caller is logged; an anonymous visitor has no participant to record.
create or replace function public.rehab_ai_log_event(p_kind text, p_feature text, p_endpoint text, p_reason text, p_config_version int default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); pat public.rehab_patients%rowtype;
begin
  if uid is null then return; end if;
  if p_kind not in ('config', 'kill_switch', 'provider_fail') then raise exception 'rehab: unknown event kind' using errcode = '22023'; end if;
  if p_feature is null or p_feature not in ('intake', 'coach', 'checkin', 'camera', 'public_assistant', 'staff_polish', 'selftest') then raise exception 'rehab: unknown feature' using errcode = '22023'; end if;
  select * into pat from public.rehab_patients where user_id = uid;
  insert into public.rehab_ai_gate_log (patient_id, participant_code, actor_id, feature, endpoint, kind, reason, config_version)
  values (case when found then pat.id end, case when found then pat.reference_code end, case when found then null else uid end,
          p_feature, left(coalesce(nullif(btrim(p_endpoint), ''), 'unknown'), 120), p_kind, left(coalesce(nullif(btrim(p_reason), ''), 'unknown'), 200), p_config_version);
end $$;

-- Staff only (a blinded assessor is refused): the most recent refusals and events, newest first.
create or replace function public.rehab_admin_ai_gate_log(p_limit int default 200)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id desc) from (
    select l.id, l.participant_code, l.feature, l.endpoint, l.kind, l.reason, l.config_version, l.created_at
      from public.rehab_ai_gate_log l order by l.created_at desc, l.id desc limit greatest(1, least(coalesce(p_limit, 200), 1000))) x), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array['rehab_ai_gate(text, text, uuid)', 'rehab_ai_log_event(text, text, text, text, integer)', 'rehab_admin_ai_gate_log(integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
  grant execute on function public.rehab_ai_gate(text, text, uuid) to authenticated, service_role;   -- never anon: an anonymous visitor has no account, and the server does not ask for them
  grant execute on function public.rehab_ai_log_event(text, text, text, text, integer) to authenticated, service_role;
  grant execute on function public.rehab_admin_ai_gate_log(integer) to authenticated, service_role;
end $$;


-- ===== 20261208130000_rehab_ai_config.sql =====
-- RehabVerse trial integrity, step 2: the AI configuration is frozen, versioned and logged with every AI call.
--
-- The configuration itself (provider, exact model id, settings, the prompt files and their hashes) lives in the code (src/lib/rehabverse/ai/trial-config.ts) so a change is
-- reviewed like any other change. THIS table is the register of which version was approved to run: every version has a number, a hash, a reason and who registered it, and
-- none can be edited or removed. The server refuses to start any AI feature unless the code's configuration is valid and equals the latest registered version.
-- A study cannot start recruiting until a configuration has been registered.
--
-- Not applied to production by this file being in the repository: it is applied only after the owner approves it (see OPEN_ITEMS.md).

create table if not exists public.rehab_ai_config_log (
  id bigint generated always as identity primary key,
  version integer not null unique check (version >= 1),
  config_hash text not null check (config_hash ~ '^[0-9a-f]{64}$'),
  provider text not null check (provider in ('anthropic', 'groq', 'workers-ai')),
  -- an exact model id: never a placeholder, never an alias such as "latest"
  model_id text not null check (model_id ~ '^[a-z0-9@][a-z0-9._:/@-]{2,80}$' and model_id !~* '(latest|alias|placeholder|\*)'),
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  prompts jsonb not null check (jsonb_typeof(prompts) = 'array' and jsonb_array_length(prompts) >= 1),
  reason text not null check (char_length(btrim(reason)) between 10 and 500),
  registered_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.rehab_ai_config_log enable row level security;
revoke all on public.rehab_ai_config_log from anon, authenticated;
drop trigger if exists rehab_ai_config_log_append_only on public.rehab_ai_config_log;
create trigger rehab_ai_config_log_append_only before update or delete on public.rehab_ai_config_log
  for each row execute function public.rehab_study_append_only();

-- Staff only. The version must be the next number; a reason is always required (so a change after the trial starts is always explained).
create or replace function public.rehab_admin_ai_config_register(p_version int, p_config_hash text, p_provider text, p_model_id text, p_settings jsonb, p_prompts jsonb, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); last_version int; recruiting boolean;
begin
  select coalesce(max(version), 0) into last_version from public.rehab_ai_config_log;
  if p_version is distinct from last_version + 1 then
    raise exception 'rehab: the next AI configuration version must be %', last_version + 1 using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'rehab: give a reason of at least 10 characters' using errcode = '22023'; end if;
  insert into public.rehab_ai_config_log (version, config_hash, provider, model_id, settings, prompts, reason, registered_by)
  values (p_version, p_config_hash, p_provider, p_model_id, p_settings, p_prompts, btrim(p_reason), uid);
  recruiting := exists (select 1 from public.rehab_studies where status = 'recruiting');
  perform public.rehab__audit('ai_config.registered', 'rehab_ai_config_log', null, null,
    jsonb_build_object('version', p_version, 'model', p_model_id, 'provider', p_provider, 'hash', p_config_hash, 'while_recruiting', recruiting));
  return jsonb_build_object('version', p_version, 'while_recruiting', recruiting);
end $$;

-- The latest registered version: the server compares it with the code's configuration before every AI call. Signed-in callers only.
create or replace function public.rehab_ai_config_current()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('version', c.version, 'config_hash', c.config_hash, 'provider', c.provider, 'model_id', c.model_id, 'settings', c.settings, 'prompts', c.prompts, 'created_at', c.created_at)
    from public.rehab_ai_config_log c order by c.version desc limit 1
$$;

-- Staff only: every version, newest first, with the reason and who registered it.
create or replace function public.rehab_admin_ai_config_history()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('version', c.version, 'config_hash', c.config_hash, 'provider', c.provider, 'model_id', c.model_id,
      'settings', c.settings, 'reason', c.reason, 'registered_by', c.registered_by, 'created_at', c.created_at) order by c.version desc) from public.rehab_ai_config_log c), '[]'::jsonb);
end $$;

-- A study cannot start recruiting until an AI configuration has been registered.
create or replace function public.rehab_study_config_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'recruiting' and old.status is distinct from 'recruiting' and not exists (select 1 from public.rehab_ai_config_log) then
    raise exception 'rehab: register the frozen AI configuration before recruiting starts' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_study_config_guard() from public, anon, authenticated;
drop trigger if exists rehab_study_config_guard on public.rehab_studies;
create trigger rehab_study_config_guard before update on public.rehab_studies for each row execute function public.rehab_study_config_guard();

-- ───────────── every AI call stores the configuration it ran under ─────────────
alter table public.rehab_ai_conversations add column if not exists config_version integer;
alter table public.rehab_ai_conversations add column if not exists config_hash text;
alter table public.rehab_ai_conversations add column if not exists participant_code text;

-- The same function as before with two more (optional) arguments. Each turn now carries the configuration version and hash, the model that answered, the time and the
-- participant code, next to the patient's words (the input) and the assistant's reply (the output).
drop function if exists public.rehab_ai_append_turn(uuid, uuid, text, text, jsonb, text, boolean, text, text);
create or replace function public.rehab_ai_append_turn(
  p_patient_id uuid, p_conversation_id uuid, p_patient_text text, p_assistant_text text, p_draft jsonb,
  p_model text, p_fallback boolean, p_status text, p_safety text default null, p_config_version int default null, p_config_hash text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype; conv public.rehab_ai_conversations%rowtype; trace jsonb;
begin
  select * into pat from public.rehab_patients where id = p_patient_id;
  if not found or pat.status <> 'active' or pat.ai_assist <> 'on' then
    raise exception 'rehab: AI assistance is not enabled' using errcode = '42501';
  end if;
  select * into conv from public.rehab_ai_conversations where id = p_conversation_id and patient_id = p_patient_id for update;
  if not found then raise exception 'rehab: conversation not found' using errcode = 'P0002'; end if;
  if conv.status <> 'open' then raise exception 'rehab: conversation is closed' using errcode = '22023'; end if;
  if p_status not in ('open', 'completed', 'safety_stop') then raise exception 'rehab: bad status' using errcode = '22023'; end if;
  if char_length(coalesce(p_patient_text, '')) not between 1 and 2000 or char_length(coalesce(p_assistant_text, '')) not between 1 and 2000 then
    raise exception 'rehab: message length' using errcode = '22023';
  end if;
  if p_config_hash is not null and p_config_hash !~ '^[0-9a-f]{64}$' then raise exception 'rehab: bad configuration hash' using errcode = '22023'; end if;
  if jsonb_array_length(conv.messages) + 2 > 120 then raise exception 'rehab: conversation is too long' using errcode = '54000'; end if;
  trace := jsonb_build_object('config_version', p_config_version, 'config_hash', p_config_hash, 'participant_code', pat.reference_code);
  update public.rehab_ai_conversations set
    messages = messages || jsonb_build_array(
      jsonb_build_object('role', 'patient', 'text', p_patient_text, 'at', now()) || trace,
      jsonb_build_object('role', 'assistant', 'text', p_assistant_text, 'at', now(), 'model', left(coalesce(p_model, 'script'), 80), 'fallback', coalesce(p_fallback, false)) || trace),
    draft = coalesce(p_draft, draft),
    turns = turns + 1,
    fallback_turns = fallback_turns + case when coalesce(p_fallback, false) then 1 else 0 end,
    models = case when p_model is null or p_model = any (models) then models else array_append(models, left(p_model, 80)) end,
    status = p_status,
    safety_alert = coalesce(left(p_safety, 60), safety_alert),
    config_version = coalesce(config_version, p_config_version),
    config_hash = coalesce(config_hash, p_config_hash),
    participant_code = coalesce(participant_code, pat.reference_code)
  where id = p_conversation_id
  returning * into conv;
  if p_status = 'safety_stop' then
    perform public.rehab__audit('ai_safety_stop', 'rehab_ai_conversations', conv.id, p_patient_id, jsonb_build_object('alert', p_safety));
  elsif p_status = 'completed' then
    perform public.rehab__audit('ai_conversation_completed', 'rehab_ai_conversations', conv.id, p_patient_id, jsonb_build_object('turns', conv.turns));
  end if;
  return jsonb_build_object('id', conv.id, 'status', conv.status, 'turns', conv.turns);
end $$;

do $$
declare f text;
begin
  foreach f in array array['rehab_admin_ai_config_register(integer, text, text, text, jsonb, jsonb, text)', 'rehab_ai_config_current()', 'rehab_admin_ai_config_history()',
    'rehab_ai_append_turn(uuid, uuid, text, text, jsonb, text, boolean, text, text, integer, text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  grant execute on function public.rehab_admin_ai_config_register(integer, text, text, text, jsonb, jsonb, text) to authenticated, service_role;
  grant execute on function public.rehab_ai_config_current() to authenticated, service_role;
  grant execute on function public.rehab_admin_ai_config_history() to authenticated, service_role;
  grant execute on function public.rehab_ai_append_turn(uuid, uuid, text, text, jsonb, text, boolean, text, text, integer, text) to service_role;
end $$;
