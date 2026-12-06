-- Helper fills the form by itself after Approve, and company replies are read from the student's connected email.
alter table applications add column if not exists helper_filled_at timestamptz;
alter table application_events add column if not exists source text;   -- 'email', 'student' or null
alter table application_events add column if not exists note text;     -- the email subject, never the email body
alter table application_events add column if not exists email_id text; -- so one email is counted once
create unique index if not exists application_events_email on application_events (application_id, email_id);

-- One connected mailbox per student. The access key is stored encrypted; only the server can read this table.
create table if not exists email_links (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  user_id uuid not null unique,
  address text not null,
  token_enc text not null,
  connected_at timestamptz not null default now(),
  checked_at timestamptz,
  foreign key (company_id, user_id) references users (company_id, id) on delete cascade
);
alter table email_links enable row level security;
