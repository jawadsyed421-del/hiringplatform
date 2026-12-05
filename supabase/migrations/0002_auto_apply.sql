-- Automatic job search: remember which jobs were found for a candidate and the resume tailored for each.
alter table matches add column if not exists resume_version_id uuid;
alter table matches add column if not exists found_at timestamptz not null default now();
alter table matches add column if not exists dismissed boolean not null default false;
alter table interview_sessions add column if not exists tips jsonb;
alter table job_queue add column if not exists updated_at timestamptz not null default now();

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'matches_resume_version_fk') then
    alter table matches add constraint matches_resume_version_fk
      foreign key (company_id, resume_version_id) references resume_versions (company_id, id) on delete set null (resume_version_id);
  end if;
end $$;
