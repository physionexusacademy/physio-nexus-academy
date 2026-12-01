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
