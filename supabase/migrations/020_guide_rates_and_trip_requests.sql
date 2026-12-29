-- Guides offer services at their own rates; agencies list tour packages.
-- Guests post trip requests, and guides and agencies answer with offers.
-- Safe to run more than once. Existing packages and bookings are kept.

-- 1. Only agencies (and admins) add or change packages. Guides own none now.
drop policy if exists tour_packages_insert_own_guide_or_agency on public.tour_packages;
drop policy if exists tour_packages_insert_agency on public.tour_packages;
create policy tour_packages_insert_agency on public.tour_packages
  for insert to authenticated with check (
    (agency_id = auth.uid() and tg_id is null and public.current_user_role() = 'agency')
    or public.is_admin()
  );
drop policy if exists tour_packages_update_owner_or_admin on public.tour_packages;
drop policy if exists tour_packages_update_agency on public.tour_packages;
create policy tour_packages_update_agency on public.tour_packages
  for update to authenticated
  using (agency_id = auth.uid() or public.is_admin())
  with check ((agency_id = auth.uid() and tg_id is null) or public.is_admin());

-- 2. Service rates, shown on a verified guide's page.
create table if not exists public.guide_rates (
  id uuid primary key default gen_random_uuid(),
  tour_guide_id uuid not null default auth.uid() references public.tour_guides(id) on delete cascade,
  service text not null check (service in ('overland', 'mixed_overland', 'airport_transfer', 'hourly', 'custom')),
  label text not null default '' check (char_length(label) <= 80),
  price_rmy numeric(10,2) not null check (price_rmy > 0 and price_rmy <= 100000),
  unit text not null check (unit in ('hour', 'half_day', 'day', 'trip', 'person')),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (service <> 'custom' or char_length(trim(label)) >= 2)
);
create index if not exists idx_guide_rates_guide on public.guide_rates (tour_guide_id);
drop trigger if exists trg_guide_rates_updated_at on public.guide_rates;
create trigger trg_guide_rates_updated_at before update on public.guide_rates
  for each row execute function public.set_updated_at();
alter table public.guide_rates enable row level security;
revoke all on public.guide_rates from anon, authenticated;
grant select on public.guide_rates to anon;
grant select, insert, update, delete on public.guide_rates to authenticated;
drop policy if exists guide_rates_select on public.guide_rates;
create policy guide_rates_select on public.guide_rates for select using (
  tour_guide_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.tour_guide_public_details g where g.id = tour_guide_id)
);
drop policy if exists guide_rates_insert_own on public.guide_rates;
create policy guide_rates_insert_own on public.guide_rates
  for insert to authenticated with check (tour_guide_id = auth.uid());
drop policy if exists guide_rates_update_own on public.guide_rates;
create policy guide_rates_update_own on public.guide_rates
  for update to authenticated using (tour_guide_id = auth.uid()) with check (tour_guide_id = auth.uid());
drop policy if exists guide_rates_delete_own on public.guide_rates;
create policy guide_rates_delete_own on public.guide_rates
  for delete to authenticated using (tour_guide_id = auth.uid());
drop policy if exists account_status_gate on public.guide_rates;
create policy account_status_gate on public.guide_rates as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());

-- 3. A booking can come from an accepted offer instead of a package.
alter table public.bookings alter column package_id drop not null;
alter table public.bookings add column if not exists title text;
alter table public.bookings drop constraint if exists bookings_package_or_title;
alter table public.bookings add constraint bookings_package_or_title
  check (package_id is not null or char_length(trim(title)) >= 3);

-- 4. Trip requests from guests, and offers from guides and agencies.
create table if not exists public.trip_requests (
  id uuid primary key default gen_random_uuid(),
  explorer_id uuid not null default auth.uid() references public.explorers(id) on delete cascade,
  guide_id uuid references public.tour_guides(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  destination text not null check (char_length(trim(destination)) between 2 and 120),
  details text not null default '' check (char_length(details) <= 4000),
  start_date date not null,
  end_date date not null,
  num_pax smallint not null check (num_pax between 1 and 100),
  budget_rmy numeric(10,2) check (budget_rmy > 0 and budget_rmy <= 1000000),
  status text not null default 'open' check (status in ('open', 'booked', 'closed')),
  booking_id uuid references public.bookings(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 30)
);
create index if not exists idx_trip_requests_open on public.trip_requests (start_date) where status = 'open';
create index if not exists idx_trip_requests_explorer on public.trip_requests (explorer_id, created_at desc);
drop trigger if exists trg_trip_requests_updated_at on public.trip_requests;
create trigger trg_trip_requests_updated_at before update on public.trip_requests
  for each row execute function public.set_updated_at();

create table if not exists public.trip_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.trip_requests(id) on delete cascade,
  host_id uuid not null references public.profiles(id) on delete cascade,
  price_rmy numeric(10,2) not null check (price_rmy > 0 and price_rmy <= 1000000),
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, host_id)
);
create index if not exists idx_trip_offers_host on public.trip_offers (host_id, created_at desc);
drop trigger if exists trg_trip_offers_updated_at on public.trip_offers;
create trigger trg_trip_offers_updated_at before update on public.trip_offers
  for each row execute function public.set_updated_at();

-- A verified guide or approved agency with an active account.
create or replace function public.is_approved_host(p_user_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.is_public_tour_package_owner(p_user_id, null) or public.is_public_tour_package_owner(null, p_user_id);
$$;
-- These two avoid the tables' policies checking each other in a circle.
create or replace function public.owns_trip_request(p_request_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$ select exists (select 1 from public.trip_requests where id = p_request_id and explorer_id = auth.uid()); $$;
create or replace function public.has_offered_on(p_request_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$ select exists (select 1 from public.trip_offers where request_id = p_request_id and host_id = auth.uid()); $$;

alter table public.trip_requests enable row level security;
alter table public.trip_offers enable row level security;
revoke all on public.trip_requests, public.trip_offers from anon, authenticated;
-- Hosts see what a guest wants, not which account asked (no explorer_id).
grant select (id, guide_id, title, destination, details, start_date, end_date, num_pax, budget_rmy, status, booking_id, created_at, updated_at)
  on public.trip_requests to authenticated;
grant insert (guide_id, title, destination, details, start_date, end_date, num_pax, budget_rmy) on public.trip_requests to authenticated;
grant select on public.trip_offers to authenticated;

drop policy if exists trip_requests_select on public.trip_requests;
create policy trip_requests_select on public.trip_requests for select to authenticated using (
  explorer_id = auth.uid() or public.is_admin()
  or (status = 'open' and (guide_id is null or guide_id = auth.uid()) and public.is_approved_host(auth.uid()))
  or public.has_offered_on(id)
);
drop policy if exists trip_requests_insert_guest on public.trip_requests;
create policy trip_requests_insert_guest on public.trip_requests for insert to authenticated with check (
  explorer_id = auth.uid() and public.current_user_role() = 'explorer'
  and status = 'open' and booking_id is null
  and start_date >= (now() at time zone 'Asia/Kuala_Lumpur')::date
  and (guide_id is null or public.is_public_tour_package_owner(guide_id, null))
);
drop policy if exists account_status_gate on public.trip_requests;
create policy account_status_gate on public.trip_requests as restrictive for all to authenticated
  using (public.is_admin() or public.is_account_active()) with check (public.is_admin() or public.is_account_active());
drop policy if exists trip_offers_select on public.trip_offers;
create policy trip_offers_select on public.trip_offers for select to authenticated using (
  host_id = auth.uid() or public.owns_trip_request(request_id) or public.is_admin()
);
drop policy if exists account_status_gate on public.trip_offers;
create policy account_status_gate on public.trip_offers as restrictive for all to authenticated
  using (public.is_admin() or public.is_account_active()) with check (public.is_admin() or public.is_account_active());

create or replace function public.close_trip_request(p_request_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Only active accounts can do this'; end if;
  update public.trip_requests set status = 'closed'
  where id = p_request_id and explorer_id = auth.uid() and status = 'open';
  if not found then raise exception 'This request is no longer open'; end if;
  update public.trip_offers set status = 'declined' where request_id = p_request_id and status = 'pending';
end;
$$;

-- Sends an offer, or changes one that is still waiting for an answer.
create or replace function public.submit_trip_offer(p_request_id uuid, p_price numeric, p_message text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.trip_requests%rowtype;
begin
  if auth.uid() is null or not public.is_approved_host(auth.uid()) then
    raise exception 'Only verified guides and approved agencies can send offers';
  end if;
  select * into v_request from public.trip_requests where id = p_request_id for update;
  if not found or v_request.status <> 'open' or (v_request.guide_id is not null and v_request.guide_id <> auth.uid())
    or v_request.start_date < (now() at time zone 'Asia/Kuala_Lumpur')::date
  then
    raise exception 'This request is no longer open';
  end if;
  insert into public.trip_offers (request_id, host_id, price_rmy, message)
  values (p_request_id, auth.uid(), p_price, trim(coalesce(p_message, '')))
  on conflict (request_id, host_id) do update
    set price_rmy = excluded.price_rmy, message = excluded.message, status = 'pending'
    where trip_offers.status in ('pending', 'withdrawn');
end;
$$;

create or replace function public.withdraw_trip_offer(p_offer_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Only active accounts can do this'; end if;
  update public.trip_offers set status = 'withdrawn' where id = p_offer_id and host_id = auth.uid() and status = 'pending';
  if not found then raise exception 'This offer has already been answered'; end if;
end;
$$;

-- The guest accepts: both sides have agreed, so the booking is confirmed and
-- the group chat opens. Returns the chat's id.
create or replace function public.accept_trip_offer(p_offer_id uuid)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_offer public.trip_offers%rowtype;
  v_request public.trip_requests%rowtype;
  v_is_guide boolean;
  v_booking_id uuid;
  v_conversation_id uuid;
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Only active accounts can accept offers'; end if;
  select r.* into v_request from public.trip_requests r
  join public.trip_offers o on o.request_id = r.id
  where o.id = p_offer_id and r.explorer_id = auth.uid()
  for update of r;
  if not found then raise exception 'Offer not found'; end if;
  if v_request.status <> 'open' then raise exception 'This request is no longer open'; end if;
  if v_request.start_date < (now() at time zone 'Asia/Kuala_Lumpur')::date then raise exception 'This trip date has already passed'; end if;
  select * into v_offer from public.trip_offers where id = p_offer_id for update;
  if v_offer.status <> 'pending' then raise exception 'This offer is no longer available'; end if;
  if not public.is_approved_host(v_offer.host_id) then raise exception 'This host is not currently taking bookings'; end if;

  v_is_guide := exists (select 1 from public.tour_guides where id = v_offer.host_id);
  if v_is_guide then
    for i in 0 .. (v_request.end_date - v_request.start_date) loop
      perform pg_advisory_xact_lock(hashtext(v_offer.host_id::text), hashtext((v_request.start_date + i)::text));
    end loop;
    if exists (
      select 1 from public.bookings b where b.tg_id = v_offer.host_id
        and b.booking_date between v_request.start_date and v_request.end_date and b.status in ('pending', 'confirmed')
    ) or exists (
      select 1 from public.agency_guide_requests a where a.tour_guide_id = v_offer.host_id and a.status = 'accepted'
        and a.start_date <= v_request.end_date and a.end_date >= v_request.start_date
    ) then
      raise exception 'This guide has since been booked on those dates';
    end if;
    -- Close every day of the trip on the guide's calendar.
    insert into public.tour_guide_availability (tg_id, available_date, is_available)
    select v_offer.host_id, day::date, false from generate_series(v_request.start_date, v_request.end_date, interval '1 day') day
    on conflict (tg_id, available_date) do update set is_available = false;
  end if;

  insert into public.bookings (
    package_id, title, explorer_id, tg_id, agency_id, booking_date, num_pax,
    total_price_rmy, platform_commission_rmy, tg_payout_rmy, status, payment_status
  ) values (
    null, v_request.title, auth.uid(),
    case when v_is_guide then v_offer.host_id end, case when not v_is_guide then v_offer.host_id end,
    v_request.start_date, v_request.num_pax, v_offer.price_rmy, 0, v_offer.price_rmy, 'confirmed', 'unpaid'
  ) returning id into v_booking_id;
  insert into public.conversations (booking_id, title, created_by)
  values (v_booking_id, v_request.title || ' group chat', auth.uid()) returning id into v_conversation_id;
  insert into public.conversation_participants (conversation_id, user_id, participant_role) values
    (v_conversation_id, auth.uid(), 'explorer'),
    (v_conversation_id, v_offer.host_id, case when v_is_guide then 'tour_guide' else 'agency' end);
  if v_offer.message <> '' then
    insert into public.messages (conversation_id, sender_id, body) values (v_conversation_id, v_offer.host_id, v_offer.message);
  end if;

  update public.trip_offers set status = case when id = p_offer_id then 'accepted' else 'declined' end
  where request_id = v_request.id and status = 'pending';
  update public.trip_requests set status = 'booked', booking_id = v_booking_id where id = v_request.id;
  return v_conversation_id;
end;
$$;

-- 5. The AI planner costs money per use, so each guest gets a few a day.
create table if not exists public.trip_plan_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  used_on date not null,
  uses smallint not null default 1,
  primary key (user_id, used_on)
);
alter table public.trip_plan_usage enable row level security;
revoke all on public.trip_plan_usage from anon, authenticated;

create or replace function public.claim_trip_plan()
returns boolean
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  c_daily_limit constant int := 5;
begin
  if auth.uid() is null or not public.is_account_active() or public.current_user_role() <> 'explorer' then return false; end if;
  insert into public.trip_plan_usage (user_id, used_on) values (auth.uid(), (now() at time zone 'Asia/Kuala_Lumpur')::date)
  on conflict (user_id, used_on) do update set uses = trip_plan_usage.uses + 1 where trip_plan_usage.uses < c_daily_limit;
  return found;
end;
$$;

do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in (
      'is_approved_host', 'owns_trip_request', 'has_offered_on', 'close_trip_request', 'submit_trip_offer',
      'withdraw_trip_offer', 'accept_trip_offer', 'claim_trip_plan'
    )
  loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end;
$$;
