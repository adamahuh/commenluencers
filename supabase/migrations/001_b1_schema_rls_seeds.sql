-- B1: Commenluencers schema, RLS, storage, seeds
-- Applied to Supabase project build-day (pjuypnsqgpgalbzvhqdm) on 2026-12-10 as migration "b1_schema_rls_seeds".

-- ===== Tables =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name text check (display_name is null or char_length(display_name) <= 40),
  avatar_url text,
  bio text check (bio is null or char_length(bio) <= 160),
  created_at timestamptz not null default now()
);

create table public.arenas (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  kind text not null check (kind in ('platform', 'niche')),
  sort int not null default 0
);

create table public.events (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at)
);

create table public.creations (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  arena_slug text not null references public.arenas(slug),
  event_slug text references public.events(slug),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  source_url text check (source_url is null or source_url ~* '^https?://'),
  media_path text,
  created_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.reactions (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('fire', 'lol')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id, kind)
);

create table public.logo_clicks (
  id uuid primary key default gen_random_uuid(),
  logo text not null check (char_length(logo) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.startup_replies (
  id uuid primary key default gen_random_uuid(),
  name text check (name is null or char_length(name) <= 80),
  startup text not null check (char_length(btrim(startup)) between 1 and 200),
  contact text check (contact is null or char_length(contact) <= 120),
  created_at timestamptz not null default now()
);

-- ===== Indexes =====
create index creations_author_idx on public.creations (author_id);
create index creations_arena_event_idx on public.creations (arena_slug, event_slug);
create index creations_event_idx on public.creations (event_slug);
create index creations_created_idx on public.creations (created_at desc);
create index comments_creation_idx on public.comments (creation_id, created_at);
create index comments_author_idx on public.comments (author_id);
create index comments_parent_idx on public.comments (parent_id);
create index reactions_user_idx on public.reactions (user_id);
create index reactions_kind_created_idx on public.reactions (kind, created_at);

-- ===== Functions and triggers =====
-- Profile row is created when an auth user is created. Handle comes from user metadata.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, handle, display_name)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'handle', 'user_' || substr(replace(new.id::text, '-', ''), 1, 8))),
    nullif(new.raw_user_meta_data ->> 'display_name', '')
  );
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Replies are one level deep and stay on the same creation.
create function public.enforce_comment_parent() returns trigger
language plpgsql set search_path = '' as $$
declare p record;
begin
  if new.parent_id is not null then
    select creation_id, parent_id into p from public.comments where id = new.parent_id;
    if not found or p.creation_id <> new.creation_id or p.parent_id is not null then
      raise exception 'replies must target a top-level comment on the same creation' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

create trigger comments_enforce_parent
  before insert on public.comments
  for each row execute function public.enforce_comment_parent();

-- ===== Row level security =====
alter table public.profiles enable row level security;
alter table public.arenas enable row level security;
alter table public.events enable row level security;
alter table public.creations enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.logo_clicks enable row level security;
alter table public.startup_replies enable row level security;

create policy profiles_read on public.profiles for select to anon, authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy arenas_read on public.arenas for select to anon, authenticated using (true);
create policy events_read on public.events for select to anon, authenticated using (true);

create policy creations_read on public.creations for select to anon, authenticated using (true);
create policy creations_insert_own on public.creations for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy creations_update_own on public.creations for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy creations_delete_own on public.creations for delete to authenticated
  using (author_id = (select auth.uid()));

create policy comments_read on public.comments for select to anon, authenticated using (true);
create policy comments_insert_own on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy comments_delete_own on public.comments for delete to authenticated
  using (author_id = (select auth.uid()));

create policy reactions_read on public.reactions for select to anon, authenticated using (true);
create policy reactions_insert_not_own_comment on public.reactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and not exists (
      select 1 from public.comments c
      where c.id = comment_id and c.author_id = (select auth.uid())
    )
  );
create policy reactions_delete_own on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Insert-only for visitors. No select policy, so nobody can read these through the API.
create policy logo_clicks_insert on public.logo_clicks for insert to anon, authenticated
  with check (char_length(logo) between 1 and 40);
create policy startup_replies_insert on public.startup_replies for insert to anon, authenticated
  with check (char_length(btrim(startup)) between 1 and 200);

-- ===== Storage =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('creations', 'creations', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

-- Public bucket: files are readable by URL. No select policy, so the bucket can't be listed.
create policy creations_upload_own_folder on storage.objects for insert to authenticated
  with check (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy creations_delete_own_file on storage.objects for delete to authenticated
  using (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Seeds =====
insert into public.arenas (slug, name, kind, sort) values
  ('youtube', 'YouTube', 'platform', 10),
  ('tiktok', 'TikTok', 'platform', 20),
  ('instagram', 'Instagram', 'platform', 30),
  ('reddit', 'Reddit', 'platform', 40),
  ('x', 'X', 'platform', 50),
  ('twitch', 'Twitch', 'platform', 60),
  ('other', 'Other', 'platform', 70),
  ('supabase', 'Supabase', 'niche', 110),
  ('vercel', 'Vercel', 'niche', 120),
  ('demo-fails', 'Demo fails', 'niche', 130),
  ('ideas', 'Ideas', 'niche', 140),
  ('hot-takes', 'Hot takes', 'niche', 150);

insert into public.events (slug, title, starts_at, ends_at)
values ('build-day', 'Build Day', '2026-12-10 00:00:00+00', '2026-12-11 00:00:00+00');
