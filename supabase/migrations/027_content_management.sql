-- The content management system: articles, local business reviews, local
-- spotlights, history, travel tips and travel updates. Run after 023.
-- Safe to run more than once. Adds two tables, functions and one storage
-- bucket; changes no stored data and no existing table.
--
-- Administrators write, publish and manage everything. They can add
-- contributors (any active account), who write drafts and send them for
-- review, and give a contributor the right to publish (an editor).

-- 1. Who may write ---------------------------------------------------------------
create table if not exists public.content_contributors (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  can_publish boolean not null default false,
  added_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 'admin', 'editor' (may publish), 'contributor' (drafts only) or null.
create or replace function public.content_role()
returns text
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case
    when auth.uid() is null or not public.is_account_active() then null
    when public.is_admin() then 'admin'
    else (select case when c.can_publish then 'editor' else 'contributor' end from public.content_contributors c where c.user_id = auth.uid())
  end;
$$;

-- 2. Posts -------------------------------------------------------------------------
create table if not exists public.content_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'article'
    check (kind in ('article', 'business_review', 'spotlight', 'history', 'travel_tip', 'update')),
  slug text not null unique check (char_length(slug) between 3 and 80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(trim(title)) between 3 and 120),
  excerpt text not null default '' check (char_length(excerpt) <= 300),
  -- Written in a small Markdown subset; see lib/content/markdown.tsx.
  body text not null default '' check (char_length(body) <= 40000),
  cover_path text check (cover_path is null or cover_path ~ ('^' || id::text || '/[a-z0-9-]+\.(jpg|png|webp)$')),
  cover_alt text not null default '' check (char_length(cover_alt) <= 200),
  location text not null default '' check (char_length(location) <= 80),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  byline text not null default 'Beyond Tropics' check (char_length(trim(byline)) between 2 and 60),
  -- 'draft' → 'review' → 'published' → 'archived'. A post published with a
  -- future date stays out of sight until then.
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  published_at timestamptz,
  is_featured boolean not null default false,
  -- A note from whoever sent the post back to its writer.
  review_note text not null default '' check (char_length(review_note) <= 500),
  -- Reviews of a local business. business_id will point at the business
  -- directory once that table exists; this migration does not own it.
  business_id uuid,
  business_name text not null default '' check (char_length(business_name) <= 120),
  business_address text not null default '' check (char_length(business_address) <= 200),
  business_url text not null default '' check (business_url = '' or (business_url ~ '^https://' and char_length(business_url) <= 300)),
  rating smallint check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published_at is not null),
  check (kind = 'business_review' or (rating is null and business_id is null))
);
create index if not exists idx_content_posts_live on public.content_posts (published_at desc) where status = 'published';
create index if not exists idx_content_posts_kind_live on public.content_posts (kind, published_at desc) where status = 'published';
create index if not exists idx_content_posts_tags on public.content_posts using gin (tags);
create index if not exists idx_content_posts_business on public.content_posts (business_id) where business_id is not null;
create index if not exists idx_content_posts_author on public.content_posts (author_id, updated_at desc);
drop trigger if exists trg_content_posts_updated_at on public.content_posts;
create trigger trg_content_posts_updated_at before update on public.content_posts
  for each row execute function public.set_updated_at();

-- Admins and editors may change any post; a contributor, their own while it is
-- a draft or waiting for review. Takes text so it can check a storage folder.
create or replace function public.can_edit_content(p_post_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case public.content_role()
    when 'admin' then exists (select 1 from public.content_posts where id::text = p_post_id)
    when 'editor' then exists (select 1 from public.content_posts where id::text = p_post_id)
    when 'contributor' then exists (select 1 from public.content_posts where id::text = p_post_id and author_id = auth.uid() and status in ('draft', 'review'))
    else false
  end;
$$;

alter table public.content_contributors enable row level security;
alter table public.content_posts enable row level security;
revoke all on public.content_contributors, public.content_posts from anon, authenticated;

-- Visitors see published posts only, without who wrote them in the system.
grant select (id, kind, slug, title, excerpt, body, cover_path, cover_alt, location, tags, byline, published_at, is_featured,
  business_id, business_name, business_address, business_url, rating, updated_at) on public.content_posts to anon;
grant select, delete on public.content_posts to authenticated;
drop policy if exists content_posts_public_read on public.content_posts;
create policy content_posts_public_read on public.content_posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());
drop policy if exists content_posts_writer_read on public.content_posts;
create policy content_posts_writer_read on public.content_posts for select to authenticated using (
  public.content_role() in ('admin', 'editor') or (author_id = auth.uid() and public.content_role() is not null)
);
-- Writing goes through the functions below. Deleting: admins and editors, or
-- the writer while it is still a draft.
drop policy if exists content_posts_delete on public.content_posts;
create policy content_posts_delete on public.content_posts for delete to authenticated using (
  public.content_role() in ('admin', 'editor') or (author_id = auth.uid() and status = 'draft' and public.content_role() is not null)
);

grant select, delete, update (can_publish) on public.content_contributors to authenticated;
drop policy if exists content_contributors_read on public.content_contributors;
create policy content_contributors_read on public.content_contributors for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists content_contributors_delete on public.content_contributors;
create policy content_contributors_delete on public.content_contributors for delete to authenticated using (public.is_admin());
drop policy if exists content_contributors_update on public.content_contributors;
create policy content_contributors_update on public.content_contributors for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 3. Writing ------------------------------------------------------------------------
create or replace function public.create_content_post(p_kind text)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_name text;
begin
  if public.content_role() is null then raise exception 'You cannot write posts'; end if;
  select left(trim(full_name), 60) into v_name from public.profiles where id = auth.uid();
  insert into public.content_posts (kind, slug, title, byline, author_id)
  values (
    coalesce(p_kind, 'article'),
    'draft-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
    'Untitled',
    case when char_length(coalesce(v_name, '')) >= 2 then v_name else 'Beyond Tropics' end,
    auth.uid()
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.save_content_post(
  p_post_id uuid, p_kind text, p_slug text, p_title text, p_excerpt text, p_body text, p_cover_path text, p_cover_alt text,
  p_location text, p_tags text[], p_byline text, p_business_id uuid, p_business_name text, p_business_address text,
  p_business_url text, p_rating smallint
)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.can_edit_content(p_post_id::text) then raise exception 'Post not found'; end if;
  if exists (select 1 from public.content_posts where slug = lower(trim(p_slug)) and id <> p_post_id) then
    raise exception 'Another post already uses that web address';
  end if;
  update public.content_posts set
    kind = p_kind,
    slug = lower(trim(p_slug)),
    title = trim(p_title),
    excerpt = trim(coalesce(p_excerpt, '')),
    body = trim(coalesce(p_body, '')),
    cover_path = nullif(trim(coalesce(p_cover_path, '')), ''),
    cover_alt = trim(coalesce(p_cover_alt, '')),
    location = trim(coalesce(p_location, '')),
    tags = coalesce((select array_agg(distinct lower(trim(t))) from unnest(p_tags) t where char_length(trim(t)) between 1 and 40), '{}'),
    byline = trim(p_byline),
    business_id = case when p_kind = 'business_review' then p_business_id end,
    business_name = case when p_kind = 'business_review' then trim(coalesce(p_business_name, '')) else '' end,
    business_address = case when p_kind = 'business_review' then trim(coalesce(p_business_address, '')) else '' end,
    business_url = case when p_kind = 'business_review' then trim(coalesce(p_business_url, '')) else '' end,
    rating = case when p_kind = 'business_review' then p_rating end
  where id = p_post_id;
end;
$$;

-- Moves a post along. Contributors send their own drafts for review or take
-- them back; admins and editors publish (now or on a date), send back with a
-- note, unpublish and archive.
create or replace function public.set_content_post_status(p_post_id uuid, p_status text, p_publish_at timestamptz default null, p_note text default '')
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.content_role();
  v_post public.content_posts%rowtype;
begin
  select * into v_post from public.content_posts where id = p_post_id for update;
  if v_post.id is null or not public.can_edit_content(p_post_id::text) then raise exception 'Post not found'; end if;
  if p_status not in ('draft', 'review', 'published', 'archived') then raise exception 'Unknown status'; end if;

  if v_role = 'contributor' then
    if not ((v_post.status = 'draft' and p_status = 'review') or (v_post.status = 'review' and p_status = 'draft')) then
      raise exception 'An editor publishes posts';
    end if;
  end if;

  if p_status = 'review' and (char_length(v_post.body) < 1 or v_post.slug like 'draft-%' or v_post.title = 'Untitled') then
    raise exception 'Give the post a title, a web address and some words first';
  end if;
  if p_status = 'published' then
    if char_length(v_post.body) < 1 or v_post.title = 'Untitled' then raise exception 'Give the post a title and some words first'; end if;
    if v_post.slug like 'draft-%' then raise exception 'Choose a web address for the post first'; end if;
    if v_post.kind = 'business_review' and (char_length(trim(v_post.business_name)) < 2 or v_post.rating is null) then
      raise exception 'A review needs the business name and a rating';
    end if;
  end if;

  update public.content_posts set
    status = p_status,
    published_at = case
      when p_status = 'published' then coalesce(p_publish_at, case when v_post.status = 'published' then v_post.published_at end, now())
      when p_status = 'archived' then published_at
      else null
    end,
    is_featured = case when p_status = 'published' then is_featured else false end,
    review_note = case
      when p_status = 'draft' and v_role in ('admin', 'editor') then left(trim(coalesce(p_note, '')), 500)
      when p_status = 'published' then ''
      else review_note
    end
  where id = p_post_id;
end;
$$;

create or replace function public.set_content_post_featured(p_post_id uuid, p_featured boolean)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if public.content_role() not in ('admin', 'editor') then raise exception 'Only editors can do this'; end if;
  update public.content_posts set is_featured = coalesce(p_featured, false)
  where id = p_post_id and (status = 'published' or not coalesce(p_featured, false));
  if not found then raise exception 'Only published posts can be featured'; end if;
end;
$$;

-- Adds a contributor by the email they signed up with, or changes whether
-- they may publish.
create or replace function public.add_content_contributor(p_email text, p_can_publish boolean)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'Only administrators can do this'; end if;
  select p.id into v_id
  from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email)) and p.account_status = 'active';
  if v_id is null then raise exception 'No active account uses that email'; end if;
  if exists (select 1 from public.profiles where id = v_id and role = 'admin') then raise exception 'Administrators can already write and publish'; end if;
  insert into public.content_contributors (user_id, can_publish) values (v_id, coalesce(p_can_publish, false))
  on conflict (user_id) do update set can_publish = excluded.can_publish;
  return v_id;
end;
$$;

-- 4. Pictures ------------------------------------------------------------------------
-- Covers and pictures in the text, one folder per post. They open by their
-- address so published posts can show them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('content-media', 'content-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists content_media_read on storage.objects;
create policy content_media_read on storage.objects for select to authenticated using (
  bucket_id = 'content-media' and public.can_edit_content((storage.foldername(name))[1])
);
drop policy if exists content_media_insert on storage.objects;
create policy content_media_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'content-media' and public.can_edit_content((storage.foldername(name))[1])
);
drop policy if exists content_media_delete on storage.objects;
create policy content_media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'content-media' and public.can_edit_content((storage.foldername(name))[1])
);

-- 5. The same account gate as every other table, and who may call what ---------------
do $$
declare
  t text;
  fn record;
begin
  foreach t in array array['content_contributors', 'content_posts'] loop
    execute format('drop policy if exists account_status_gate on public.%I', t);
    execute format('create policy account_status_gate on public.%I as restrictive for all to authenticated using (public.is_admin() or public.is_account_active()) with check (public.is_admin() or public.is_account_active())', t);
  end loop;

  for fn in
    select p.oid::regprocedure as signature from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in (
      'content_role', 'can_edit_content', 'create_content_post', 'save_content_post', 'set_content_post_status',
      'set_content_post_featured', 'add_content_contributor'
    )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.signature);
    execute format('grant execute on function %s to authenticated', fn.signature);
  end loop;
end;
$$;
