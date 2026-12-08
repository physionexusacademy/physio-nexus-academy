-- PNA CERTIFIED COURSES: certificates earned by passing a timed course exam (75%).
-- NOT yet applied. Apply once in the Supabase SQL Editor (needs the generate_certificate_id() function from certificate-verification.sql).
-- Rows are written only by the server (service role) after it has graded the exam; students can read only their own.

create table if not exists course_certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_id text not null unique default generate_certificate_id(),
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_name text not null check (length(trim(participant_name)) > 1),
  course_slug text not null,
  course_title text not null,
  score_percent int not null check (score_percent between 0 and 100),
  status text not null default 'valid' check (status in ('valid', 'revoked')),
  issued_at timestamptz not null default now(),
  unique (user_id, course_slug)
);

alter table course_certificates enable row level security;
revoke all on table course_certificates from anon, authenticated;
grant select on table course_certificates to authenticated;

drop policy if exists "Student reads own course certificates" on course_certificates;
create policy "Student reads own course certificates" on course_certificates for select using (user_id = auth.uid());

drop policy if exists "Admin reads course certificates" on course_certificates;
create policy "Admin reads course certificates" on course_certificates for select using (is_admin());

-- Public exact-ID verification for course certificates (same ID format as workshop certificates).
create or replace function verify_course_certificate(p_certificate_id text)
returns table (certificate_id text, participant_name text, course_title text, score_percent int, issued_at timestamptz, status text)
language sql stable security definer set search_path = public as $$
  select c.certificate_id, c.participant_name, c.course_title, c.score_percent, c.issued_at, c.status
  from course_certificates c
  where upper(c.certificate_id) = upper(trim(p_certificate_id))
  limit 1;
$$;
revoke all on function verify_course_certificate(text) from public;
grant execute on function verify_course_certificate(text) to anon, authenticated;
