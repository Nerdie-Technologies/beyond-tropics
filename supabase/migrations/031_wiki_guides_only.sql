-- The travel wiki is for tour guides only. Run after 030. Safe to run more than once.
--
--   1. Every entry is for tour guides: "Everyone" entries become guide entries,
--      and signed-out visitors can no longer read any entry.
--   2. Wiki photos move from the public content-media bucket to a private
--      wiki-media bucket. Verified tour guides and administrators read them
--      through short-lived signed addresses; nobody can open them by address.
--
-- Photos already uploaded to content-media are moved to wiki-media with the
-- Storage API (a move keeps the same "<entry id>/<file>.jpg" path, so entries
-- need no change). SQL cannot move the files themselves.

-- 1. Entries ---------------------------------------------------------------------------
update public.wiki_entries set audience = 'guides' where audience <> 'guides';

do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.wiki_entries'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%audience%'
  loop
    execute format('alter table public.wiki_entries drop constraint %I', c.conname);
  end loop;
end;
$$;
alter table public.wiki_entries alter column audience set default 'guides';
alter table public.wiki_entries add constraint wiki_entries_audience_check check (audience = 'guides');

-- Nobody signed out reads the wiki any more.
drop policy if exists wiki_entries_public on public.wiki_entries;
revoke all on public.wiki_entries from anon;

-- Published entries for verified guides and administrators; drafts for their
-- writer while they are still a verified guide, and for administrators.
drop policy if exists wiki_entries_guides on public.wiki_entries;
create policy wiki_entries_guides on public.wiki_entries for select to authenticated using (
  public.wiki_role() is not null and (status = 'published' or author_id = auth.uid() or public.is_admin())
);

-- Keeps the writer and byline in place, and every entry for tour guides.
create or replace function public.guard_wiki_entry()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_admin boolean := public.is_admin();
begin
  new.audience := 'guides';
  if tg_op = 'INSERT' then
    if not v_admin then
      new.author_id := auth.uid();
      new.review_note := '';
    end if;
    new.byline := coalesce(nullif(trim(new.byline), ''), public.account_display_name(new.author_id), '');
  else
    new.author_id := old.author_id;
    new.created_at := old.created_at;
    if not v_admin then
      new.review_note := old.review_note;
      new.byline := old.byline;
    end if;
  end if;

  if new.status = 'published' then
    new.published_at := coalesce(case when tg_op = 'UPDATE' then old.published_at end, now());
  end if;
  return new;
end;
$$;

-- 2. Private photos --------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wiki-media', 'wiki-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- A photo can be seen by anyone who can read its entry.
create or replace function public.can_read_wiki_media(p_entry_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.wiki_role() is not null and exists (
    select 1 from public.wiki_entries
    where id::text = p_entry_id
      and (status = 'published' or author_id = auth.uid() or public.is_admin())
  );
$$;
revoke all on function public.can_read_wiki_media(text) from public, anon;
grant execute on function public.can_read_wiki_media(text) to authenticated;

-- The photo policies from 030 pointed at the public content-media bucket.
drop policy if exists wiki_media_read on storage.objects;
create policy wiki_media_read on storage.objects for select to authenticated using (
  bucket_id = 'wiki-media' and public.can_read_wiki_media((storage.foldername(name))[1])
);
drop policy if exists wiki_media_insert on storage.objects;
create policy wiki_media_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'wiki-media' and public.can_edit_wiki_media((storage.foldername(name))[1])
);
drop policy if exists wiki_media_delete on storage.objects;
create policy wiki_media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'wiki-media' and public.can_edit_wiki_media((storage.foldername(name))[1])
);
