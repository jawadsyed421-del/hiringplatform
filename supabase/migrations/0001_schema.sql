-- Bench Board schema. Every table has company_id and row level security.
create schema if not exists app;

create type user_role as enum ('super_admin','company_admin','recruiter','candidate');
create type application_status as enum ('applied','screening','interview','offer','rejected','withdrawn');

create table companies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid generated always as (id) stored,
  name text not null,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key, -- same id as auth.users
  company_id uuid not null references companies on delete cascade,
  role user_role not null,
  full_name text not null,
  email text not null unique,
  unique (company_id, id)
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  email text not null,
  role user_role not null default 'recruiter' check (role <> 'super_admin'),
  token_hash text not null,
  expires_at timestamptz not null,
  accepted_at timestamptz
);

create table candidates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  recruiter_id uuid,
  user_id uuid unique, -- the candidate's own login, when they registered themselves
  full_name text not null,
  title text,
  email text, phone text, linkedin_url text,
  visa_status text,
  city text, region text,
  willing_to_relocate boolean not null default false,
  relocation_locations text[] not null default '{}',
  remote_preference text,
  rate_amount numeric, rate_period text check (rate_period in ('hourly','annual')),
  rate_currency text check (rate_currency in ('USD','CAD')),
  notice_period text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, recruiter_id) references users (company_id, id) on update cascade,
  foreign key (company_id, user_id) references users (company_id, id) on update cascade
);

create table candidate_profiles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null,
  version int not null default 1,
  data jsonb not null,
  unique (candidate_id, version),
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade
);

create table resume_files (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null,
  storage_path text not null,
  created_at timestamptz not null default now(),
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade
);

create table job_sources (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  kind text not null, url text, enabled boolean not null default true
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  title text not null, employer text not null, location text,
  work_mode text, employment_type text, visa_terms text, pay text,
  description text, apply_url text, posted_on date, source text not null,
  dedupe_hash text not null,
  status text not null default 'open',
  unique (company_id, id),
  unique (company_id, dedupe_hash)
);

create table job_requirements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  job_id uuid not null,
  data jsonb not null,
  foreign key (company_id, job_id) references jobs (company_id, id) on delete cascade
);

create table saved_searches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null,
  query jsonb not null,
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade
);

create table matches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null, job_id uuid not null,
  score int not null check (score between 0 and 100),
  details jsonb not null,
  unique (candidate_id, job_id),
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade,
  foreign key (company_id, job_id) references jobs (company_id, id) on delete cascade
);

create table resume_versions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null, job_id uuid not null,
  content jsonb not null, source_map jsonb not null,
  pdf_path text, docx_path text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade,
  foreign key (company_id, job_id) references jobs (company_id, id) on delete cascade
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null, job_id uuid not null,
  resume_version_id uuid,
  recruiter_id uuid,
  status application_status not null default 'applied',
  applied_on date not null default current_date,
  url text, notes text,
  unique (company_id, id),
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade,
  foreign key (company_id, job_id) references jobs (company_id, id),
  foreign key (company_id, resume_version_id) references resume_versions (company_id, id),
  foreign key (company_id, recruiter_id) references users (company_id, id) on update cascade
);

create table application_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  application_id uuid not null,
  status application_status not null,
  at timestamptz not null default now(),
  foreign key (company_id, application_id) references applications (company_id, id) on delete cascade
);

create table recruiter_contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  job_id uuid,
  name text, email text, phone text, notes text, last_contacted_on date,
  foreign key (company_id, job_id) references jobs (company_id, id) on delete cascade
);

create table interview_sessions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null, job_id uuid,
  questions jsonb not null default '[]', report jsonb,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, id, candidate_id),
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade,
  foreign key (company_id, job_id) references jobs (company_id, id)
);

create table interview_answers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  session_id uuid not null, candidate_id uuid not null,
  question text not null, answer text, feedback jsonb,
  foreign key (company_id, session_id, candidate_id)
    references interview_sessions (company_id, id, candidate_id) on delete cascade
);

create table practice_links (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  candidate_id uuid not null,
  token_hash text not null, expires_at timestamptz not null,
  foreign key (company_id, candidate_id) references candidates (company_id, id) on delete cascade
);

create table extension_tokens (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  user_id uuid not null,
  token_hash text not null, expires_at timestamptz not null,
  foreign key (company_id, user_id) references users (company_id, id) on update cascade on delete cascade
);

create table ai_usage (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  task text not null, model text not null,
  input_tokens int not null, output_tokens int not null,
  at timestamptz not null default now()
);

create table job_queue (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  kind text not null, payload jsonb not null,
  status text not null default 'queued', attempts int not null default 0,
  run_after timestamptz not null default now()
);

create table audit_log (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  user_id uuid, action text not null, table_name text not null, row_id uuid,
  at timestamptz not null default now()
);

-- Who is asking. security definer so policies do not recurse into users.
create function app.my_company() returns uuid language sql stable security definer set search_path = public as
  $$ select company_id from users where id = auth.uid() $$;
create function app.my_role() returns user_role language sql stable security definer set search_path = public as
  $$ select role from users where id = auth.uid() $$;
create function app.is_super() returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce(app.my_role() = 'super_admin', false) $$;
create function app.is_admin(c uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select app.is_super() or coalesce(c = app.my_company() and app.my_role() = 'company_admin', false) $$;
create function app.in_company(c uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select app.is_super() or coalesce(c = app.my_company(), false) $$;
create function app.sees_candidate(cand uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from candidates x where x.id = cand
       and (app.is_admin(x.company_id) or (x.company_id = app.my_company() and (x.recruiter_id = auth.uid() or x.user_id = auth.uid())))) $$;

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

-- Candidate-bound tables: recruiters see assigned candidates, admins the whole company.
create policy candidates_all on candidates to authenticated
  using (app.is_admin(company_id) or (company_id = app.my_company() and (recruiter_id = auth.uid() or user_id = auth.uid())))
  with check (app.is_admin(company_id) or (company_id = app.my_company() and (recruiter_id = auth.uid() or user_id = auth.uid())));

do $$ declare t text; begin
  foreach t in array array['candidate_profiles','resume_files','saved_searches','resume_versions','applications','interview_sessions','interview_answers'] loop
    execute format('create policy %I on %I to authenticated using (app.in_company(company_id) and app.sees_candidate(candidate_id)) with check (app.in_company(company_id) and app.sees_candidate(candidate_id))', t || '_all', t);
  end loop;
  -- Everyone in the company reads; candidates cannot change them.
  foreach t in array array['jobs','recruiter_contacts','job_sources'] loop
    execute format('create policy %I on %I for select to authenticated using (app.in_company(company_id))', t || '_read', t);
    execute format('create policy %I on %I to authenticated using (app.in_company(company_id) and app.my_role() <> %L) with check (app.in_company(company_id) and app.my_role() <> %L)', t || '_write', t, 'candidate', 'candidate');
  end loop;
end $$;

-- Candidates see only their own user row; staff see their company.
create policy users_read on users for select to authenticated
  using (id = auth.uid() or (app.in_company(company_id) and app.my_role() <> 'candidate'));

-- Written by the server only (no insert/update policy for signed-in users).
create policy matches_read on matches for select to authenticated using (app.sees_candidate(candidate_id));
create policy practice_links_read on practice_links for select to authenticated using (app.sees_candidate(candidate_id));
create policy job_requirements_read on job_requirements for select to authenticated using (app.in_company(company_id));
create policy ai_usage_read on ai_usage for select to authenticated using (app.is_admin(company_id));
create policy audit_log_read on audit_log for select to authenticated using (app.is_admin(company_id));
-- job_queue: no policy, server only.

create policy application_events_all on application_events to authenticated
  using (exists (select 1 from applications a where a.id = application_id))
  with check (app.in_company(company_id) and exists (select 1 from applications a where a.id = application_id));

create policy companies_read on companies for select to authenticated using (app.in_company(id));
create policy companies_write on companies to authenticated using (app.is_super()) with check (app.is_super());
create policy users_write on users to authenticated
  using (app.is_super() or (app.is_admin(company_id) and role <> 'super_admin'))
  with check (app.is_super() or (app.is_admin(company_id) and role <> 'super_admin'));
create policy invitations_admin on invitations to authenticated using (app.is_admin(company_id)) with check (app.is_admin(company_id));
create policy extension_tokens_own on extension_tokens for select to authenticated using (user_id = auth.uid());
