-- Applied to Supabase project build-day on 2026-12-10 as migration "b3_pivot_items_anon_comments_moderation" (version 20261210121924).
-- B3 (pivot): items (videos + questions), anonymous comments / reactions / reports through RPCs,
-- moderation (mask swears, block slurs), rate limits, seeds.

-- ===== Tables =====
create table public.items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('video', 'question')),
  title text not null check (char_length(btrim(title)) between 1 and 140),
  blurb text check (blurb is null or char_length(blurb) <= 200),
  provider text check (provider in ('youtube', 'tiktok')),
  media_id text check (media_id is null or media_id ~ '^[A-Za-z0-9_-]{5,40}$'),
  sensitivity text not null default 'none' check (sensitivity in ('none', 'mild')),
  approved boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  check (
    (kind = 'video' and provider is not null and media_id is not null)
    or (kind = 'question' and provider is null and media_id is null)
  )
);

create table public.item_comments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  visitor_hash text not null,
  ip_hash text,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 24),
  body text not null check (char_length(btrim(body)) between 1 and 280),
  masked boolean not null default false,
  status text not null default 'ok' check (status in ('ok', 'blurred', 'hidden')),
  created_at timestamptz not null default now()
);

create table public.item_reactions (
  comment_id uuid not null references public.item_comments(id) on delete cascade,
  visitor_hash text not null,
  kind text not null check (kind in ('fire', 'lol')),
  created_at timestamptz not null default now(),
  primary key (comment_id, visitor_hash, kind)
);

create table public.item_reports (
  comment_id uuid not null references public.item_comments(id) on delete cascade,
  visitor_hash text not null,
  created_at timestamptz not null default now(),
  primary key (comment_id, visitor_hash)
);

create index item_comments_item_idx on public.item_comments (item_id, created_at desc);
create index item_comments_visitor_idx on public.item_comments (visitor_hash, created_at desc);
create index item_comments_ip_idx on public.item_comments (ip_hash, created_at desc);
create index item_reactions_visitor_idx on public.item_reactions (visitor_hash, created_at desc);
create index items_sort_idx on public.items (sort);

-- ===== Access: reads only, and never the visitor/ip hashes. All writes go through the RPCs below. =====
alter table public.items enable row level security;
alter table public.item_comments enable row level security;
alter table public.item_reactions enable row level security;
alter table public.item_reports enable row level security;

revoke all on public.items, public.item_comments, public.item_reactions, public.item_reports from anon, authenticated;

grant select on public.items to anon, authenticated;
create policy items_read_approved on public.items for select to anon, authenticated using (approved);

grant select (id, item_id, nickname, body, masked, status, created_at) on public.item_comments to anon, authenticated;
create policy item_comments_read_visible on public.item_comments for select to anon, authenticated using (status <> 'hidden');

grant select (comment_id, kind) on public.item_reactions to anon, authenticated;
create policy item_reactions_read on public.item_reactions for select to anon, authenticated using (true);
-- item_reports: no grants, no policies. Only the RPCs touch it.

create view public.comment_cards with (security_invoker = true) as
select c.id, c.item_id, c.nickname, c.body, c.masked, c.status, c.created_at,
       count(r.kind) filter (where r.kind = 'fire')::int as fire,
       count(r.kind) filter (where r.kind = 'lol')::int as lol
from public.item_comments c
left join public.item_reactions r on r.comment_id = c.id
group by c.id;
grant select on public.comment_cards to anon, authenticated;

-- ===== Helpers (not callable through the API) =====
create function public._hash(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(p, 'UTF8'), 'sha256'), 'hex')
$$;

create function public._client_ip_hash() returns text
language plpgsql stable set search_path = '' as $$
declare h json; ip text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  ip := nullif(btrim(split_part(coalesce(h ->> 'x-forwarded-for', h ->> 'x-real-ip', ''), ',', 1)), '');
  if ip is null then return null; end if;
  return public._hash(ip);
end $$;

-- Masks common swears ("***"), blocks slurs. Patterns are anchored to word boundaries.
create function public._moderate(p text, out clean text, out masked boolean, out blocked boolean)
language plpgsql immutable set search_path = '' as $$
declare
  pat text;
  slurs text[] := array[
    'n+[i1!]+g+g+(a+|e+r+)s?', 'f+a+g+(g+[o0]+t+)?s?', 'r+e+t+a+r+d+(s|e+d)?', 'k+[i1]+k+e+s?',
    'c+h+[i1]+n+k+s?', 's+p+[i1]+c+s?', 't+r+a+n+n+(y|[i1]+e+s)', 'w+e+t+b+a+c+k+s?'
  ];
  swears text[] := array[
    'f+u+c+k+\w*', 's+h+[i1]+t+\w*', 'b+[i1]+t+c+h+\w*', 'c+u+n+t+s?', 'd+[i1]+c+k+s?', 'a+s+s+h+[o0]+l+e+s?',
    'b+a+s+t+a+r+d+s?', 'p+[i1]+s+s+(e+d|i+n+g)?', 'c+[o0]+c+k+s?', 'w+a+n+k+(e+r+)?s?', 't+w+a+t+s?', 'b+[o0]+l+l+[o0]+c+k+s'
  ];
begin
  clean := p; masked := false; blocked := false;
  foreach pat in array slurs loop
    if p ~* ('\m(' || pat || ')\M') then
      blocked := true;
      return;
    end if;
  end loop;
  foreach pat in array swears loop
    if clean ~* ('\m(' || pat || ')\M') then
      masked := true;
      clean := regexp_replace(clean, '\m(' || pat || ')\M', '***', 'gi');
    end if;
  end loop;
end $$;

revoke execute on function public._hash(text), public._client_ip_hash(), public._moderate(text) from public, anon, authenticated;

-- ===== Write RPCs (visitor key = random secret kept in the browser; only its hash is stored) =====
create function public.post_comment(p_item uuid, p_key text, p_nickname text, p_body text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_hash text; v_ip text; v_nick text; v_body text; n record; m record; v_id uuid;
begin
  if p_key is null or char_length(p_key) not between 16 and 128 then
    raise exception 'Refresh the page and try again.' using errcode = '22023';
  end if;
  v_hash := public._hash(p_key);
  v_ip := public._client_ip_hash();

  if not exists (select 1 from public.items where id = p_item and approved) then
    raise exception 'That item is gone.' using errcode = '22023';
  end if;

  v_nick := btrim(coalesce(p_nickname, ''));
  v_body := btrim(coalesce(p_body, ''));
  if char_length(v_nick) not between 1 and 24 then
    raise exception 'Nicknames are 1 to 24 characters.' using errcode = '22023';
  end if;
  if char_length(v_body) not between 1 and 280 then
    raise exception 'Comments are 1 to 280 characters.' using errcode = '22023';
  end if;

  select * into n from public._moderate(v_nick);
  if n.blocked or n.masked then
    raise exception 'Pick a different nickname.' using errcode = '22023';
  end if;
  select * into m from public._moderate(v_body);
  if m.blocked then
    raise exception 'That comment breaks the room rules.' using errcode = '22023';
  end if;

  if exists (select 1 from public.item_comments where visitor_hash = v_hash and created_at > now() - interval '10 seconds') then
    raise exception 'Easy. One comment every 10 seconds.' using errcode = '22023';
  end if;
  if (select count(*) from public.item_comments where visitor_hash = v_hash and created_at > now() - interval '1 hour') >= 40 then
    raise exception 'That''s a lot of comments. Take a breather.' using errcode = '22023';
  end if;
  if v_ip is not null and (select count(*) from public.item_comments where ip_hash = v_ip and created_at > now() - interval '1 hour') >= 400 then
    raise exception 'This network is very chatty. Try again in a bit.' using errcode = '22023';
  end if;

  insert into public.item_comments (item_id, visitor_hash, ip_hash, nickname, body, masked)
  values (p_item, v_hash, v_ip, v_nick, m.clean, m.masked)
  returning id into v_id;
  return v_id;
end $$;

create function public.toggle_reaction(p_comment uuid, p_key text, p_kind text)
returns table (fire int, lol int, reacted boolean)
language plpgsql security definer set search_path = '' as $$
declare v_hash text; v_owner text; v_on boolean;
begin
  if p_key is null or char_length(p_key) not between 16 and 128 then
    raise exception 'Refresh the page and try again.' using errcode = '22023';
  end if;
  if p_kind not in ('fire', 'lol') then
    raise exception 'Unknown reaction.' using errcode = '22023';
  end if;
  v_hash := public._hash(p_key);

  select c.visitor_hash into v_owner from public.item_comments c where c.id = p_comment and c.status <> 'hidden';
  if not found then
    raise exception 'That comment is gone.' using errcode = '22023';
  end if;
  if v_owner = v_hash then
    raise exception 'Nice try. You can''t react to your own comment.' using errcode = '22023';
  end if;
  if (select count(*) from public.item_reactions r where r.visitor_hash = v_hash and r.created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Slow down on the reactions.' using errcode = '22023';
  end if;

  delete from public.item_reactions r where r.comment_id = p_comment and r.visitor_hash = v_hash and r.kind = p_kind;
  if found then
    v_on := false;
  else
    insert into public.item_reactions (comment_id, visitor_hash, kind) values (p_comment, v_hash, p_kind);
    v_on := true;
  end if;

  return query
    select count(*) filter (where r.kind = 'fire')::int, count(*) filter (where r.kind = 'lol')::int, v_on
    from public.item_reactions r where r.comment_id = p_comment;
end $$;

create function public.report_comment(p_comment uuid, p_key text)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_hash text; v_owner text; v_status text; v_n int;
begin
  if p_key is null or char_length(p_key) not between 16 and 128 then
    raise exception 'Refresh the page and try again.' using errcode = '22023';
  end if;
  v_hash := public._hash(p_key);
  select c.visitor_hash, c.status into v_owner, v_status from public.item_comments c where c.id = p_comment;
  if not found then
    raise exception 'That comment is gone.' using errcode = '22023';
  end if;
  if v_owner = v_hash then
    raise exception 'You can''t report your own comment. You can ask the host to remove it.' using errcode = '22023';
  end if;

  insert into public.item_reports (comment_id, visitor_hash) values (p_comment, v_hash) on conflict do nothing;
  select count(*) into v_n from public.item_reports where comment_id = p_comment;

  if v_n >= 5 and v_status <> 'hidden' then
    v_status := 'hidden';
  elsif v_n >= 2 and v_status = 'ok' then
    v_status := 'blurred';
  end if;
  update public.item_comments set status = v_status where id = p_comment;
  return v_status;
end $$;

-- Which comments on an item this visitor has reacted to (so buttons show their state).
create function public.my_reactions(p_item uuid, p_key text)
returns table (comment_id uuid, kind text)
language sql stable security definer set search_path = '' as $$
  select r.comment_id, r.kind
  from public.item_reactions r
  join public.item_comments c on c.id = r.comment_id
  where c.item_id = p_item and r.visitor_hash = public._hash(p_key)
$$;

-- Which comments are this visitor's own (so the UI can hide react/report on them).
create function public.my_comments(p_item uuid, p_key text)
returns table (comment_id uuid)
language sql stable security definer set search_path = '' as $$
  select c.id from public.item_comments c where c.item_id = p_item and c.visitor_hash = public._hash(p_key)
$$;

revoke execute on function public.post_comment(uuid, text, text, text), public.toggle_reaction(uuid, text, text),
  public.report_comment(uuid, text), public.my_reactions(uuid, text), public.my_comments(uuid, text) from public;
grant execute on function public.post_comment(uuid, text, text, text), public.toggle_reaction(uuid, text, text),
  public.report_comment(uuid, text), public.my_reactions(uuid, text), public.my_comments(uuid, text) to anon, authenticated;

-- ===== Seeds: approved by Adam on 2026-12-10 =====
insert into public.items (kind, title, blurb, provider, media_id, sensitivity, approved, sort) values
  ('video', 'Keyboard Cat', 'A cat in a blue shirt plays the keyboard. That''s it. That''s the video.', 'youtube', 'J---aiyznGQ', 'none', true, 10),
  ('video', 'Ultimate Dog Tease', 'A dog has opinions about what''s for dinner.', 'youtube', 'nGeKSiCQkPw', 'none', true, 20),
  ('video', 'Mr. Trololo', 'A man sings a song with no words, with total commitment.', 'youtube', 'oavMtUWDBTM', 'none', true, 30),
  ('video', 'Surprised Kitty', 'Seventeen seconds. One kitten. Maximum surprise.', 'youtube', '0Bmhjf0rKe8', 'none', true, 40),
  ('video', 'Shia LaBeouf: Just Do It', 'A very loud pep talk on a green screen.', 'youtube', 'ZXsQAXx_ao0', 'mild', true, 50),
  ('video', 'Ylvis: The Fox', 'What does the fox say? Nobody knows. They tried anyway.', 'youtube', 'jofNR_WkoCE', 'none', true, 60),
  ('question', 'What''s your start-up, in 5 words?', null, null, null, 'none', true, 110),
  ('question', 'Describe your Builder Day project in 3 emojis.', null, null, null, 'none', true, 120),
  ('question', 'What''s the most cursed bug you hit today?', null, null, null, 'none', true, 130),
  ('question', 'What''s the worst idea your AI agent had today?', null, null, null, 'none', true, 140),
  ('question', 'What will you tell your mum you built?', null, null, null, 'none', true, 150),
  ('question', 'Which Supabase feature would you take on a date, and why?', null, null, null, 'none', true, 160);

-- The host's own answers (Adam's words, verbatim), as the first comments on each question.
insert into public.item_comments (item_id, visitor_hash, nickname, body)
select i.id, public._hash('host-seed-' || gen_random_uuid()::text), 'host', a.body
from (values
  (110, 'spotlight commentors across the world'),
  (120, '*crazy* *face*'),
  (130, 'a human'),
  (140, 'make me a drawing tool that couldn''t draw. ffs.'),
  (150, 'that lm the best. another one.'),
  (160, 'probably the database, because it knows the secret why l couldn''t get more yoghurt in my food.')
) as a(sort, body)
join public.items i on i.sort = a.sort and i.kind = 'question';
