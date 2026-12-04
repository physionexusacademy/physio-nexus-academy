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
