-- ===== 20261122120000_rehab_ai_coach.sql =====
-- RehabVerse AI assistant, Phase D: the exercise coach.
--
-- The coach is a text chat on the patient's open exercise day (kind 'coach' in rehab_ai_conversations, which already exists). Two server-only
-- helpers (service role, never callable from a browser), both re-checking that the admin switched AI on for this patient:
--   rehab_ai_coach_notify  tells the treating physiotherapist when the coach routed something to them: a safety problem during exercise
--                          (urgent) or a question only they can answer (attention). At most once per conversation per kind, so a
--                          chatty patient cannot flood the inbox. The patient's own words (shortened) are in the message.
--   rehab_ai_coach_hold    true while the coach has stopped on a safety problem for this day (24 h), so it stays quiet until the physiotherapist
--                          has looked. The patient can still use the normal feedback form.
-- Additive only: no existing object is changed or dropped.

create or replace function public.rehab_ai_coach_notify(p_patient_id uuid, p_conversation_id uuid, p_kind text, p_alert text, p_excerpt text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype; conv public.rehab_ai_conversations%rowtype; flag text; day_no int; ref text;
begin
  select * into pat from public.rehab_patients where id = p_patient_id;
  if not found or pat.status <> 'active' or pat.ai_assist <> 'on' then
    raise exception 'rehab: AI assistance is not enabled' using errcode = '42501';
  end if;
  if p_kind not in ('safety', 'question') then raise exception 'rehab: bad notification kind' using errcode = '22023'; end if;
  select * into conv from public.rehab_ai_conversations where id = p_conversation_id and patient_id = p_patient_id and kind = 'coach' for update;
  if not found then raise exception 'rehab: conversation not found' using errcode = 'P0002'; end if;
  flag := 'notified_' || p_kind;
  if coalesce((conv.draft ->> flag)::boolean, false) then return; end if;
  update public.rehab_ai_conversations set draft = draft || jsonb_build_object(flag, true) where id = conv.id;
  day_no := nullif(conv.draft ->> 'day_number', '')::int;
  ref := pat.reference_code;
  perform public.rehab__notify_admin(
    'ai_coach_' || p_kind,
    case when p_kind = 'safety' then 'urgent' else 'attention' end,
    case when p_kind = 'safety' then 'Exercise coach: ' || ref || ' reported a problem during exercise' else 'Exercise coach: ' || ref || ' has a question for you' end,
    left(ref || case when day_no is not null then ' (day ' || day_no || ')' else '' end || ': ' || regexp_replace(left(coalesce(p_excerpt, ''), 300), '[\r\n\t]+', ' ', 'g'), 1000),
    p_patient_id,
    jsonb_build_object('conversation_id', conv.id, 'alert', left(coalesce(p_alert, ''), 60), 'day', day_no),
    '/admin/rehabverse/patients/' || p_patient_id);
  perform public.rehab__audit('ai_coach_' || p_kind, 'rehab_ai_conversations', conv.id, p_patient_id, jsonb_build_object('alert', left(coalesce(p_alert, ''), 60), 'day', day_no));
end $$;

create or replace function public.rehab_ai_coach_hold(p_patient_id uuid, p_session_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.rehab_ai_conversations c
     where c.patient_id = p_patient_id and c.kind = 'coach' and c.status = 'safety_stop'
       and c.draft ->> 'session_id' = p_session_id::text and c.created_at > now() - interval '24 hours')
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'rehab_ai_coach_notify(uuid, uuid, text, text, text)',
    'rehab_ai_coach_hold(uuid, uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;


-- ===== 20261123120000_rehab_ai_checkin.sql =====
-- RehabVerse AI assistant, Phase E: the recovery check-in chat.
--
-- The check-in chat is a text conversation on the patient's recovery check-in (kind 'feedback' in rehab_ai_conversations, which already
-- exists). It only collects answers and pre-fills the patient's own check-in form; the form (rehab_submit_followup) is what is saved.
-- Two changes, both additive:
--   rehab_ai_coach_notify  (replaced, same signature) now serves conversations of kind 'coach' AND 'feedback'. For a check-in conversation the
--                          message says "Check-in assistant", names the check-in (24h, 48h...) and the notification kind is ai_checkin_*.
--                          Behaviour for the exercise coach is unchanged. Still at most once per conversation per kind, service role only,
--                          and it re-checks that the admin switched AI on for this patient.
--   rehab_ai_checkin_held  (new) the safety-stopped check-in conversation for this day and check-in, if there was one in the last 24 hours,
--                          so the chat stays quiet (and the form stays pre-ticked) until the physiotherapist has looked.

create or replace function public.rehab_ai_coach_notify(p_patient_id uuid, p_conversation_id uuid, p_kind text, p_alert text, p_excerpt text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype; conv public.rehab_ai_conversations%rowtype; flag text; day_no int; ref text; tp text; checkin boolean; who text;
begin
  select * into pat from public.rehab_patients where id = p_patient_id;
  if not found or pat.status <> 'active' or pat.ai_assist <> 'on' then
    raise exception 'rehab: AI assistance is not enabled' using errcode = '42501';
  end if;
  if p_kind not in ('safety', 'question') then raise exception 'rehab: bad notification kind' using errcode = '22023'; end if;
  select * into conv from public.rehab_ai_conversations where id = p_conversation_id and patient_id = p_patient_id and kind in ('coach', 'feedback') for update;
  if not found then raise exception 'rehab: conversation not found' using errcode = 'P0002'; end if;
  flag := 'notified_' || p_kind;
  if coalesce((conv.draft ->> flag)::boolean, false) then return; end if;
  update public.rehab_ai_conversations set draft = draft || jsonb_build_object(flag, true) where id = conv.id;
  checkin := conv.kind = 'feedback';
  who := case when checkin then 'Check-in assistant' else 'Exercise coach' end;
  day_no := nullif(conv.draft ->> 'day_number', '')::int;
  tp := case when conv.draft ->> 'timepoint' in ('later_same_day', '24h', '48h') then conv.draft ->> 'timepoint' else null end;
  ref := pat.reference_code;
  perform public.rehab__notify_admin(
    case when checkin then 'ai_checkin_' else 'ai_coach_' end || p_kind,
    case when p_kind = 'safety' then 'urgent' else 'attention' end,
    case when p_kind = 'safety' then who || ': ' || ref || case when checkin then ' reported a warning sign' else ' reported a problem during exercise' end
         else who || ': ' || ref || case when checkin then ' has something for you to look at' else ' has a question for you' end end,
    left(ref || case when day_no is not null then ' (day ' || day_no || case when checkin and tp is not null then ', ' || tp || ' check-in' else '' end || ')' else '' end
         || ': ' || regexp_replace(left(coalesce(p_excerpt, ''), 300), '[\r\n\t]+', ' ', 'g'), 1000),
    p_patient_id,
    jsonb_build_object('conversation_id', conv.id, 'alert', left(coalesce(p_alert, ''), 60), 'day', day_no, 'timepoint', tp),
    '/admin/rehabverse/patients/' || p_patient_id);
  perform public.rehab__audit(case when checkin then 'ai_checkin_' else 'ai_coach_' end || p_kind, 'rehab_ai_conversations', conv.id, p_patient_id,
    jsonb_build_object('alert', left(coalesce(p_alert, ''), 60), 'day', day_no, 'timepoint', tp));
end $$;

create or replace function public.rehab_ai_checkin_held(p_patient_id uuid, p_session_id uuid, p_timepoint text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', c.id, 'language', c.language, 'messages', c.messages, 'draft', c.draft)
    from public.rehab_ai_conversations c
   where c.patient_id = p_patient_id and c.kind = 'feedback' and c.status = 'safety_stop'
     and c.draft ->> 'session_id' = p_session_id::text and c.draft ->> 'timepoint' = p_timepoint
     and c.created_at > now() - interval '24 hours'
   order by c.created_at desc
   limit 1
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'rehab_ai_coach_notify(uuid, uuid, text, text, text)',
    'rehab_ai_checkin_held(uuid, uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;


-- ===== 20261124120000_rehab_ai_pilot.sql =====
-- RehabVerse AI assistant, Phase F: pilot and sign-off.
--
-- Before the AI assistants are opened to everyone, a physiotherapist reviews them (the review pack in Admin) and a small pilot runs.
-- This migration adds, all admin-only and additive:
--   rehab_ai_pilot            one row: how many patients may have AI on during the pilot (default 5), and whether it is open to all.
--   rehab_ai_signoffs         an append-only record of reviews: who, when, the decision, notes, and the version (hash) of the review pack
--                             that was reviewed. Any later change to a prompt or wording changes the version, so a sign-off never
--                             silently covers text nobody reviewed.
--   rehab_admin_ai_pilot()    what the pilot dashboard shows: settings, enabled patients, usage per assistant, models used, how often a
--                             scripted reply was needed, safety stops, notices routed to the physiotherapist, and how often a patient changed a
--                             check-in answer on the form after the chat.
--   rehab_admin_ai_signoff()  records a review.
--   rehab_admin_set_ai_pilot() changes the limit; "open to all" needs the LATEST sign-off to be "approved" for the CURRENT pack version.
--   rehab_admin_set_ai_assist  (replaced) turning AI on for one more patient is refused once the pilot limit is reached, unless open to all.
--                             Turning it off is never refused, and patients who already have it keep it.

create table if not exists public.rehab_ai_pilot (
  id boolean primary key default true check (id),
  max_patients integer not null default 5 check (max_patients between 1 and 500),
  open_to_all boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.rehab_ai_pilot (id) values (true) on conflict do nothing;
alter table public.rehab_ai_pilot enable row level security;
revoke all on public.rehab_ai_pilot from anon, authenticated;
create or replace trigger rehab_ai_pilot_touch before update on public.rehab_ai_pilot for each row execute function public.rehab__touch();

create table if not exists public.rehab_ai_signoffs (
  id uuid primary key default gen_random_uuid(),
  reviewer_name text not null check (char_length(btrim(reviewer_name)) between 2 and 100),
  decision text not null check (decision in ('approved', 'approved_with_changes', 'not_approved')),
  notes text check (char_length(notes) <= 3000),
  pack_version text not null check (char_length(pack_version) between 6 and 40),
  signed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.rehab_ai_signoffs enable row level security;
revoke all on public.rehab_ai_signoffs from anon, authenticated;

create or replace function public.rehab_ai_signoffs_immutable() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'rehab: sign-offs cannot be changed or deleted' using errcode = '42501';
end $$;
revoke all on function public.rehab_ai_signoffs_immutable() from public, anon, authenticated;
create or replace trigger rehab_ai_signoffs_no_change before update or delete on public.rehab_ai_signoffs for each row execute function public.rehab_ai_signoffs_immutable();

create or replace function public.rehab_admin_ai_pilot()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare cfg public.rehab_ai_pilot%rowtype;
begin
  perform public.rehab__require_admin();
  select * into cfg from public.rehab_ai_pilot limit 1;
  return jsonb_build_object(
    'settings', jsonb_build_object('max_patients', coalesce(cfg.max_patients, 5), 'open_to_all', coalesce(cfg.open_to_all, false), 'updated_at', cfg.updated_at),
    'enabled_patients', (select count(*) from public.rehab_patients where ai_assist = 'on'),
    'patients', coalesce((
      select jsonb_agg(row_to_json(x)::jsonb order by x.enabled_at desc nulls last)
        from (select p.id, p.reference_code, p.ai_assist_changed_at as enabled_at,
                     (select count(*) from public.rehab_ai_conversations c where c.patient_id = p.id) as conversations,
                     (select max(c.updated_at) from public.rehab_ai_conversations c where c.patient_id = p.id) as last_at
                from public.rehab_patients p where p.ai_assist = 'on' order by p.ai_assist_changed_at desc nulls last limit 50) x), '[]'::jsonb),
    'signoffs', coalesce((
      select jsonb_agg(row_to_json(s)::jsonb order by s.created_at desc)
        from (select id, reviewer_name, decision, notes, pack_version, created_at from public.rehab_ai_signoffs order by created_at desc limit 10) s), '[]'::jsonb),
    'kinds', coalesce((
      select jsonb_agg(row_to_json(k)::jsonb order by k.kind)
        from (select kind, count(*) as conversations,
                     count(*) filter (where status = 'completed') as completed,
                     count(*) filter (where status = 'abandoned') as abandoned,
                     count(*) filter (where status = 'open') as open,
                     count(*) filter (where status = 'safety_stop') as safety_stops,
                     coalesce(sum(turns), 0) as turns, coalesce(sum(fallback_turns), 0) as fallback_turns,
                     count(distinct patient_id) as patients
                from public.rehab_ai_conversations group by kind) k), '[]'::jsonb),
    'models', coalesce((
      select jsonb_agg(row_to_json(m)::jsonb order by m.conversations desc)
        from (select model, count(*) as conversations from public.rehab_ai_conversations c, unnest(c.models) as model group by model) m), '[]'::jsonb),
    'routed', coalesce((
      select jsonb_object_agg(kind, n)
        from (select kind, count(*) as n from public.rehab_notifications
               where audience = 'admin' and kind in ('ai_coach_safety', 'ai_coach_question', 'ai_checkin_safety', 'ai_checkin_question') group by kind) r), '{}'::jsonb),
    'checkin', (
      select jsonb_build_object('saved', count(*), 'changed', count(*) filter (where changed))
        from (select
                ((a ->> 'pain') ~ '^\d+$' and (a ->> 'pain')::int is distinct from o.pain)
                or ((a ->> 'symptom_response') in ('better', 'same', 'worse') and (a ->> 'symptom_response') is distinct from o.symptom_response)
                or ((a ->> 'function_score') ~ '^\d+$' and (a ->> 'function_score')::int is distinct from o.function_score)
                or ((a ->> 'new_symptoms') in ('true', 'false') and (a ->> 'new_symptoms')::boolean is distinct from o.new_symptoms) as changed
                from public.rehab_ai_conversations c
                cross join lateral (select case when jsonb_typeof(c.draft -> 'answers') = 'object' then c.draft -> 'answers' end as a) x
                join public.rehab_errp_observations o on o.session_id::text = c.draft ->> 'session_id' and o.timepoint = c.draft ->> 'timepoint'
               where c.kind = 'feedback' and a is not null) t)
  );
end $$;

create or replace function public.rehab_admin_ai_signoff(p_reviewer text, p_decision text, p_notes text, p_pack_version text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare actor uuid := public.rehab__require_admin(); rec public.rehab_ai_signoffs%rowtype;
begin
  if char_length(btrim(coalesce(p_reviewer, ''))) not between 2 and 100 then raise exception 'rehab: reviewer name required' using errcode = '22023'; end if;
  if p_decision not in ('approved', 'approved_with_changes', 'not_approved') then raise exception 'rehab: invalid decision' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_pack_version, ''))) not between 6 and 40 then raise exception 'rehab: pack version required' using errcode = '22023'; end if;
  insert into public.rehab_ai_signoffs (reviewer_name, decision, notes, pack_version, signed_by)
  values (btrim(p_reviewer), p_decision, nullif(left(btrim(coalesce(p_notes, '')), 3000), ''), btrim(p_pack_version), actor)
  returning * into rec;
  perform public.rehab__audit('ai_pack_signoff', 'rehab_ai_signoffs', rec.id, null, jsonb_build_object('decision', rec.decision, 'pack_version', rec.pack_version));
  return jsonb_build_object('id', rec.id, 'decision', rec.decision, 'pack_version', rec.pack_version, 'created_at', rec.created_at);
end $$;

create or replace function public.rehab_admin_set_ai_pilot(p_max integer, p_open_to_all boolean, p_pack_version text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare actor uuid := public.rehab__require_admin(); last_signoff public.rehab_ai_signoffs%rowtype; cfg public.rehab_ai_pilot%rowtype;
begin
  if p_max is null or p_max not between 1 and 500 then raise exception 'rehab: invalid_limit' using errcode = '22023'; end if;
  if coalesce(p_open_to_all, false) then
    select * into last_signoff from public.rehab_ai_signoffs order by created_at desc limit 1;
    if not found or last_signoff.decision <> 'approved' or last_signoff.pack_version is distinct from p_pack_version then
      raise exception 'rehab: signoff_required' using errcode = '55000';
    end if;
  end if;
  insert into public.rehab_ai_pilot (id, max_patients, open_to_all, updated_by) values (true, p_max, coalesce(p_open_to_all, false), actor)
  on conflict (id) do update set max_patients = excluded.max_patients, open_to_all = excluded.open_to_all, updated_by = excluded.updated_by
  returning * into cfg;
  perform public.rehab__audit('ai_pilot_settings', 'rehab_ai_pilot', null, null, jsonb_build_object('max_patients', cfg.max_patients, 'open_to_all', cfg.open_to_all, 'pack_version', p_pack_version));
  return jsonb_build_object('max_patients', cfg.max_patients, 'open_to_all', cfg.open_to_all);
end $$;

create or replace function public.rehab_admin_set_ai_assist(p_patient_id uuid, p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare actor uuid := public.rehab__require_admin(); cur text; nxt text; cfg public.rehab_ai_pilot%rowtype;
begin
  select ai_assist into cur from public.rehab_patients where id = p_patient_id;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  nxt := case when p_enabled then 'on' else 'off' end;
  if nxt <> cur then
    if p_enabled then
      -- the pilot limit: one more patient is refused once the limit is reached (unless the physiotherapist has opened AI to everyone)
      select * into cfg from public.rehab_ai_pilot limit 1;
      if not coalesce(cfg.open_to_all, false) and (select count(*) from public.rehab_patients where ai_assist = 'on') >= coalesce(cfg.max_patients, 5) then
        raise exception 'rehab: pilot_limit' using errcode = '54000';
      end if;
    end if;
    update public.rehab_patients set ai_assist = nxt, ai_assist_changed_at = now(), ai_assist_changed_by = actor where id = p_patient_id;
    perform public.rehab__audit(case when p_enabled then 'ai_assist_enabled' else 'ai_assist_disabled' end,
      'rehab_patients', p_patient_id, p_patient_id, jsonb_build_object('from', cur, 'to', nxt, 'by', 'admin'));
    perform public.rehab__notify_patient(p_patient_id, 'ai_assist', 'info',
      case when p_enabled then 'An AI assistant is now available to you' else 'AI assistance is now off for you' end,
      case when p_enabled then 'Your physiotherapist switched on the AI assistant for your RehabVerse. When you start your assessment you can talk with it instead of filling in the form. Your physiotherapist stays in charge of your care.'
           else 'Your physiotherapist switched off AI assistance. RehabVerse works as usual.' end,
      '{}'::jsonb, '/rehabverse/me');
  end if;
  return jsonb_build_object('ai_assist', nxt);
end $$;

do $$
declare f text;
begin
  foreach f in array array['rehab_admin_ai_pilot()', 'rehab_admin_ai_signoff(text, text, text, text)', 'rehab_admin_set_ai_pilot(integer, boolean, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;


-- ===== 20261125120000_rehab_ai_pilot_no_limit.sql =====
-- RehabVerse AI assistant: the pilot no longer limits how many patients may have AI on.
--
-- Phase F capped the pilot at 5 patients. For the research study that is too few, and a cap is not a safety control (each patient's AI is
-- already switched on by the physiotherapist, one by one, and every conversation is guarded and logged), so by default there is now no
-- limit. The limit stays available as an optional setting: "no limit" is stored as 100000 (a number no clinic reaches), so the existing
-- functions keep working unchanged and the dashboard simply shows "No limit".
--
-- Additive and safe to run twice: it widens a check, changes a default, moves the default row from the old 5 to "no limit" (a limit someone
-- set on purpose is left alone) and replaces rehab_admin_set_ai_pilot so that the new range is accepted.

alter table public.rehab_ai_pilot drop constraint if exists rehab_ai_pilot_max_patients_check;
alter table public.rehab_ai_pilot add constraint rehab_ai_pilot_max_patients_check check (max_patients between 1 and 100000);
alter table public.rehab_ai_pilot alter column max_patients set default 100000;
update public.rehab_ai_pilot set max_patients = 100000 where max_patients = 5;

create or replace function public.rehab_admin_set_ai_pilot(p_max integer, p_open_to_all boolean, p_pack_version text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare actor uuid := public.rehab__require_admin(); last_signoff public.rehab_ai_signoffs%rowtype; cfg public.rehab_ai_pilot%rowtype;
begin
  if p_max is null or p_max not between 1 and 100000 then raise exception 'rehab: invalid_limit' using errcode = '22023'; end if;
  if coalesce(p_open_to_all, false) then
    select * into last_signoff from public.rehab_ai_signoffs order by created_at desc limit 1;
    if not found or last_signoff.decision <> 'approved' or last_signoff.pack_version is distinct from p_pack_version then
      raise exception 'rehab: signoff_required' using errcode = '55000';
    end if;
  end if;
  insert into public.rehab_ai_pilot (id, max_patients, open_to_all, updated_by) values (true, p_max, coalesce(p_open_to_all, false), actor)
  on conflict (id) do update set max_patients = excluded.max_patients, open_to_all = excluded.open_to_all, updated_by = excluded.updated_by
  returning * into cfg;
  perform public.rehab__audit('ai_pilot_settings', 'rehab_ai_pilot', null, null, jsonb_build_object('max_patients', cfg.max_patients, 'open_to_all', cfg.open_to_all, 'pack_version', p_pack_version));
  return jsonb_build_object('max_patients', cfg.max_patients, 'open_to_all', cfg.open_to_all);
end $$;

revoke all on function public.rehab_admin_set_ai_pilot(integer, boolean, text) from public, anon;
grant execute on function public.rehab_admin_set_ai_pilot(integer, boolean, text) to authenticated;


-- ===== 20261126120000_rehab_account_approval.sql =====
-- RehabVerse account approval (26 Nov 2026).
--
-- A new RehabVerse account is a REQUEST that the clinic approves, instead of an e-mail confirmation link.
--   * The server creates the sign-in (already confirmed, no e-mail is sent) and the patient record with status 'pending'.
--   * Every patient function already requires status = 'active' (rehab__require_patient), so a pending or rejected
--     person can do nothing except see that their request is waiting; no clinical data exists for them.
--   * The admin sees the waiting requests (name, phone, city, age) in rehab_admin_registrations() and approves or
--     rejects with rehab_admin_decide_patient(); both decisions are written to the audit log.
-- Existing patients are active and are not touched.

alter table public.rehab_patients drop constraint if exists rehab_patients_status_check;
alter table public.rehab_patients
  add constraint rehab_patients_status_check check (status in ('pending', 'active', 'rejected', 'archived'));
alter table public.rehab_patients add column if not exists decided_by uuid references auth.users (id) on delete set null;
alter table public.rehab_patients add column if not exists decided_at timestamptz;
alter table public.rehab_patients add column if not exists decision_note text check (decision_note is null or char_length(decision_note) <= 500);

-- New accounts start as pending and the clinic is told. An existing record (the same person registering again) keeps its status.
create or replace function public.rehab_register_patient(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); age int; mail text; rec_id uuid; rec_code text; rec_lang text; rec_status text; is_new boolean; person text;
begin
  if uid is null then raise exception 'rehab: not authorised' using errcode = '42501'; end if;
  if public.is_admin() then raise exception 'rehab: staff accounts cannot be patients' using errcode = '42501'; end if;
  age := public.rehab__int(p_payload, 'age_years', 0, 120, true);
  if age < 18 then raise exception 'rehab: under_18' using errcode = '22023'; end if;
  if not public.rehab__bool(p_payload, 'consent', false) then
    raise exception 'rehab: consent is required' using errcode = '22023';
  end if;
  mail := nullif(btrim(coalesce(auth.jwt() ->> 'email', '')), '');
  person := public.rehab__text(p_payload, 'full_name', 100, true);
  insert into public.rehab_patients (user_id, full_name, email, age_years, sex, phone, city, preferred_language, consent_version, status)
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
    'pending'
  )
  on conflict (user_id) do update
    set full_name = excluded.full_name, age_years = excluded.age_years, sex = excluded.sex, phone = excluded.phone,
        city = excluded.city, preferred_language = excluded.preferred_language, email = coalesce(excluded.email, public.rehab_patients.email)
  returning id, reference_code, preferred_language, status, (xmax = 0) into rec_id, rec_code, rec_lang, rec_status, is_new;
  if is_new then
    perform public.rehab__audit('patient.registration_requested', 'patient', rec_id, rec_id, jsonb_build_object('reference_code', rec_code));
    perform public.rehab__notify_admin('registration', 'info', 'New account request: ' || person, 'Waiting for your approval in Account requests.', rec_id,
      jsonb_build_object('reference_code', rec_code), '/admin/rehabverse');
  end if;
  return jsonb_build_object('id', rec_id, 'reference_code', rec_code, 'preferred_language', rec_lang, 'status', rec_status);
end $$;

-- The overview now says whether the account is waiting, active or rejected (and why), so the app can show the right screen.
create or replace function public.rehab_my_overview()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype; prog public.rehab_programmes%rowtype; result jsonb;
begin
  if auth.uid() is null then raise exception 'rehab: not authorised' using errcode = '42501'; end if;
  select * into pat from public.rehab_patients where user_id = auth.uid();
  if not found then return jsonb_build_object('patient', null); end if;
  select * into prog from public.rehab_programmes where patient_id = pat.id and status <> 'draft'
   order by case status when 'active' then 0 when 'paused' then 1 else 2 end, created_at desc limit 1;

  result := jsonb_build_object(
    'patient', jsonb_build_object('id', pat.id, 'reference_code', pat.reference_code, 'full_name', pat.full_name,
                                  'preferred_language', pat.preferred_language, 'age_years', pat.age_years, 'ai_assist', pat.ai_assist,
                                  'status', pat.status, 'decision_note', case when pat.status = 'rejected' then pat.decision_note else null end),
    'assessments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'status', a.status, 'red_flag_level', a.red_flag_level,
                      'regions', a.regions, 'pain_now', a.pain_now, 'submitted_at', a.submitted_at) order by a.submitted_at desc)
                     from (select * from public.rehab_assessments where patient_id = pat.id order by submitted_at desc limit 5) a), '[]'::jsonb),
    'unread_notifications', (select count(*) from public.rehab_notifications where audience = 'patient' and patient_id = pat.id and read_at is null)
  );
  if prog.id is not null then
    result := result || jsonb_build_object(
      'programme', jsonb_build_object('id', prog.id, 'title', prog.title, 'goal', prog.goal, 'status', prog.status,
          'pause_reason', prog.pause_reason, 'errp_schedule', to_jsonb(prog.errp_schedule), 'approved_at', prog.approved_at,
          'unlock_mode', prog.unlock_mode, 'min_hours_between_sessions', prog.min_hours_between_sessions),
      'sessions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id, 'day_number', s.day_number, 'title', s.title,
          'status', s.status, 'available_from', s.available_from, 'released_at', s.released_at,
          'patient_note', case when s.status = 'locked' then null else s.patient_note end,
          'exercise_count', case when s.status = 'locked' then null else (select count(*) from public.rehab_session_exercises e where e.session_id = s.id) end,
          'feedback_submitted_at', f.submitted_at,
          'review_message', (select r.patient_message from public.rehab_reviews r where r.session_id = s.id and r.patient_message is not null order by r.created_at desc limit 1)
        ) order by s.day_number)
        from public.rehab_sessions s left join public.rehab_feedback f on f.session_id = s.id
        where s.programme_id = prog.id and s.status <> 'cancelled'), '[]'::jsonb)
    );
  end if;
  return result;
end $$;

-- The waiting requests (with the contact details the clinic needs to check who it is) and the last decisions.
create or replace function public.rehab_admin_registrations()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'pending', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'reference_code', p.reference_code, 'full_name', p.full_name,
        'email', p.email, 'phone', p.phone, 'city', p.city, 'age_years', p.age_years, 'sex', p.sex,
        'preferred_language', p.preferred_language, 'created_at', p.created_at) order by p.created_at)
        from public.rehab_patients p where p.status = 'pending'), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by (x ->> 'decided_at') desc) from (
        select jsonb_build_object('id', p.id, 'reference_code', p.reference_code, 'full_name', p.full_name, 'phone', p.phone,
               'preferred_language', p.preferred_language, 'status', p.status, 'decided_at', p.decided_at, 'decision_note', p.decision_note) x
        from public.rehab_patients p where p.decided_at is not null order by p.decided_at desc limit 8) t), '[]'::jsonb)
  );
end $$;

-- Approve (the person can sign in and start) or reject (with a reason the person can read). A rejected request can be approved later.
create or replace function public.rehab_admin_decide_patient(p_patient_id uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype; next_status text;
begin
  perform public.rehab__require_admin();
  if p_decision not in ('approve', 'reject') then raise exception 'rehab: unknown decision' using errcode = '22023'; end if;
  select * into pat from public.rehab_patients where id = p_patient_id for update;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  if pat.status not in ('pending', 'rejected') then
    raise exception 'rehab: this account is not waiting for a decision' using errcode = '22023';
  end if;
  next_status := case p_decision when 'approve' then 'active' else 'rejected' end;
  update public.rehab_patients
     set status = next_status, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = pat.id;
  perform public.rehab__audit('patient.' || p_decision, 'patient', pat.id, pat.id, jsonb_build_object('note', left(coalesce(p_note, ''), 500)));
  return jsonb_build_object('id', pat.id, 'status', next_status, 'full_name', pat.full_name, 'phone', pat.phone, 'preferred_language', pat.preferred_language);
end $$;

-- The admin patient list shows the status, so waiting and rejected people are easy to tell apart.
create or replace function public.rehab_admin_patients()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'reference_code', p.reference_code, 'full_name', p.full_name,
      'city', p.city, 'created_at', p.created_at, 'ai_assist', p.ai_assist, 'status', p.status,
      'programme_status', (select pr.status from public.rehab_programmes pr where pr.patient_id = p.id order by pr.created_at desc limit 1))
      order by p.created_at desc) from public.rehab_patients p), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array['rehab_admin_registrations()', 'rehab_admin_decide_patient(uuid, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;


-- ===== 20261127120000_rehab_checker_snapshot.sql =====
-- RehabVerse: the symptom-checker snapshot, and the study setting that decides when a patient sees the screening (27 Nov 2026).
--
-- A patient can now fill the assessment with the same body pictures, history and symptom clues as the public symptom checker. The
-- server works out the screening patterns from the raw answers with the checker engine (never trusting numbers from the browser) and
-- stores ONE snapshot with the assessment:
--   * the exact answers, the engine version that scored them and the patterns it found (a research record that can be re-read later);
--   * the study arm in force when it was saved ('immediate' = the patient sees the screening straight away, 'after_review' = only once
--     the physiotherapist has reviewed the assessment), so changing the setting later never changes an earlier participant's record;
--   * when the screening was first shown to the patient (exposure is logged, never inferred).
-- Snapshots are written only by the server (service role), cannot be edited afterwards (only the "first shown" time is filled in) and are
-- read by the treating physiotherapist (rehab_admin_patient) or by the patient herself/himself (rehab_my_screening, when allowed).

create table if not exists public.rehab_study_settings (
  id boolean primary key default true check (id),
  screening_visibility text not null default 'immediate' check (screening_visibility in ('immediate', 'after_review')),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.rehab_study_settings (id) values (true) on conflict (id) do nothing;
alter table public.rehab_study_settings enable row level security;
revoke all on public.rehab_study_settings from anon, authenticated;

create table if not exists public.rehab_checker_snapshots (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  assessment_id uuid not null unique references public.rehab_assessments (id) on delete cascade,
  engine_version text not null check (char_length(engine_version) between 3 and 40),
  source text not null default 'checker' check (source in ('checker', 'handover')),
  region text not null check (char_length(region) between 2 and 30),
  language text not null default 'en' check (language in ('en', 'ru')),
  answers jsonb not null check (jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) <= 60),
  pain_now smallint check (pain_now between 0 and 10),
  top_patterns jsonb not null default '[]'::jsonb check (jsonb_typeof(top_patterns) = 'array' and jsonb_array_length(top_patterns) <= 3),
  priority smallint not null default 0 check (priority between 0 and 2),
  fracture_screen boolean not null default false,
  nerve_hint text check (nerve_hint is null or char_length(nerve_hint) <= 120),
  arm text not null check (arm in ('immediate', 'after_review')),
  shown_to_patient_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists rehab_checker_snapshots_patient_idx on public.rehab_checker_snapshots (patient_id, created_at desc);
alter table public.rehab_checker_snapshots enable row level security;
revoke all on public.rehab_checker_snapshots from anon, authenticated;

-- A snapshot is a record: nothing but the "first shown" time can change.
create or replace function public.rehab_checker_snapshots_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if (to_jsonb(new) - 'shown_to_patient_at') is distinct from (to_jsonb(old) - 'shown_to_patient_at') then
    raise exception 'rehab: a screening snapshot cannot be changed' using errcode = '55000';
  end if;
  if old.shown_to_patient_at is not null and new.shown_to_patient_at is distinct from old.shown_to_patient_at then
    raise exception 'rehab: the first time shown cannot be changed' using errcode = '55000';
  end if;
  return new;
end $$;
drop trigger if exists rehab_checker_snapshots_guard on public.rehab_checker_snapshots;
create trigger rehab_checker_snapshots_guard before update on public.rehab_checker_snapshots
  for each row execute function public.rehab_checker_snapshots_guard();
revoke all on function public.rehab_checker_snapshots_guard() from public, anon, authenticated;

-- Server only: the action works the patterns out and calls this once, right after the assessment is saved.
create or replace function public.rehab_checker_snapshot_save(p_patient_id uuid, p_assessment_id uuid, p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare arm_now text; new_id uuid; pain smallint;
begin
  if not exists (select 1 from public.rehab_assessments where id = p_assessment_id and patient_id = p_patient_id) then
    raise exception 'rehab: assessment not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_snapshot) is distinct from 'object' then raise exception 'rehab: invalid snapshot' using errcode = '22023'; end if;
  select screening_visibility into arm_now from public.rehab_study_settings where id;
  pain := case when p_snapshot ->> 'pain_now' is null then null else (p_snapshot ->> 'pain_now')::smallint end;
  insert into public.rehab_checker_snapshots (patient_id, assessment_id, engine_version, source, region, language, answers, pain_now, top_patterns,
                                              priority, fracture_screen, nerve_hint, arm)
  values (p_patient_id, p_assessment_id,
          p_snapshot ->> 'engine_version',
          coalesce(nullif(p_snapshot ->> 'source', ''), 'checker'),
          p_snapshot ->> 'region',
          coalesce(nullif(p_snapshot ->> 'language', ''), 'en'),
          coalesce(p_snapshot -> 'answers', '[]'::jsonb),
          pain,
          coalesce(p_snapshot -> 'top', '[]'::jsonb),
          coalesce((p_snapshot ->> 'priority')::smallint, 0),
          coalesce((p_snapshot ->> 'fracture_screen')::boolean, false),
          nullif(p_snapshot ->> 'nerve_hint', ''),
          coalesce(arm_now, 'immediate'))
  on conflict (assessment_id) do nothing
  returning id into new_id;
  if new_id is not null then
    perform public.rehab__audit('screening.saved', 'rehab_checker_snapshots', new_id, p_patient_id,
      jsonb_build_object('engine_version', p_snapshot ->> 'engine_version', 'arm', coalesce(arm_now, 'immediate')));
  end if;
  return jsonb_build_object('saved', new_id is not null);
end $$;

-- What the patient may see of her/his own screening. Showing it is logged the first time (that is the exposure record); asking only whether
-- there is something to show (p_mark_shown = false, used to decide whether to draw the panel) logs nothing.
create or replace function public.rehab_my_screening(p_mark_shown boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pid uuid; a public.rehab_assessments%rowtype; s public.rehab_checker_snapshots%rowtype; can_see boolean;
begin
  pid := public.rehab__require_patient();
  select * into a from public.rehab_assessments where patient_id = pid order by submitted_at desc limit 1;
  if not found then return jsonb_build_object('assessment_id', null, 'visible', false); end if;
  select * into s from public.rehab_checker_snapshots where assessment_id = a.id;
  if not found then return jsonb_build_object('assessment_id', a.id, 'visible', false); end if;
  -- Never when a safety warning was raised: those patients are routed to a clinician, not shown a list of patterns.
  can_see := a.red_flag_level = 'none' and (s.arm = 'immediate' or a.reviewed_at is not null);
  if not can_see then return jsonb_build_object('assessment_id', a.id, 'visible', false, 'waiting_for_review', a.red_flag_level = 'none'); end if;
  if p_mark_shown and s.shown_to_patient_at is null then
    update public.rehab_checker_snapshots set shown_to_patient_at = now() where id = s.id;
    perform public.rehab__audit('screening.shown', 'rehab_checker_snapshots', s.id, pid, jsonb_build_object('arm', s.arm));
  end if;
  return jsonb_build_object('assessment_id', a.id, 'visible', true,
    'snapshot', jsonb_build_object('engine_version', s.engine_version, 'region', s.region, 'language', s.language, 'answers', s.answers,
                                   'pain_now', s.pain_now, 'top', s.top_patterns, 'priority', s.priority,
                                   'fracture_screen', s.fracture_screen, 'nerve_hint', s.nerve_hint));
end $$;

create or replace function public.rehab_admin_study_settings()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return (select jsonb_build_object('screening_visibility', screening_visibility, 'updated_at', updated_at) from public.rehab_study_settings where id);
end $$;

create or replace function public.rehab_admin_set_screening_visibility(p_value text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  if p_value not in ('immediate', 'after_review') then raise exception 'rehab: unknown setting' using errcode = '22023'; end if;
  update public.rehab_study_settings set screening_visibility = p_value, updated_by = auth.uid(), updated_at = now() where id;
  perform public.rehab__audit('study.screening_visibility', 'rehab_study_settings', null, null, jsonb_build_object('value', p_value));
  return jsonb_build_object('screening_visibility', p_value);
end $$;

-- The physiotherapist's record of a patient carries the screening snapshots too (the answers, the patterns, the engine version, the study arm
-- and whether and when the patient was shown them).
create or replace function public.rehab_admin_patient(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare pat public.rehab_patients%rowtype;
begin
  perform public.rehab__require_admin();
  select * into pat from public.rehab_patients where id = p_patient_id;
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'patient', to_jsonb(pat) - 'user_id',
    'assessments', coalesce((select jsonb_agg(to_jsonb(a) order by a.submitted_at desc) from public.rehab_assessments a where a.patient_id = pat.id), '[]'::jsonb),
    'programmes', coalesce((select jsonb_agg(jsonb_build_object(
        'programme', to_jsonb(pr),
        'sessions', coalesce((select jsonb_agg(jsonb_build_object(
            'session', to_jsonb(s),
            'exercises', coalesce((select jsonb_agg(to_jsonb(e) order by e.position) from public.rehab_session_exercises e where e.session_id = s.id), '[]'::jsonb),
            'feedback', (select to_jsonb(f) from public.rehab_feedback f where f.session_id = s.id),
            'completions', coalesce((select jsonb_agg(to_jsonb(c)) from public.rehab_exercise_completions c where c.session_id = s.id), '[]'::jsonb),
            'observations', coalesce((select jsonb_agg(to_jsonb(o) order by o.recorded_at) from public.rehab_errp_observations o where o.session_id = s.id), '[]'::jsonb),
            'reviews', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.rehab_reviews r where r.session_id = s.id), '[]'::jsonb)
          ) order by s.day_number) from public.rehab_sessions s where s.programme_id = pr.id), '[]'::jsonb)
      ) order by pr.created_at desc) from public.rehab_programmes pr where pr.patient_id = pat.id), '[]'::jsonb),
    'adverse_events', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from public.rehab_adverse_events e where e.patient_id = pat.id), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(to_jsonb(l) order by l.at desc) from (select * from public.rehab_audit_log where patient_id = pat.id order by at desc limit 60) l), '[]'::jsonb),
    'ai_conversations', coalesce((select jsonb_agg(to_jsonb(c) - 'patient_id' order by c.created_at desc) from public.rehab_ai_conversations c where c.patient_id = pat.id), '[]'::jsonb),
    'checker_snapshots', coalesce((select jsonb_agg(to_jsonb(k) - 'patient_id' order by k.created_at desc) from public.rehab_checker_snapshots k where k.patient_id = pat.id), '[]'::jsonb)
  );
end $$;

do $$
begin
  revoke all on function public.rehab_checker_snapshot_save(uuid, uuid, jsonb) from public, anon, authenticated;
  grant execute on function public.rehab_checker_snapshot_save(uuid, uuid, jsonb) to service_role;
  revoke all on function public.rehab_my_screening(boolean) from public, anon;
  grant execute on function public.rehab_my_screening(boolean) to authenticated;
  revoke all on function public.rehab_admin_study_settings() from public, anon;
  grant execute on function public.rehab_admin_study_settings() to authenticated;
  revoke all on function public.rehab_admin_set_screening_visibility(text) from public, anon;
  grant execute on function public.rehab_admin_set_screening_visibility(text) to authenticated;
end $$;


-- ===== 20261128120000_rehab_outcomes.sql =====
-- RehabVerse outcome measures (28 Nov 2026).
--
-- A physiotherapist chooses which outcome measures to follow for a patient and how often (a plan). The patient answers the questionnaires that are due; the
-- physiotherapist records the measurements they take themselves. Every answer is stored with the instrument, its version, the time point, the language the
-- words were shown in, who collected it, and a score that the SERVER worked out from the raw answers (the browser never supplies a score). Stored answers cannot be
-- edited afterwards, so a research record is exactly what was answered.
--
--   rehab_outcome_plans      what is followed for a patient (each new plan is a new row; the latest is the live one; earlier ones stay as history)
--   rehab_outcome_responses  one answer set per patient, instrument and time point (never edited)
--
-- Which instruments exist, their wording and their scoring live in code (src/lib/outcomes) and are versioned; the database only keeps the data and enforces who
-- may write and read it.

create table if not exists public.rehab_outcome_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 8),
  anchor_at timestamptz not null default now(),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists rehab_outcome_plans_patient_idx on public.rehab_outcome_plans (patient_id, created_at desc);
alter table public.rehab_outcome_plans enable row level security;
revoke all on public.rehab_outcome_plans from anon, authenticated;

create table if not exists public.rehab_outcome_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  plan_id uuid references public.rehab_outcome_plans (id) on delete set null,
  instrument text not null check (instrument ~ '^[a-z0-9_]{2,30}$'),
  instrument_version smallint not null check (instrument_version >= 1),
  timepoint text not null check (timepoint in ('baseline', 'w1', 'w2', 'w4', 'w6', 'w12', 'discharge')),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 20000),
  score jsonb not null check (jsonb_typeof(score) = 'object' and pg_column_size(score) <= 4000),
  language text not null check (language in ('en', 'ru')),
  collected_by text not null check (collected_by in ('patient', 'therapist')),
  taken_at timestamptz not null default now(),
  unique (patient_id, instrument, timepoint)
);
create index if not exists rehab_outcome_responses_patient_idx on public.rehab_outcome_responses (patient_id, taken_at);
alter table public.rehab_outcome_responses enable row level security;
revoke all on public.rehab_outcome_responses from anon, authenticated;

-- An answer is a record: it cannot be changed afterwards.
create or replace function public.rehab_outcome_responses_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'rehab: an outcome record cannot be changed' using errcode = '55000';
end $$;
drop trigger if exists rehab_outcome_responses_guard on public.rehab_outcome_responses;
create trigger rehab_outcome_responses_guard before update on public.rehab_outcome_responses
  for each row execute function public.rehab_outcome_responses_guard();
revoke all on function public.rehab_outcome_responses_guard() from public, anon, authenticated;

-- What the physiotherapist tells the patient about the results. A message is written by the physiotherapist (it may start from a draft made by fixed rules or
-- smoothed by an AI service; `source` records how it started) and is only ever sent by the physiotherapist. Messages cannot be edited afterwards.
create table if not exists public.rehab_outcome_feedback (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.rehab_patients (id) on delete restrict,
  message text not null check (char_length(message) between 10 and 1500),
  language text not null check (language in ('en', 'ru')),
  source text not null check (source in ('rules', 'ai', 'written')),
  based_on jsonb not null default '{}'::jsonb check (jsonb_typeof(based_on) = 'object' and pg_column_size(based_on) <= 4000),
  sent_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz not null default now()
);
create index if not exists rehab_outcome_feedback_patient_idx on public.rehab_outcome_feedback (patient_id, sent_at desc);
alter table public.rehab_outcome_feedback enable row level security;
revoke all on public.rehab_outcome_feedback from anon, authenticated;
create or replace function public.rehab_outcome_feedback_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'rehab: a message that was sent cannot be changed' using errcode = '55000';
end $$;
drop trigger if exists rehab_outcome_feedback_guard on public.rehab_outcome_feedback;
create trigger rehab_outcome_feedback_guard before update on public.rehab_outcome_feedback
  for each row execute function public.rehab_outcome_feedback_guard();
revoke all on function public.rehab_outcome_feedback_guard() from public, anon, authenticated;

-- The physiotherapist chooses what to follow. The shape is checked here; whether each instrument is available and at its current version is checked by the app.
create or replace function public.rehab_admin_set_outcome_plan(p_patient_id uuid, p_items jsonb, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); e jsonb; seen text[] := '{}'; new_id uuid;
begin
  if not exists (select 1 from public.rehab_patients where id = p_patient_id and status = 'active') then
    raise exception 'rehab: patient not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 8 then
    raise exception 'rehab: choose between 1 and 8 instruments' using errcode = '22023';
  end if;
  for e in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(e) is distinct from 'object'
       or coalesce(e ->> 'instrument', '') !~ '^[a-z0-9_]{2,30}$'
       or coalesce(e ->> 'version', '') !~ '^[0-9]{1,3}$'
       or coalesce(e ->> 'schedule', '') not in ('standard', 'intensive', 'single') then
      raise exception 'rehab: invalid plan entry' using errcode = '22023';
    end if;
    if (e ->> 'instrument') = any (seen) then raise exception 'rehab: an instrument is chosen twice' using errcode = '22023'; end if;
    seen := seen || (e ->> 'instrument');
  end loop;
  insert into public.rehab_outcome_plans (patient_id, items, note, created_by)
  values (p_patient_id, p_items, nullif(btrim(coalesce(p_note, '')), ''), uid) returning id into new_id;
  perform public.rehab__audit('outcomes.plan_set', 'rehab_outcome_plans', new_id, p_patient_id,
    jsonb_build_object('instruments', (select jsonb_agg(x ->> 'instrument') from jsonb_array_elements(p_items) x)));
  perform public.rehab__notify_patient(p_patient_id, 'outcomes_assigned', 'info', 'Questions from your physiotherapist',
    'Your physiotherapist has chosen a few short questionnaires to follow your progress. You will find them on your dashboard.', '{}'::jsonb);
  return jsonb_build_object('id', new_id);
end $$;

-- Server only: the action works the score out from the raw answers and calls this once per answer set.
create or replace function public.rehab_outcome_save(
  p_patient_id uuid, p_plan_id uuid, p_instrument text, p_version int, p_timepoint text, p_answers jsonb, p_score jsonb, p_language text, p_collected_by text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare plan_row public.rehab_outcome_plans%rowtype; new_id uuid;
begin
  if not exists (select 1 from public.rehab_patients where id = p_patient_id and status = 'active') then
    raise exception 'rehab: patient not found' using errcode = 'P0002';
  end if;
  -- Only what the physiotherapist chose (in the live plan, at the version chosen) can be recorded.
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

-- What the patient may see of her/his own outcomes: the live plan and every answer given.
create or replace function public.rehab_my_outcomes()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare pid uuid := public.rehab__require_patient(); plan_row public.rehab_outcome_plans%rowtype;
begin
  select * into plan_row from public.rehab_outcome_plans where patient_id = pid order by created_at desc limit 1;
  if not found then return jsonb_build_object('plan', null, 'responses', '[]'::jsonb); end if;
  return jsonb_build_object(
    'plan', jsonb_build_object('id', plan_row.id, 'items', plan_row.items, 'anchor_at', plan_row.anchor_at),
    'responses', coalesce((select jsonb_agg(jsonb_build_object('instrument', r.instrument, 'version', r.instrument_version, 'timepoint', r.timepoint,
        'answers', r.answers, 'score', r.score, 'language', r.language, 'collected_by', r.collected_by, 'taken_at', r.taken_at) order by r.taken_at)
        from public.rehab_outcome_responses r where r.patient_id = pid), '[]'::jsonb),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('message', f.message, 'language', f.language, 'sent_at', f.sent_at) order by f.sent_at desc)
        from (select * from public.rehab_outcome_feedback where patient_id = pid order by sent_at desc limit 10) f), '[]'::jsonb));
end $$;

-- The physiotherapist's view: the live plan, the plans before it, and every answer.
create or replace function public.rehab_admin_outcomes(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare plan_row public.rehab_outcome_plans%rowtype;
begin
  perform public.rehab__require_admin();
  select * into plan_row from public.rehab_outcome_plans where patient_id = p_patient_id order by created_at desc limit 1;
  return jsonb_build_object(
    'plan', case when plan_row.id is null then null else jsonb_build_object('id', plan_row.id, 'items', plan_row.items, 'anchor_at', plan_row.anchor_at,
                                                                            'note', plan_row.note, 'created_at', plan_row.created_at) end,
    'earlier_plans', (select count(*) from public.rehab_outcome_plans where patient_id = p_patient_id) - case when plan_row.id is null then 0 else 1 end,
    'responses', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'instrument', r.instrument, 'version', r.instrument_version, 'timepoint', r.timepoint,
        'answers', r.answers, 'score', r.score, 'language', r.language, 'collected_by', r.collected_by, 'taken_at', r.taken_at) order by r.taken_at)
        from public.rehab_outcome_responses r where r.patient_id = p_patient_id), '[]'::jsonb),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'message', f.message, 'language', f.language, 'source', f.source, 'sent_at', f.sent_at) order by f.sent_at desc)
        from (select * from public.rehab_outcome_feedback where patient_id = p_patient_id order by sent_at desc limit 20) f), '[]'::jsonb));
end $$;

-- Send a message about the results to the patient. Only the physiotherapist can; the patient is told that a message is waiting (not what it says).
create or replace function public.rehab_admin_send_outcome_feedback(p_patient_id uuid, p_message text, p_language text, p_source text, p_based_on jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); new_id uuid; clean text := btrim(coalesce(p_message, ''));
begin
  if not exists (select 1 from public.rehab_patients where id = p_patient_id and status = 'active') then
    raise exception 'rehab: patient not found' using errcode = 'P0002';
  end if;
  if char_length(clean) not between 10 and 1500 then raise exception 'rehab: the message must be 10 to 1500 characters' using errcode = '22023'; end if;
  if p_language not in ('en', 'ru') or p_source not in ('rules', 'ai', 'written') then raise exception 'rehab: invalid message settings' using errcode = '22023'; end if;
  insert into public.rehab_outcome_feedback (patient_id, message, language, source, based_on, sent_by)
  values (p_patient_id, clean, p_language, p_source, coalesce(p_based_on, '{}'::jsonb), uid) returning id into new_id;
  perform public.rehab__audit('outcomes.feedback_sent', 'rehab_outcome_feedback', new_id, p_patient_id, jsonb_build_object('source', p_source, 'language', p_language));
  perform public.rehab__notify_patient(p_patient_id, 'outcomes_feedback', 'info', 'A message from your physiotherapist',
    'Your physiotherapist has written to you about your progress. You will find it with your questionnaires.', '{}'::jsonb);
  return jsonb_build_object('id', new_id);
end $$;

do $$
begin
  revoke all on function public.rehab_outcome_save(uuid, uuid, text, int, text, jsonb, jsonb, text, text) from public, anon, authenticated;
  grant execute on function public.rehab_outcome_save(uuid, uuid, text, int, text, jsonb, jsonb, text, text) to service_role;
  revoke all on function public.rehab_my_outcomes() from public, anon;
  grant execute on function public.rehab_my_outcomes() to authenticated;
  revoke all on function public.rehab_admin_set_outcome_plan(uuid, jsonb, text) from public, anon;
  grant execute on function public.rehab_admin_set_outcome_plan(uuid, jsonb, text) to authenticated;
  revoke all on function public.rehab_admin_outcomes(uuid) from public, anon;
  grant execute on function public.rehab_admin_outcomes(uuid) to authenticated;
  revoke all on function public.rehab_admin_send_outcome_feedback(uuid, text, text, text, jsonb) from public, anon;
  grant execute on function public.rehab_admin_send_outcome_feedback(uuid, text, text, text, jsonb) to authenticated;
end $$;


-- ===== 20261129120000_rehab_board_research.sql =====
-- RehabVerse therapist board and research record (29 Nov 2026).
--
-- * rehab_admin_board(): one row per active patient with what the physiotherapist needs to see at a glance (the assessment, the programme, how many days were
--   done, what is waiting for review, the last activity, open safety events, the outcome measures and their answers). The traffic lights are worked out
--   from these rows by fixed rules in the app (src/lib/board), so they can be tested and explained.
-- * Research consent: a patient is part of the research record only when the physiotherapist has recorded that research consent was obtained
--   (rehab_patients.research_consent). Registration consent is for the service and is NOT research consent.
-- * rehab_admin_research_export(table): de-identified rows (study id instead of name, age band, month instead of date, no free text, no contact details) for the
--   patients who consented. Every export is written to the audit log.

alter table public.rehab_patients add column if not exists research_consent boolean not null default false;
alter table public.rehab_patients add column if not exists research_consent_at timestamptz;
alter table public.rehab_patients add column if not exists research_consent_note text check (research_consent_note is null or char_length(research_consent_note) <= 300);

-- Only the physiotherapist records it (consent is taken in person or on paper; the note says how). Every change is in the audit log.
create or replace function public.rehab_admin_set_research_consent(p_patient_id uuid, p_consent boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  if p_consent and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'rehab: say how research consent was obtained (a few words)' using errcode = '22023';
  end if;
  update public.rehab_patients
     set research_consent = p_consent, research_consent_at = case when p_consent then now() else null end,
         research_consent_note = case when p_consent then left(btrim(p_note), 300) else research_consent_note end
   where id = p_patient_id and status = 'active';
  if not found then raise exception 'rehab: patient not found' using errcode = 'P0002'; end if;
  perform public.rehab__audit(case when p_consent then 'research.consent_recorded' else 'research.consent_withdrawn' end, 'patient', p_patient_id, p_patient_id,
    jsonb_build_object('note', left(coalesce(p_note, ''), 300)));
  return jsonb_build_object('research_consent', p_consent);
end $$;

create or replace function public.rehab_admin_board()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at desc) from (
    select p.id, p.reference_code, p.full_name, p.age_years, p.sex, p.city, p.created_at, p.research_consent, p.ai_assist,
           a.id as assessment_id, a.status as assessment_status, a.red_flag_level, a.regions, a.pain_now as baseline_pain, a.submitted_at as assessment_submitted_at, a.reviewed_at as assessment_reviewed_at,
           pr.id as programme_id, pr.status as programme_status, pr.pause_reason, pr.approved_at as programme_approved_at,
           (select count(*)::int from public.rehab_sessions s where s.programme_id = pr.id and s.status <> 'cancelled') as days_total,
           (select count(*)::int from public.rehab_sessions s where s.programme_id = pr.id and s.status not in ('cancelled', 'locked')) as days_released,
           (select count(*)::int from public.rehab_feedback f join public.rehab_sessions s on s.id = f.session_id where s.programme_id = pr.id and f.completion <> 'none') as days_done,
           (select count(*)::int from public.rehab_sessions s where s.programme_id = pr.id and s.status = 'awaiting_review') as days_awaiting_review,
           (select min(f.submitted_at) from public.rehab_feedback f join public.rehab_sessions s on s.id = f.session_id where s.programme_id = pr.id and s.status = 'awaiting_review') as awaiting_since,
           (select max(f.submitted_at) from public.rehab_feedback f where f.patient_id = p.id) as last_feedback_at,
           (select f.pain_after from public.rehab_feedback f where f.patient_id = p.id order by f.submitted_at desc limit 1) as last_pain_after,
           (select count(*)::int from public.rehab_adverse_events e where e.patient_id = p.id and e.status = 'open') as open_adverse_events,
           (select jsonb_build_object('items', op.items, 'anchor_at', op.anchor_at) from public.rehab_outcome_plans op where op.patient_id = p.id order by op.created_at desc limit 1) as outcome_plan,
           coalesce((select jsonb_agg(jsonb_build_object('instrument', r.instrument, 'timepoint', r.timepoint, 'primary', r.score -> 'primary', 'collected_by', r.collected_by) order by r.taken_at)
                     from public.rehab_outcome_responses r where r.patient_id = p.id), '[]'::jsonb) as outcome_responses
      from public.rehab_patients p
      left join lateral (select * from public.rehab_assessments x where x.patient_id = p.id order by x.submitted_at desc limit 1) a on true
      left join lateral (select * from public.rehab_programmes y where y.patient_id = p.id and y.status <> 'draft'
                          order by case y.status when 'active' then 0 when 'paused' then 1 else 2 end, y.created_at desc limit 1) pr on true
     where p.status = 'active') t), '[]'::jsonb);
end $$;

create or replace function public.rehab__age_band(a int) returns text language sql immutable set search_path = public, pg_temp as $$
  select case when a is null then null when a >= 70 then '70+' else (a / 10 * 10)::text || '-' || (a / 10 * 10 + 9)::text end
$$;
revoke all on function public.rehab__age_band(int) from public, anon, authenticated;

-- De-identified rows for the patients who consented to research. `p_table` is one of participants, screening, outcomes, daily_feedback, adverse_events.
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
        'ai_assist', p.ai_assist) order by p.reference_code), '[]'::jsonb)
      into out from public.rehab_patients p where p.status = 'active' and p.research_consent;
  elsif p_table = 'screening' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'study_id', p.reference_code, 'engine_version', k.engine_version, 'source', k.source, 'region', k.region, 'language', k.language,
        'answers', (select string_agg(x, '|' order by x) from jsonb_array_elements_text(k.answers) x),
        'pattern_1', k.top_patterns -> 0 ->> 'id', 'pattern_1_score', (k.top_patterns -> 0 ->> 'score')::int,
        'pattern_2', k.top_patterns -> 1 ->> 'id', 'pattern_2_score', (k.top_patterns -> 1 ->> 'score')::int,
        'pattern_3', k.top_patterns -> 2 ->> 'id', 'pattern_3_score', (k.top_patterns -> 2 ->> 'score')::int,
        'priority', k.priority, 'fracture_screen', k.fracture_screen, 'study_arm', k.arm, 'shown_to_patient', k.shown_to_patient_at is not null,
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

do $$
begin
  revoke all on function public.rehab_admin_board() from public, anon;
  grant execute on function public.rehab_admin_board() to authenticated;
  revoke all on function public.rehab_admin_set_research_consent(uuid, boolean, text) from public, anon;
  grant execute on function public.rehab_admin_set_research_consent(uuid, boolean, text) to authenticated;
  revoke all on function public.rehab_admin_research_export(text) from public, anon;
  grant execute on function public.rehab_admin_research_export(text) to authenticated;
end $$;


-- ===== 20261201120000_rehab_formcheck.sql =====
-- RehabVerse camera Form Check: the records it leaves behind.
--
-- NUMBERS ONLY. No video, no image, no landmark coordinates and no audio are ever stored or sent (the pose model runs in the browser). A record holds the finished
-- set's counts, times, ranges and cue counts (patient sets), or, in the therapist-only validation mode, one trial per hold with the blinded reference value
-- next to the camera value (the research study of how accurate the camera is).
--
--   rehab_formcheck_sets    one finished exercise set. kind 'patient': saved for a patient whose AI assistance the admin switched ON (the database checks that, not only
--                           the page). kind 'validation': a study participant, identified by a study code only (never a name); saved by staff.
--   rehab_formcheck_trials  validation mode only: one reading per hold. A trial is written once the assessor's reference value has been entered; the camera value
--                           was captured before and stayed hidden from the assessor until this row was saved (camera_captured_at <= recorded_at).
--   rehab_formcheck_study   one row: when the analysis was locked. Until then a withdrawing participant's records can be removed; after, they cannot.
--
-- Records are immutable (a correction is a new trial that points at the one it corrects). Everything is written through functions: the tables have no
-- privileges for the browser roles, and every change is in the audit log.

create table if not exists public.rehab_formcheck_study (
  id boolean primary key default true check (id),
  analysis_locked_at timestamptz
);
insert into public.rehab_formcheck_study (id) values (true) on conflict do nothing;
alter table public.rehab_formcheck_study enable row level security;
revoke all on public.rehab_formcheck_study from anon, authenticated;

create table if not exists public.rehab_formcheck_sets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('patient', 'validation')),
  patient_id uuid references public.rehab_patients (id) on delete restrict,
  study_code text check (study_code ~ '^[A-Za-z0-9-]{3,24}$'),
  spec_id text not null check (spec_id ~ '^[a-z0-9-]{3,40}$'),
  pass smallint not null default 1 check (pass in (1, 2)),
  side text check (side in ('left', 'right')),
  session_no smallint check (session_no in (1, 2)),
  software jsonb not null check (jsonb_typeof(software) = 'object' and pg_column_size(software) <= 2000),
  device jsonb not null default '{}'::jsonb check (jsonb_typeof(device) = 'object' and pg_column_size(device) <= 3000),
  conditions jsonb not null default '{}'::jsonb check (jsonb_typeof(conditions) = 'object' and pg_column_size(conditions) <= 3000),
  summary jsonb not null check (jsonb_typeof(summary) = 'object' and pg_column_size(summary) <= 12000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'patient' and patient_id is not null and study_code is null) or (kind = 'validation' and study_code is not null and patient_id is null))
);
create index if not exists rehab_formcheck_sets_patient_idx on public.rehab_formcheck_sets (patient_id, created_at) where patient_id is not null;
create index if not exists rehab_formcheck_sets_code_idx on public.rehab_formcheck_sets (study_code, created_at) where study_code is not null;
alter table public.rehab_formcheck_sets enable row level security;
revoke all on public.rehab_formcheck_sets from anon, authenticated;

create table if not exists public.rehab_formcheck_trials (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.rehab_formcheck_sets (id) on delete restrict,
  seq smallint not null check (seq between 1 and 400),
  movement_id text not null check (movement_id ~ '^[a-z0-9-]{3,40}$'),
  movement_type text check (movement_type is null or movement_type ~ '^[a-z0-9-]{3,50}$'),
  repetition smallint check (repetition between 1 and 20),
  camera_value real,
  camera_confidence real check (camera_confidence between 0 and 1),
  reference_value real,
  reference_instrument text check (char_length(reference_instrument) <= 60),
  refused boolean not null default false,
  refused_reason text check (char_length(refused_reason) <= 60),
  instructed_error boolean not null default false,
  cue_fired text check (char_length(cue_fired) <= 60),
  count_tool smallint check (count_tool between 0 and 500),
  count_manual smallint check (count_manual between 0 and 500),
  hold_tool_s real check (hold_tool_s between 0 and 600),
  hold_stopwatch_s real check (hold_stopwatch_s between 0 and 600),
  corrects_id uuid references public.rehab_formcheck_trials (id) on delete restrict,
  camera_captured_at timestamptz,
  recorded_at timestamptz not null default now(),
  unique (set_id, seq),
  -- a reading the camera made must come with its reference value; a count check or a hold timing carries its own pair; a refusal carries only its reason
  check (refused or (camera_value is not null and reference_value is not null) or (count_tool is not null and count_manual is not null) or (hold_tool_s is not null and hold_stopwatch_s is not null)),
  check (camera_captured_at is null or camera_captured_at <= recorded_at)
);
create index if not exists rehab_formcheck_trials_set_idx on public.rehab_formcheck_trials (set_id, seq);
alter table public.rehab_formcheck_trials enable row level security;
revoke all on public.rehab_formcheck_trials from anon, authenticated;

-- A record cannot be changed. Deleting is possible only through rehab_admin_formcheck_withdraw (it switches a local flag on), and never after the analysis is locked.
create or replace function public.rehab_formcheck_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'rehab: a camera record cannot be changed' using errcode = '55000';
  end if;
  if coalesce(current_setting('rehab.formcheck_withdrawal', true), '') <> 'on' then
    raise exception 'rehab: a camera record can only be removed by a withdrawal' using errcode = '55000';
  end if;
  return old;
end $$;
revoke all on function public.rehab_formcheck_guard() from public, anon, authenticated;
drop trigger if exists rehab_formcheck_sets_guard on public.rehab_formcheck_sets;
create trigger rehab_formcheck_sets_guard before update or delete on public.rehab_formcheck_sets for each row execute function public.rehab_formcheck_guard();
drop trigger if exists rehab_formcheck_trials_guard on public.rehab_formcheck_trials;
create trigger rehab_formcheck_trials_guard before update or delete on public.rehab_formcheck_trials for each row execute function public.rehab_formcheck_guard();

create or replace function public.rehab_formcheck_study_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'rehab: the study record cannot be removed' using errcode = '55000'; end if;
  if old.analysis_locked_at is not null and new.analysis_locked_at is distinct from old.analysis_locked_at then
    raise exception 'rehab: the analysis lock cannot be changed' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function public.rehab_formcheck_study_guard() from public, anon, authenticated;
drop trigger if exists rehab_formcheck_study_guard on public.rehab_formcheck_study;
create trigger rehab_formcheck_study_guard before update or delete on public.rehab_formcheck_study for each row execute function public.rehab_formcheck_study_guard();

-- Server only: the page's server action saves a patient's finished set. The database itself refuses unless the admin switched AI assistance ON for this patient.
create or replace function public.rehab_formcheck_save_patient_set(p_patient_id uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare new_id uuid; spec text; pass_no int; side_text text;
begin
  if not exists (select 1 from public.rehab_patients where id = p_patient_id and status = 'active' and ai_assist = 'on') then
    raise exception 'rehab: the camera check is not enabled for this patient' using errcode = '42501';
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object' or jsonb_typeof(p_payload -> 'summary') is distinct from 'object' or jsonb_typeof(p_payload -> 'software') is distinct from 'object' then
    raise exception 'rehab: invalid camera record' using errcode = '22023';
  end if;
  spec := p_payload ->> 'spec_id';
  pass_no := coalesce((p_payload ->> 'pass')::int, 1);
  side_text := nullif(p_payload ->> 'side', '');
  insert into public.rehab_formcheck_sets (kind, patient_id, spec_id, pass, side, software, device, summary)
  values ('patient', p_patient_id, spec, pass_no, side_text, p_payload -> 'software', coalesce(p_payload -> 'device', '{}'::jsonb), p_payload -> 'summary')
  returning id into new_id;
  perform public.rehab__audit('formcheck.set_saved', 'rehab_formcheck_sets', new_id, p_patient_id, jsonb_build_object('spec', spec, 'pass', pass_no));
  return jsonb_build_object('id', new_id);
end $$;

-- Staff only (validation mode): one set for a study participant, by study code.
create or replace function public.rehab_admin_formcheck_save_set(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); new_id uuid;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' or jsonb_typeof(p_payload -> 'summary') is distinct from 'object' or jsonb_typeof(p_payload -> 'software') is distinct from 'object' then
    raise exception 'rehab: invalid camera record' using errcode = '22023';
  end if;
  if (select analysis_locked_at from public.rehab_formcheck_study) is not null then
    raise exception 'rehab: the analysis is locked, no more records can be added' using errcode = '55000';
  end if;
  insert into public.rehab_formcheck_sets (kind, study_code, spec_id, pass, side, session_no, software, device, conditions, summary, created_by)
  values ('validation', p_payload ->> 'study_code', p_payload ->> 'spec_id', coalesce((p_payload ->> 'pass')::int, 1), nullif(p_payload ->> 'side', ''),
          nullif(p_payload ->> 'session_no', '')::int, p_payload -> 'software', coalesce(p_payload -> 'device', '{}'::jsonb), coalesce(p_payload -> 'conditions', '{}'::jsonb), p_payload -> 'summary', uid)
  returning id into new_id;
  perform public.rehab__audit('formcheck.validation_set_saved', 'rehab_formcheck_sets', new_id, null, jsonb_build_object('spec', p_payload ->> 'spec_id', 'session_no', p_payload ->> 'session_no'));
  return jsonb_build_object('id', new_id);
end $$;

-- Staff only: one trial. The reference value is entered first; the camera value (captured earlier and hidden) is saved with it, so the row exists before anyone saw both.
create or replace function public.rehab_admin_formcheck_add_trial(p_set_id uuid, p_trial jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); next_seq int; new_id uuid; refused_flag boolean := coalesce((p_trial ->> 'refused')::boolean, false);
begin
  if not exists (select 1 from public.rehab_formcheck_sets where id = p_set_id and kind = 'validation') then
    raise exception 'rehab: validation set not found' using errcode = 'P0002';
  end if;
  if (select analysis_locked_at from public.rehab_formcheck_study) is not null then
    raise exception 'rehab: the analysis is locked, no more records can be added' using errcode = '55000';
  end if;
  if jsonb_typeof(p_trial) is distinct from 'object' then raise exception 'rehab: invalid trial' using errcode = '22023'; end if;
  select coalesce(max(seq), 0) + 1 into next_seq from public.rehab_formcheck_trials where set_id = p_set_id;
  insert into public.rehab_formcheck_trials (set_id, seq, movement_id, movement_type, repetition, camera_value, camera_confidence, reference_value, reference_instrument,
      refused, refused_reason, instructed_error, cue_fired, count_tool, count_manual, hold_tool_s, hold_stopwatch_s, corrects_id, camera_captured_at)
  values (p_set_id, next_seq, p_trial ->> 'movement_id', p_trial ->> 'movement_type', nullif(p_trial ->> 'repetition', '')::int,
      nullif(p_trial ->> 'camera_value', '')::real, nullif(p_trial ->> 'camera_confidence', '')::real, nullif(p_trial ->> 'reference_value', '')::real, p_trial ->> 'reference_instrument',
      refused_flag, p_trial ->> 'refused_reason', coalesce((p_trial ->> 'instructed_error')::boolean, false), p_trial ->> 'cue_fired',
      nullif(p_trial ->> 'count_tool', '')::int, nullif(p_trial ->> 'count_manual', '')::int, nullif(p_trial ->> 'hold_tool_s', '')::real, nullif(p_trial ->> 'hold_stopwatch_s', '')::real,
      nullif(p_trial ->> 'corrects_id', '')::uuid, nullif(p_trial ->> 'camera_captured_at', '')::timestamptz)
  returning id into new_id;
  perform public.rehab__audit('formcheck.trial_saved', 'rehab_formcheck_trials', new_id, null, jsonb_build_object('set', p_set_id, 'seq', next_seq));
  return jsonb_build_object('id', new_id, 'seq', next_seq);
end $$;

-- Staff only: a patient's camera sets (numbers), newest first.
create or replace function public.rehab_admin_formcheck_patient_sets(p_patient_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'spec_id', s.spec_id, 'pass', s.pass, 'side', s.side, 'created_at', s.created_at,
      'reps', s.summary -> 'reps', 'partial', s.summary -> 'partial', 'best_hold_ms', s.summary -> 'bestHoldMs', 'coverage', s.summary -> 'coverage', 'cues', s.summary -> 'cues',
      'duration_ms', s.summary -> 'durationMs') order by s.created_at desc)
    from (select * from public.rehab_formcheck_sets where patient_id = p_patient_id order by created_at desc limit 200) s), '[]'::jsonb);
end $$;

-- Staff only: the validation study's de-identified export (study code, no names, no dates finer than the month), one row per trial.
create or replace function public.rehab_admin_formcheck_validation_export()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'study_code', s.study_code, 'session', s.session_no, 'spec_id', s.spec_id, 'pass', s.pass, 'side', s.side, 'month', to_char(s.created_at, 'YYYY-MM'),
      'engine', s.software ->> 'engine', 'pose_model_sha256', s.software ->> 'poseModelSha256', 'device', s.device, 'conditions', s.conditions,
      'seq', t.seq, 'movement_id', t.movement_id, 'movement_type', t.movement_type, 'repetition', t.repetition,
      'camera_value', t.camera_value, 'camera_confidence', t.camera_confidence, 'reference_value', t.reference_value, 'reference_instrument', t.reference_instrument,
      'refused', t.refused, 'refused_reason', t.refused_reason, 'instructed_error', t.instructed_error, 'cue_fired', t.cue_fired,
      'count_tool', t.count_tool, 'count_manual', t.count_manual, 'hold_tool_s', t.hold_tool_s, 'hold_stopwatch_s', t.hold_stopwatch_s, 'corrects', t.corrects_id is not null)
      order by s.study_code, s.session_no, t.movement_id, t.seq)
    from public.rehab_formcheck_trials t join public.rehab_formcheck_sets s on s.id = t.set_id where s.kind = 'validation'), '[]'::jsonb);
end $$;

-- Staff only: the study codes and how many trials each has (to run the visit and to answer a withdrawal).
create or replace function public.rehab_admin_formcheck_codes()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.rehab__require_admin();
  return jsonb_build_object(
    'locked_at', (select analysis_locked_at from public.rehab_formcheck_study),
    'codes', coalesce((select jsonb_agg(jsonb_build_object('study_code', c.study_code, 'sets', c.sets, 'trials', c.trials, 'sessions', c.sessions) order by c.study_code)
      from (select s.study_code, count(distinct s.id) as sets, count(t.id) as trials, array_agg(distinct s.session_no) filter (where s.session_no is not null) as sessions
              from public.rehab_formcheck_sets s left join public.rehab_formcheck_trials t on t.set_id = s.id where s.kind = 'validation' group by s.study_code) c), '[]'::jsonb));
end $$;

-- Staff only: a participant withdraws. Their records are removed from the working dataset, but only before the analysis is locked.
create or replace function public.rehab_admin_formcheck_withdraw(p_study_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); removed_trials int; removed_sets int;
begin
  if (select analysis_locked_at from public.rehab_formcheck_study) is not null then
    raise exception 'rehab: the analysis is locked, records can no longer be removed' using errcode = '55000';
  end if;
  perform set_config('rehab.formcheck_withdrawal', 'on', true);
  delete from public.rehab_formcheck_trials t using public.rehab_formcheck_sets s where t.set_id = s.id and s.kind = 'validation' and s.study_code = p_study_code;
  get diagnostics removed_trials = row_count;
  delete from public.rehab_formcheck_sets where kind = 'validation' and study_code = p_study_code;
  get diagnostics removed_sets = row_count;
  perform set_config('rehab.formcheck_withdrawal', 'off', true);
  perform public.rehab__audit('formcheck.withdrawal', 'rehab_formcheck_sets', null, null, jsonb_build_object('study_code', p_study_code, 'sets', removed_sets, 'trials', removed_trials));
  return jsonb_build_object('sets', removed_sets, 'trials', removed_trials);
end $$;

-- Staff only: lock the analysis (one way). After this no record can be added or removed.
create or replace function public.rehab_admin_formcheck_lock_analysis()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.rehab__require_admin(); at timestamptz;
begin
  update public.rehab_formcheck_study set analysis_locked_at = coalesce(analysis_locked_at, now()) returning analysis_locked_at into at;
  perform public.rehab__audit('formcheck.analysis_locked', 'rehab_formcheck_study', null, null, jsonb_build_object('locked_at', at));
  return jsonb_build_object('locked_at', at);
end $$;

do $$
begin
  revoke all on function public.rehab_formcheck_save_patient_set(uuid, jsonb) from public, anon, authenticated;
  grant execute on function public.rehab_formcheck_save_patient_set(uuid, jsonb) to service_role;
  revoke all on function public.rehab_admin_formcheck_save_set(jsonb) from public, anon;
  grant execute on function public.rehab_admin_formcheck_save_set(jsonb) to authenticated;
  revoke all on function public.rehab_admin_formcheck_add_trial(uuid, jsonb) from public, anon;
  grant execute on function public.rehab_admin_formcheck_add_trial(uuid, jsonb) to authenticated;
  revoke all on function public.rehab_admin_formcheck_patient_sets(uuid) from public, anon;
  grant execute on function public.rehab_admin_formcheck_patient_sets(uuid) to authenticated;
  revoke all on function public.rehab_admin_formcheck_validation_export() from public, anon;
  grant execute on function public.rehab_admin_formcheck_validation_export() to authenticated;
  revoke all on function public.rehab_admin_formcheck_codes() from public, anon;
  grant execute on function public.rehab_admin_formcheck_codes() to authenticated;
  revoke all on function public.rehab_admin_formcheck_withdraw(text) from public, anon;
  grant execute on function public.rehab_admin_formcheck_withdraw(text) to authenticated;
  revoke all on function public.rehab_admin_formcheck_lock_analysis() from public, anon;
  grant execute on function public.rehab_admin_formcheck_lock_analysis() to authenticated;
end $$;
