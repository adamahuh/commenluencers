-- B3: sign-up attempt log used by the signup Edge Function for rate limiting.
-- Applied to Supabase project build-day on 2026-12-10 as migration "b3_signup_log".
-- RLS on with no policies: only the service role (the function) can touch it.
create table public.signup_log (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index signup_log_ip_created_idx on public.signup_log (ip_hash, created_at desc);
alter table public.signup_log enable row level security;
