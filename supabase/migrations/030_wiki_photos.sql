-- Photos in travel wiki entries. Run after 029. Safe to run more than once.
--
-- Wiki photos live in the public content-media bucket beside article
-- pictures, in a folder named after the entry ("<entry id>/<file>.jpg"), so
-- the shared Markdown renderer shows them with ![caption](<entry id>/<file>.jpg).
-- Whoever may change an entry may add or remove its photos: administrators,
-- and the verified guide who wrote it. The bucket is public, so anyone with a
-- photo's address can open it, as with article pictures.

create or replace function public.can_edit_wiki_media(p_entry_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.wiki_role() is not null and exists (
    select 1 from public.wiki_entries
    where id::text = p_entry_id
      and (public.is_admin() or author_id = auth.uid())
  );
$$;

revoke all on function public.can_edit_wiki_media(text) from public;
grant execute on function public.can_edit_wiki_media(text) to authenticated;

drop policy if exists wiki_media_read on storage.objects;
create policy wiki_media_read on storage.objects for select to authenticated using (
  bucket_id = 'content-media' and public.can_edit_wiki_media((storage.foldername(name))[1])
);
drop policy if exists wiki_media_insert on storage.objects;
create policy wiki_media_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'content-media' and public.can_edit_wiki_media((storage.foldername(name))[1])
);
drop policy if exists wiki_media_delete on storage.objects;
create policy wiki_media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'content-media' and public.can_edit_wiki_media((storage.foldername(name))[1])
);
