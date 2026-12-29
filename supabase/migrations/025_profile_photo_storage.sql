-- Profile photos: the column, bucket and file rules the photo upload relies on.
-- These were first set up by hand in the live project, so this file only records
-- them. Run there, it changes nothing: each policy is put back exactly as it is.

-- 1. Where each profile's photo file sits in the bucket ("<account id>/<file>").
alter table public.profiles add column if not exists avatar_path text;

-- 2. Photos open by their address; JPG, PNG or WebP up to 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('profile-photos', 'profile-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 3. Each account manages only its own folder. Nobody can list everyone's files.
drop policy if exists profile_photos_owner_read on storage.objects;
create policy profile_photos_owner_read on storage.objects for select to authenticated using (
  bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists profile_photos_owner_insert on storage.objects;
create policy profile_photos_owner_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists profile_photos_owner_update on storage.objects;
create policy profile_photos_owner_update on storage.objects for update to authenticated using (
  bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text
) with check (
  bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists profile_photos_owner_delete on storage.objects;
create policy profile_photos_owner_delete on storage.objects for delete to authenticated using (
  bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
