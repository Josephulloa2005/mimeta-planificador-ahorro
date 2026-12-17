create table if not exists public.shared_plans (
  id uuid primary key,
  token_hash text not null unique,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  version bigint not null default 1 check (version > 0)
);

alter table public.shared_plans enable row level security;
revoke all on table public.shared_plans from anon, authenticated;
grant all on table public.shared_plans to service_role;
