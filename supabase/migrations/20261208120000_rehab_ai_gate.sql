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
