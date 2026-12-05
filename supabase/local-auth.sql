-- Local demo only. On Supabase, Supabase Auth stores passwords and sessions instead.
create table if not exists local_credentials (
  user_id uuid primary key references users on delete cascade,
  password_hash text not null
);
create table if not exists local_sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  area text not null,
  expires_at timestamptz not null
);
