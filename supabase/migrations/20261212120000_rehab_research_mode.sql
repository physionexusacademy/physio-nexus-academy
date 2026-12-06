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
