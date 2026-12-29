-- 028: Photos for tour packages, and messages from the Contact page.

-- 1. Tour package photos ---------------------------------------------------------------
-- Paths in the tour-package-photos bucket, in display order. The first one is
-- also copied into cover_image_url, so every page that shows a cover keeps working.
alter table public.tour_packages
  add column if not exists photos text[] not null default '{}';

alter table public.tour_packages drop constraint if exists tour_packages_photos_limit;
alter table public.tour_packages add constraint tour_packages_photos_limit
  check (coalesce(array_length(photos, 1), 0) <= 10);

-- Each package keeps its photos in its own folder: <agency id>/<package id>/<file>.
-- Anyone can open them by their address; only the agency that owns the folder,
-- or an administrator, uploads or deletes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('tour-package-photos', 'tour-package-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists tour_package_photos_owner_read on storage.objects;
create policy tour_package_photos_owner_read on storage.objects for select to authenticated using (
  bucket_id = 'tour-package-photos'
  and ((storage.foldername(name))[1] = (auth.uid())::text or public.is_admin())
);
drop policy if exists tour_package_photos_owner_insert on storage.objects;
create policy tour_package_photos_owner_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'tour-package-photos'
  and (
    (
      (storage.foldername(name))[1] = (auth.uid())::text
      and array_length(storage.foldername(name), 1) = 2
      and public.current_user_role() = 'agency'::user_role
      and public.is_account_active()
    )
    or public.is_admin()
  )
);
drop policy if exists tour_package_photos_owner_delete on storage.objects;
create policy tour_package_photos_owner_delete on storage.objects for delete to authenticated using (
  bucket_id = 'tour-package-photos'
  and ((storage.foldername(name))[1] = (auth.uid())::text or public.is_admin())
);

-- 2. Contact messages ------------------------------------------------------------------
-- Anyone, signed in or not, can send a message. Only administrators read them.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  email text not null check (char_length(email) between 5 and 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  topic text not null default 'general' check (topic in ('general', 'booking', 'guide', 'agency', 'partnership', 'privacy', 'other')),
  message text not null check (char_length(btrim(message)) between 10 and 4000),
  user_id uuid default auth.uid() references public.profiles(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'handled')),
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_created_at_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant insert (name, email, topic, message) on public.contact_messages to anon, authenticated;
grant select, delete, update (status) on public.contact_messages to authenticated;

drop policy if exists contact_messages_send on public.contact_messages;
create policy contact_messages_send on public.contact_messages for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));
drop policy if exists contact_messages_admin on public.contact_messages;
create policy contact_messages_admin on public.contact_messages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
