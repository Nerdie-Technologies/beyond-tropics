-- Admin moderation, agency application decisions, and account suspension.

alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'banned')),
  add column if not exists status_reason text,
  add column if not exists status_updated_at timestamptz not null default now();

alter table public.agencies
  add column if not exists application_status text not null default 'pending'
    check (application_status in ('pending', 'approved', 'rejected'));

create or replace function public.is_account_active()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_status = 'active'
  );
$$;
revoke all on function public.is_account_active() from public;
grant execute on function public.is_account_active() to anon, authenticated;

-- Restrictive policies layer on top of each table's ownership policies.
drop policy if exists account_status_gate on public.profiles;
drop policy if exists account_status_read_gate on public.profiles;
drop policy if exists account_status_insert_gate on public.profiles;
drop policy if exists account_status_update_gate on public.profiles;
drop policy if exists account_status_delete_gate on public.profiles;
create policy account_status_read_gate on public.profiles as restrictive
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy account_status_insert_gate on public.profiles as restrictive
  for insert to authenticated with check (
    public.is_admin()
    or (id = auth.uid() and account_status = 'active')
  );
create policy account_status_update_gate on public.profiles as restrictive
  for update to authenticated
  using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
create policy account_status_delete_gate on public.profiles as restrictive
  for delete to authenticated using (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.tour_guides;
create policy account_status_gate on public.tour_guides as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.explorers;
create policy account_status_gate on public.explorers as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.tour_packages;
create policy account_status_gate on public.tour_packages as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.bookings;
create policy account_status_gate on public.bookings as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.reviews;
create policy account_status_gate on public.reviews as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.tour_guide_availability;
create policy account_status_gate on public.tour_guide_availability as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.agencies;
create policy account_status_gate on public.agencies as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.agency_recommendations;
create policy account_status_gate on public.agency_recommendations as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
drop policy if exists account_status_gate on public.agency_guide_requests;
create policy account_status_gate on public.agency_guide_requests as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());

create or replace view public.tour_guide_public_details as
select p.id, p.full_name, p.avatar_url, tg.average_rating, tg.total_reviews, tg.badge_languages
from public.profiles p
join public.tour_guides tg on tg.id = p.id
where tg.verification_status = 'verified'
  and p.account_status = 'active';

grant select on public.tour_guide_public_details to anon, authenticated;

create or replace view public.tour_agency_public_profiles as
select a.id, a.agency_name, a.company_bio, p.avatar_url,
       coalesce(r.recommendation_count, 0)::bigint as recommendation_count
from public.agencies a
join public.profiles p on p.id = a.id
left join (
  select agency_id, count(*) as recommendation_count
  from public.agency_recommendations
  group by agency_id
) r on r.agency_id = a.id
where a.application_status = 'approved'
  and p.account_status = 'active';

grant select on public.tour_agency_public_profiles to anon, authenticated;

create or replace view public.tour_guide_public_availability as
select a.tg_id as tour_guide_id, a.available_date
from public.tour_guide_availability a
join public.tour_guides g on g.id = a.tg_id
join public.profiles p on p.id = a.tg_id
where a.is_available
  and g.verification_status = 'verified'
  and p.account_status = 'active'
  and not exists (
    select 1 from public.bookings b
    where b.tg_id = a.tg_id
      and b.booking_date = a.available_date
      and b.status in ('pending', 'confirmed')
  )
  and not exists (
    select 1 from public.agency_guide_requests r
    where r.tour_guide_id = a.tg_id
      and r.status = 'accepted'
      and r.start_date <= a.available_date
      and r.end_date >= a.available_date
  );

grant select on public.tour_guide_public_availability to anon, authenticated;

create or replace function public.is_public_tour_package_owner(p_tg_id uuid, p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (p_tg_id is not null and exists (
      select 1 from public.tour_guides g
      join public.profiles p on p.id = g.id
      where g.id = p_tg_id and g.verification_status = 'verified' and p.account_status = 'active'
    ))
    or
    (p_agency_id is not null and exists (
      select 1 from public.agencies a
      join public.profiles p on p.id = a.id
      where a.id = p_agency_id and a.application_status = 'approved' and p.account_status = 'active'
    ));
$$;
revoke all on function public.is_public_tour_package_owner(uuid, uuid) from public;
grant execute on function public.is_public_tour_package_owner(uuid, uuid) to anon, authenticated;

drop policy if exists "tour_packages_select_active_or_owner_or_admin" on public.tour_packages;
drop policy if exists "tour_packages_select_active_verified_owner_or_admin" on public.tour_packages;
create policy "tour_packages_select_active_verified_owner_or_admin"
  on public.tour_packages for select
  using (
    (is_active and public.is_public_tour_package_owner(tg_id, agency_id))
    or tg_id = auth.uid()
    or agency_id = auth.uid()
    or public.is_admin()
  );

-- Only approved agencies can create guide requests. Existing ownership checks
-- still limit each request to its agency and addressed guide.
drop policy if exists "agency_guide_requests_insert_agency" on public.agency_guide_requests;
drop policy if exists "agency_guide_requests_insert_approved_agency" on public.agency_guide_requests;
create policy "agency_guide_requests_insert_approved_agency"
  on public.agency_guide_requests for insert
  with check (
    agency_id = auth.uid()
    and public.current_user_role() = 'agency'
    and exists (select 1 from public.agencies a where a.id = agency_id and a.application_status = 'approved')
    and exists (select 1 from public.tour_guide_public_details g where g.id = tour_guide_id)
    and (package_id is null or exists (
      select 1 from public.tour_packages p
      where p.id = package_id and p.tg_id = tour_guide_id and p.is_active
    ))
  );
