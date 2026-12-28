-- Agency/Explorer profile additions and agency-to-guide booking requests.

create table if not exists public.agencies (
  id uuid primary key references public.profiles(id) on delete cascade,
  agency_name text not null check (char_length(trim(agency_name)) between 2 and 120),
  registration_number text unique,
  company_bio text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_agencies_updated_at
  before update on public.agencies
  for each row execute function public.set_updated_at();

alter table public.agencies enable row level security;
create policy "agencies_select_own_or_admin"
  on public.agencies for select
  using (id = auth.uid() or public.is_admin());
create policy "agencies_insert_own"
  on public.agencies for insert
  with check (id = auth.uid() and public.current_user_role() = 'agency');
create policy "agencies_update_own_or_admin"
  on public.agencies for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
grant select, insert, update on public.agencies to authenticated;

alter table public.explorers
  add column if not exists search_destinations text[] not null default '{}',
  add column if not exists group_age_range text,
  add column if not exists group_type text not null default 'individual'
    check (group_type in ('individual', 'group')),
  add column if not exists dietary_requirements text,
  add column if not exists special_requirements text,
  add column if not exists budget_per_person_rmy numeric(10,2)
    check (budget_per_person_rmy is null or budget_per_person_rmy >= 0),
  add column if not exists num_pax smallint not null default 1
    check (num_pax between 1 and 100);

alter table public.tour_packages
  alter column tg_id drop not null,
  add column if not exists agency_id uuid references public.agencies(id) on delete cascade;

alter table public.tour_packages
  drop constraint if exists tour_packages_exactly_one_owner;
alter table public.tour_packages
  add constraint tour_packages_exactly_one_owner
  check ((tg_id is not null and agency_id is null) or (tg_id is null and agency_id is not null));

drop policy if exists "tour_packages_select_active_or_own_or_admin" on public.tour_packages;
drop policy if exists "tour_packages_insert_own_tg" on public.tour_packages;
drop policy if exists "tour_packages_update_own_or_admin" on public.tour_packages;
drop policy if exists "tour_packages_delete_own_or_admin" on public.tour_packages;
create policy "tour_packages_select_active_or_owner_or_admin"
  on public.tour_packages for select
  using (is_active or tg_id = auth.uid() or agency_id = auth.uid() or public.is_admin());
create policy "tour_packages_insert_own_guide_or_agency"
  on public.tour_packages for insert
  with check (
    (tg_id = auth.uid() and agency_id is null and public.current_user_role() = 'tour_guide')
    or (agency_id = auth.uid() and tg_id is null and public.current_user_role() = 'agency')
    or public.is_admin()
  );
create policy "tour_packages_update_owner_or_admin"
  on public.tour_packages for update
  using (tg_id = auth.uid() or agency_id = auth.uid() or public.is_admin())
  with check (tg_id = auth.uid() or agency_id = auth.uid() or public.is_admin());
create policy "tour_packages_delete_owner_or_admin"
  on public.tour_packages for delete
  using (tg_id = auth.uid() or agency_id = auth.uid() or public.is_admin());

grant select, insert, update, delete on public.tour_packages to authenticated;

create table if not exists public.agency_recommendations (
  id uuid primary key default uuid_generate_v4(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  recommender_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (agency_id, recommender_id),
  check (agency_id <> recommender_id)
);

create or replace view public.tour_agency_public_profiles as
select
  a.id,
  a.agency_name,
  a.company_bio,
  p.avatar_url,
  coalesce(r.recommendation_count, 0)::bigint as recommendation_count
from public.agencies a
join public.profiles p on p.id = a.id
left join (
  select agency_id, count(*) as recommendation_count
  from public.agency_recommendations
  group by agency_id
) r on r.agency_id = a.id;

grant select on public.tour_agency_public_profiles to anon, authenticated;

alter table public.agency_recommendations enable row level security;
create policy "agency_recommendations_read_own"
  on public.agency_recommendations for select
  using (recommender_id = auth.uid() or public.is_admin());
create policy "agency_recommendations_insert_explorer"
  on public.agency_recommendations for insert
  with check (
    recommender_id = auth.uid()
    and public.current_user_role() = 'explorer'
    and exists (select 1 from public.tour_agency_public_profiles a where a.id = agency_id)
  );
create policy "agency_recommendations_delete_own"
  on public.agency_recommendations for delete
  using (recommender_id = auth.uid() or public.is_admin());
grant select, insert, delete on public.agency_recommendations to authenticated;

create table if not exists public.agency_guide_requests (
  id uuid primary key default uuid_generate_v4(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  tour_guide_id uuid not null references public.tour_guides(id) on delete cascade,
  package_id uuid references public.tour_packages(id) on delete set null,
  start_date date not null,
  end_date date not null,
  guest_count smallint not null default 1 check (guest_count between 1 and 100),
  message text not null default '',
  offered_rate_rmy numeric(10,2) check (offered_rate_rmy is null or offered_rate_rmy >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists idx_agency_guide_requests_guide_status
  on public.agency_guide_requests (tour_guide_id, status, start_date);
create index if not exists idx_agency_guide_requests_agency_created
  on public.agency_guide_requests (agency_id, created_at desc);
create trigger trg_agency_guide_requests_updated_at
  before update on public.agency_guide_requests
  for each row execute function public.set_updated_at();

alter table public.agency_guide_requests enable row level security;
create policy "agency_guide_requests_read_parties"
  on public.agency_guide_requests for select
  using (agency_id = auth.uid() or tour_guide_id = auth.uid() or public.is_admin());
create policy "agency_guide_requests_insert_agency"
  on public.agency_guide_requests for insert
  with check (
    agency_id = auth.uid()
    and public.current_user_role() = 'agency'
    and exists (select 1 from public.tour_guide_public_details g where g.id = tour_guide_id)
    and (package_id is null or exists (
      select 1 from public.tour_packages p
      where p.id = package_id and p.tg_id = tour_guide_id and p.is_active
    ))
  );
create policy "agency_guide_requests_delete_pending_agency"
  on public.agency_guide_requests for delete
  using (agency_id = auth.uid() and status = 'pending');
grant select, insert, delete on public.agency_guide_requests to authenticated;

-- Agencies and guests can see only dates a verified guide opened, with dates
-- already taken by bookings or accepted agency requests removed.
create or replace view public.tour_guide_public_availability as
select a.tg_id as tour_guide_id, a.available_date
from public.tour_guide_availability a
join public.tour_guides g on g.id = a.tg_id
where a.is_available
  and g.verification_status = 'verified'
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

create or replace function public.respond_to_agency_guide_request(
  p_request_id uuid,
  p_response text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_response not in ('accepted', 'declined') then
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
    where incoming.id = p_request_id
      and incoming.tour_guide_id = auth.uid()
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
    where incoming.id = p_request_id
      and incoming.tour_guide_id = auth.uid()
  ) then
    raise exception 'This request overlaps an existing tour booking';
  end if;

  update public.agency_guide_requests
  set status = p_response,
      updated_at = now()
  where id = p_request_id
    and tour_guide_id = auth.uid()
    and status = 'pending';

  if not found then
    raise exception 'Request not found or no longer pending';
  end if;
end;
$$;
revoke all on function public.respond_to_agency_guide_request(uuid, text) from public;
grant execute on function public.respond_to_agency_guide_request(uuid, text) to authenticated;

-- Replace the earlier onboarding RPC to persist all guest trip preferences.
drop function if exists public.complete_explorer_onboarding(text, text, integer, text, public.travel_style, date);
create function public.complete_explorer_onboarding(
  p_full_name text,
  p_phone text,
  p_age integer,
  p_country text,
  p_travel_style public.travel_style,
  p_planned_visit_date date,
  p_search_destinations text[] default '{}',
  p_group_age_range text default null,
  p_group_type text default 'individual',
  p_dietary_requirements text default null,
  p_special_requirements text default null,
  p_budget_per_person_rmy numeric default null,
  p_num_pax smallint default 1
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_group_type not in ('individual', 'group') then raise exception 'Invalid group type'; end if;
  if p_num_pax < 1 or p_num_pax > 100 then raise exception 'Guest count must be between 1 and 100'; end if;

  update public.profiles
  set role = 'explorer', full_name = p_full_name, phone = p_phone, updated_at = now()
  where id = v_uid;

  insert into public.explorers (
    id, age, country, travel_style, planned_visit_date, search_destinations,
    group_age_range, group_type, dietary_requirements, special_requirements,
    budget_per_person_rmy, num_pax
  ) values (
    v_uid, p_age, p_country, p_travel_style, p_planned_visit_date,
    coalesce(p_search_destinations, '{}'), p_group_age_range, p_group_type,
    p_dietary_requirements, p_special_requirements, p_budget_per_person_rmy,
    p_num_pax
  )
  on conflict (id) do update set
    age = excluded.age,
    country = excluded.country,
    travel_style = excluded.travel_style,
    planned_visit_date = excluded.planned_visit_date,
    search_destinations = excluded.search_destinations,
    group_age_range = excluded.group_age_range,
    group_type = excluded.group_type,
    dietary_requirements = excluded.dietary_requirements,
    special_requirements = excluded.special_requirements,
    budget_per_person_rmy = excluded.budget_per_person_rmy,
    num_pax = excluded.num_pax,
    updated_at = now();
end;
$$;
grant execute on function public.complete_explorer_onboarding(
  text, text, integer, text, public.travel_style, date, text[], text, text, text, text, numeric, smallint
) to authenticated;
