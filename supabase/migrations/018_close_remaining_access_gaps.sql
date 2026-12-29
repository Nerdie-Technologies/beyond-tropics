-- Closes the write paths the app never uses but the API still allowed.
-- Run after 016 and 017. Safe to run more than once. Changes no stored data.

-- 1. Bookings: created only by create_guest_booking(), which sets the price
--    and checks the date. Afterwards only administrators can change them.
drop policy if exists bookings_insert_own_explorer on public.bookings;
drop policy if exists bookings_update_booking_parties_or_admin on public.bookings;
drop policy if exists bookings_update_admin on public.bookings;
create policy bookings_update_admin on public.bookings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 2. Reviews: only about the other side of your own booking. Who wrote a
--    review, and for which booking, is no longer readable through the API.
drop policy if exists reviews_only_the_other_party on public.reviews;
create policy reviews_only_the_other_party on public.reviews as restrictive
  for insert to authenticated with check (exists (
    select 1 from public.bookings b
    where b.id = reviews.booking_id
      and (
        (b.explorer_id = auth.uid() and reviews.reviewee_id = coalesce(b.tg_id, b.agency_id))
        or (b.tg_id = auth.uid() and reviews.reviewee_id = b.explorer_id)
      )
  ));
revoke select on public.reviews from anon, authenticated;
grant select (id, reviewee_id, rating, comment, created_at) on public.reviews to anon, authenticated;

-- 3. Agency requests always start as pending: an agency could otherwise
--    "accept" on the guide's behalf and block their calendar.
drop policy if exists agency_guide_requests_start_pending on public.agency_guide_requests;
create policy agency_guide_requests_start_pending on public.agency_guide_requests as restrictive
  for insert to authenticated with check (status = 'pending');

-- 4. Answering a request needs an active account, and accepting refuses dates
--    that clash (the check in 012 that the live function was missing).
create or replace function public.respond_to_agency_guide_request(p_request_id uuid, p_response text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Only active accounts can answer requests';
  end if;
  if p_response is null or p_response not in ('accepted', 'declined') then
    raise exception 'Response must be accepted or declined';
  end if;

  if p_response = 'accepted' and exists (
    select 1
    from public.agency_guide_requests incoming
    join public.agency_guide_requests accepted
      on accepted.tour_guide_id = incoming.tour_guide_id
     and accepted.id <> incoming.id
     and accepted.status = 'accepted'
     and accepted.start_date <= incoming.end_date
     and accepted.end_date >= incoming.start_date
    where incoming.id = p_request_id and incoming.tour_guide_id = auth.uid()
  ) then
    raise exception 'This request overlaps another accepted agency booking';
  end if;
  if p_response = 'accepted' and exists (
    select 1
    from public.agency_guide_requests incoming
    join public.bookings b
      on b.tg_id = incoming.tour_guide_id
     and b.booking_date between incoming.start_date and incoming.end_date
     and b.status in ('pending', 'confirmed')
    where incoming.id = p_request_id and incoming.tour_guide_id = auth.uid()
  ) then
    raise exception 'This request overlaps an existing tour booking';
  end if;

  update public.agency_guide_requests
  set status = p_response, updated_at = now()
  where id = p_request_id and tour_guide_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'Request not found or no longer pending';
  end if;
end;
$$;

-- 5. The onboarding functions could still switch someone's role after sign-up.
--    Same rules as 016, with the role rule now covering those functions too.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if tg_op = 'UPDATE' and auth.uid() = new.id and new.role is distinct from old.role then
    raise exception 'Account role cannot be changed after selection' using errcode = '42501';
  end if;
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role::text not in ('explorer', 'tour_guide', 'agency') then
      raise exception 'This role cannot be chosen' using errcode = '42501';
    end if;
    if new.account_status is distinct from 'active' then
      raise exception 'Only administrators can set account status' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Account role cannot be changed after selection' using errcode = '42501';
  end if;
  if new.account_status is distinct from old.account_status
    or new.status_reason is distinct from old.status_reason
    or new.status_updated_at is distinct from old.status_updated_at
  then
    raise exception 'Only administrators can change account status' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- 6. Profile photos still open by their address, but nobody can list everyone's
--    files (the folder names are account ids).
drop policy if exists profile_photos_public_read on storage.objects;
drop policy if exists profile_photos_owner_read on storage.objects;
create policy profile_photos_owner_read on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 7. Visitors who are not signed in can only read, and cannot call functions
--    that need an account. Row-level security already refused most of this.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke insert, delete on public.bookings from authenticated;

do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'add_booking_group_guest', 'complete_explorer_onboarding', 'complete_tour_guide_onboarding',
        'create_guest_booking', 'is_conversation_participant', 'respond_to_agency_guide_request',
        'set_tour_guide_verification_status'
      )
  loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;

  -- Used only inside the onboarding function, which runs as the owner.
  for fn in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in ('encrypt_ic_number', 'decrypt_ic_number')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
  end loop;
end;
$$;
