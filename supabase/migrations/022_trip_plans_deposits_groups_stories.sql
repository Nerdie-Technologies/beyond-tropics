-- Trip plans (stops), DuitNow deposits, small groups, guide badges, kampung
-- trails and trip stories. Run after 021. Safe to run more than once.
-- Adds columns, tables, functions and two storage buckets; changes no stored data.

-- 1. Preferences and trails -------------------------------------------------
-- Private to the guest; hosts only see it for trips the guest is part of.
alter table public.explorers add column if not exists muslim_friendly boolean not null default false;

-- A trail is a package that runs over several days, one entry per day:
-- [{ title, village, homestay, guideId, activities }].
alter table public.tour_packages add column if not exists kind text not null default 'tour';
alter table public.tour_packages add column if not exists trail_days jsonb not null default '[]';
alter table public.tour_packages add column if not exists muslim_friendly boolean not null default false;
alter table public.tour_packages drop constraint if exists tour_packages_trail_days_check;
alter table public.tour_packages add constraint tour_packages_trail_days_check check (
  case
    when jsonb_typeof(trail_days) <> 'array' or octet_length(trail_days::text) > 30000 then false
    when kind = 'tour' then jsonb_array_length(trail_days) = 0
    when kind = 'trail' then jsonb_array_length(trail_days) between 2 and 14
    else false
  end
);

-- 2. Who someone is on a booking ---------------------------------------------
-- 'guest' booked it, 'host' runs it, 'guide' was assigned by the agency,
-- 'member' joined the group. Null means the booking is none of their business.
create or replace function public.booking_role(p_booking_id uuid)
returns text
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case
    when auth.uid() is null or not public.is_account_active() then null
    when b.explorer_id = auth.uid() then 'guest'
    when auth.uid() in (b.tg_id, b.agency_id) then 'host'
    when exists (
      select 1 from public.agency_guide_requests r
      where r.booking_id = b.id and r.tour_guide_id = auth.uid() and r.status = 'accepted' and r.agency_id = b.agency_id
    ) then 'guide'
    when exists (
      select 1 from public.conversations c join public.conversation_participants p on p.conversation_id = c.id
      where c.booking_id = b.id and p.user_id = auth.uid()
    ) then 'member'
  end
  from public.bookings b where b.id = p_booking_id;
$$;

-- 3. Stops on a booking --------------------------------------------------------
create table if not exists public.booking_stops (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  day smallint not null default 1 check (day between 1 and 31),
  start_time time,
  name text not null check (char_length(trim(name)) between 2 and 120),
  note text not null default '' check (char_length(note) <= 500),
  kind text not null default 'place' check (kind in ('place', 'food', 'prayer', 'stay', 'transport')),
  halal boolean not null default false,
  status text not null default 'planned' check (status in ('planned', 'suggested', 'declined')),
  position smallint not null default 1000,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_booking_stops_booking on public.booking_stops (booking_id, day, start_time, position);
drop trigger if exists trg_booking_stops_updated_at on public.booking_stops;
create trigger trg_booking_stops_updated_at before update on public.booking_stops
  for each row execute function public.set_updated_at();
alter table public.booking_stops enable row level security;
revoke all on public.booking_stops from anon, authenticated;
grant select, delete on public.booking_stops to authenticated;
grant insert (booking_id, day, start_time, name, note, kind, halal, status) on public.booking_stops to authenticated;
grant update (day, start_time, name, note, kind, halal, status) on public.booking_stops to authenticated;

drop policy if exists booking_stops_select on public.booking_stops;
create policy booking_stops_select on public.booking_stops for select to authenticated
  using (public.booking_role(booking_id) is not null);
-- Hosts plan; guests suggest.
drop policy if exists booking_stops_insert on public.booking_stops;
create policy booking_stops_insert on public.booking_stops for insert to authenticated with check (
  created_by = auth.uid()
  and (
    (status = 'planned' and public.booking_role(booking_id) in ('host', 'guide'))
    or (status = 'suggested' and public.booking_role(booking_id) in ('guest', 'member'))
  )
);
drop policy if exists booking_stops_update on public.booking_stops;
create policy booking_stops_update on public.booking_stops for update to authenticated
  using (public.booking_role(booking_id) in ('host', 'guide'))
  with check (public.booking_role(booking_id) in ('host', 'guide'));
drop policy if exists booking_stops_delete on public.booking_stops;
create policy booking_stops_delete on public.booking_stops for delete to authenticated using (
  public.booking_role(booking_id) in ('host', 'guide')
  or (created_by = auth.uid() and status <> 'planned' and public.booking_role(booking_id) in ('guest', 'member'))
);

-- A new booking starts with the stops listed on its package.
create or replace function public.copy_package_stops()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_package public.tour_packages%rowtype;
begin
  if new.package_id is null then return new; end if;
  select * into v_package from public.tour_packages where id = new.package_id;
  if v_package.kind = 'trail' then
    insert into public.booking_stops (booking_id, day, name, note, kind, position, created_by)
    select new.id, d.ordinality, left(trim(d.value->>'title'), 120), left(trim(coalesce(d.value->>'activities', '')), 500), 'place', 1, null
    from jsonb_array_elements(v_package.trail_days) with ordinality d
    where char_length(trim(coalesce(d.value->>'title', ''))) >= 2;
    insert into public.booking_stops (booking_id, day, name, note, kind, position, created_by)
    select new.id, d.ordinality, left(trim(d.value->>'homestay'), 120), left(trim(coalesce(d.value->>'village', '')), 500), 'stay', 2, null
    from jsonb_array_elements(v_package.trail_days) with ordinality d
    where char_length(trim(coalesce(d.value->>'homestay', ''))) >= 2;
  elsif jsonb_typeof(v_package.itinerary_summary) = 'array' then
    insert into public.booking_stops (booking_id, name, position, created_by)
    select new.id, left(trim(s.name), 120), s.ordinality, null
    from (
      select ordinality, case when jsonb_typeof(value) = 'string' then value #>> '{}' else coalesce(value->>'name', value->>'label') end as name
      from jsonb_array_elements(v_package.itinerary_summary) with ordinality
    ) s
    where char_length(trim(coalesce(s.name, ''))) >= 2 and s.ordinality <= 100;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_bookings_copy_stops on public.bookings;
create trigger trg_bookings_copy_stops after insert on public.bookings
  for each row execute function public.copy_package_stops();

-- 4. Deposits, paid straight to the host ---------------------------------------
create table if not exists public.host_payout_details (
  host_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  account_name text not null check (char_length(trim(account_name)) between 2 and 120),
  duitnow_id text not null default '' check (char_length(duitnow_id) <= 40),
  qr_path text check (qr_path is null or qr_path like host_id::text || '/%'),
  updated_at timestamptz not null default now(),
  check (duitnow_id <> '' or qr_path is not null)
);
drop trigger if exists trg_host_payout_details_updated_at on public.host_payout_details;
create trigger trg_host_payout_details_updated_at before update on public.host_payout_details
  for each row execute function public.set_updated_at();

create table if not exists public.booking_deposits (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  amount_rmy numeric(10,2) not null check (amount_rmy > 0),
  due_date date,
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'requested' check (status in ('requested', 'submitted', 'paid', 'cancelled')),
  -- How the money moves. A payment gateway adds its own name here, keeps its
  -- payment id in provider_reference, and marks the deposit paid itself.
  provider text not null default 'duitnow_manual' check (provider ~ '^[a-z][a-z0-9_]{1,39}$'),
  provider_reference text,
  -- What the guest typed after paying.
  payer_reference text check (char_length(payer_reference) <= 60),
  host_note text not null default '' check (char_length(host_note) <= 300),
  submitted_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_booking_deposits_one_open on public.booking_deposits (booking_id) where status in ('requested', 'submitted');
create index if not exists idx_booking_deposits_booking on public.booking_deposits (booking_id, created_at desc);
create unique index if not exists idx_booking_deposits_provider on public.booking_deposits (provider, provider_reference) where provider_reference is not null;
drop trigger if exists trg_booking_deposits_updated_at on public.booking_deposits;
create trigger trg_booking_deposits_updated_at before update on public.booking_deposits
  for each row execute function public.set_updated_at();

-- True while the caller owes this host a deposit. Takes text so it can check
-- a storage folder name.
create or replace function public.can_pay_host(p_host_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.is_account_active() and exists (
    select 1 from public.bookings b join public.booking_deposits d on d.booking_id = b.id
    where b.explorer_id = auth.uid() and coalesce(b.tg_id, b.agency_id)::text = p_host_id and d.status in ('requested', 'submitted')
  );
$$;

alter table public.host_payout_details enable row level security;
alter table public.booking_deposits enable row level security;
revoke all on public.host_payout_details, public.booking_deposits from anon, authenticated;
grant select, delete on public.host_payout_details to authenticated;
grant insert (account_name, duitnow_id, qr_path), update (account_name, duitnow_id, qr_path) on public.host_payout_details to authenticated;
grant select on public.booking_deposits to authenticated;
drop policy if exists host_payout_details_own on public.host_payout_details;
create policy host_payout_details_own on public.host_payout_details for all to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid() and public.is_approved_host(auth.uid()));
drop policy if exists host_payout_details_payer on public.host_payout_details;
create policy host_payout_details_payer on public.host_payout_details for select to authenticated
  using (public.can_pay_host(host_id::text));
drop policy if exists booking_deposits_select on public.booking_deposits;
create policy booking_deposits_select on public.booking_deposits for select to authenticated
  using (public.is_admin() or public.booking_role(booking_id) in ('guest', 'host'));

-- Keeps bookings.payment_status in step with the deposits recorded here.
create or replace function public.refresh_payment_status(p_booking_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_paid numeric := (select coalesce(sum(amount_rmy), 0) from public.booking_deposits where booking_id = p_booking_id and status = 'paid');
begin
  if v_paid = 0 then return; end if;
  update public.bookings
  set payment_status = (case when v_paid >= total_price_rmy then 'paid' else 'unpaid' end)::public.payment_status
  where id = p_booking_id and payment_status in ('paid', 'unpaid');
end;
$$;

create or replace function public.request_deposit(p_booking_id uuid, p_amount numeric, p_due_date date, p_note text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
  v_paid numeric;
begin
  if public.booking_role(p_booking_id) is distinct from 'host' then raise exception 'Booking not found'; end if;
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.status not in ('pending', 'confirmed') then raise exception 'This booking is closed'; end if;
  if not exists (select 1 from public.host_payout_details where host_id = auth.uid()) then
    raise exception 'Add your DuitNow details to your profile first';
  end if;
  if exists (select 1 from public.booking_deposits where booking_id = p_booking_id and status in ('requested', 'submitted')) then
    raise exception 'A payment is already waiting on this booking';
  end if;
  select coalesce(sum(amount_rmy), 0) into v_paid from public.booking_deposits where booking_id = p_booking_id and status = 'paid';
  if p_amount is null or p_amount <= 0 or p_amount > v_booking.total_price_rmy - v_paid then
    raise exception 'The amount must be between RM 0.01 and what is left to pay';
  end if;
  if p_due_date < (now() at time zone 'Asia/Kuala_Lumpur')::date then raise exception 'Choose a due date from today onwards'; end if;
  insert into public.booking_deposits (booking_id, amount_rmy, due_date, note)
  values (p_booking_id, p_amount, p_due_date, trim(coalesce(p_note, '')));
end;
$$;

-- The guest says they paid. Can be corrected until the host answers.
create or replace function public.submit_deposit(p_deposit_id uuid, p_reference text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if char_length(trim(coalesce(p_reference, ''))) < 3 then raise exception 'Enter the reference from your bank'; end if;
  update public.booking_deposits d
  set status = 'submitted', payer_reference = trim(p_reference), submitted_at = now(), host_note = ''
  where d.id = p_deposit_id and d.status in ('requested', 'submitted') and d.provider = 'duitnow_manual'
    and public.booking_role(d.booking_id) = 'guest';
  if not found then raise exception 'This payment is no longer open'; end if;
end;
$$;

-- The host answers: 'paid' (it arrived), 'requested' (it did not), or
-- 'cancelled' (they no longer need it).
create or replace function public.answer_deposit(p_deposit_id uuid, p_status text, p_note text default '')
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_deposit public.booking_deposits%rowtype;
begin
  select * into v_deposit from public.booking_deposits where id = p_deposit_id for update;
  if not found or public.booking_role(v_deposit.booking_id) is distinct from 'host' then raise exception 'Payment not found'; end if;
  if not coalesce(
    (p_status = 'paid' and v_deposit.status in ('requested', 'submitted'))
    or (p_status = 'requested' and v_deposit.status = 'submitted')
    or (p_status = 'cancelled' and v_deposit.status = 'requested'), false)
  then
    raise exception 'This payment can no longer be changed that way';
  end if;
  update public.booking_deposits
  set status = p_status, host_note = trim(coalesce(p_note, '')), paid_at = case when p_status = 'paid' then now() end
  where id = p_deposit_id;
  perform public.refresh_payment_status(v_deposit.booking_id);
end;
$$;

-- 5. Small groups ----------------------------------------------------------------
-- Closed until the guest opens it. Others only ever see it through the
-- functions below, never the account behind it.
create table if not exists public.group_profiles (
  user_id uuid primary key default auth.uid() references public.explorers(id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  is_open boolean not null default false,
  show_photo boolean not null default false,
  display_name text not null check (char_length(trim(display_name)) between 2 and 40),
  intro text not null default '' check (char_length(intro) <= 300),
  destinations text not null default '' check (char_length(destinations) <= 120),
  date_from date,
  date_to date,
  updated_at timestamptz not null default now(),
  check (date_to is null or date_from is null or date_to >= date_from)
);
drop trigger if exists trg_group_profiles_updated_at on public.group_profiles;
create trigger trg_group_profiles_updated_at before update on public.group_profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_adult_guest()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$ select public.is_account_active() and exists (select 1 from public.explorers where id = auth.uid() and age >= 18); $$;

alter table public.group_profiles enable row level security;
revoke all on public.group_profiles from anon, authenticated;
grant select on public.group_profiles to authenticated;
grant insert (is_open, show_photo, display_name, intro, destinations, date_from, date_to),
  update (is_open, show_photo, display_name, intro, destinations, date_from, date_to) on public.group_profiles to authenticated;
drop policy if exists group_profiles_own on public.group_profiles;
create policy group_profiles_own on public.group_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and (not is_open or public.is_adult_guest()));

-- A booking its guest has opened to others, once the host agrees.
create table if not exists public.group_trips (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  spots smallint not null check (spots between 0 and 20),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'waiting' check (status in ('waiting', 'open', 'declined', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_group_trips_updated_at on public.group_trips;
create trigger trg_group_trips_updated_at before update on public.group_trips
  for each row execute function public.set_updated_at();

create table if not exists public.group_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  -- The person who would join.
  guest_id uuid not null references public.explorers(id) on delete cascade,
  kind text not null check (kind in ('join', 'invite')),
  pax smallint not null default 1 check (pax between 1 and 10),
  message text not null default '' check (char_length(message) <= 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'left')),
  -- What the booking's price went up by when they joined.
  price_added_rmy numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_id, guest_id)
);
create index if not exists idx_group_requests_guest on public.group_requests (guest_id, updated_at desc);
drop trigger if exists trg_group_requests_updated_at on public.group_requests;
create trigger trg_group_requests_updated_at before update on public.group_requests
  for each row execute function public.set_updated_at();
alter table public.group_trips enable row level security;
alter table public.group_requests enable row level security;
revoke all on public.group_trips, public.group_requests from anon, authenticated;
grant select on public.group_trips to authenticated;
drop policy if exists group_trips_select on public.group_trips;
create policy group_trips_select on public.group_trips for select to authenticated
  using (public.booking_role(booking_id) is not null);

create or replace function public.booking_title(p_booking public.bookings)
returns text
language sql stable security definer
set search_path = public, pg_temp
as $$ select coalesce(p_booking.title, (select title from public.tour_packages where id = p_booking.package_id), 'Tour'); $$;

-- How many more people fit: the open spots, within the package's limit.
create or replace function public.group_spots_left(p_booking_id uuid)
returns integer
language sql stable security definer
set search_path = public, pg_temp
as $$
  select greatest(0, least(t.spots, coalesce(p.max_group_size, 100) - b.num_pax))::int
  from public.group_trips t join public.bookings b on b.id = t.booking_id
  left join public.tour_packages p on p.id = b.package_id
  where t.booking_id = p_booking_id and t.status = 'open' and b.status in ('pending', 'confirmed')
    and b.booking_date >= (now() at time zone 'Asia/Kuala_Lumpur')::date;
$$;

-- The guest opens or closes their trip. Opening asks the host.
create or replace function public.set_group_trip(p_booking_id uuid, p_open boolean, p_spots integer, p_note text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
  v_limit integer;
begin
  if public.booking_role(p_booking_id) is distinct from 'guest' then raise exception 'Booking not found'; end if;
  if not coalesce(p_open, false) then
    update public.group_trips set status = 'closed' where booking_id = p_booking_id;
    update public.group_requests set status = 'declined' where booking_id = p_booking_id and status = 'pending';
    return;
  end if;
  if not public.is_adult_guest() then raise exception 'You must be 18 or older to travel with people you have not met'; end if;
  if not exists (select 1 from public.group_profiles where user_id = auth.uid() and is_open) then
    raise exception 'Open your group profile first';
  end if;
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if v_booking.status not in ('pending', 'confirmed') or v_booking.booking_date < (now() at time zone 'Asia/Kuala_Lumpur')::date then
    raise exception 'This booking is closed';
  end if;
  select max_group_size into v_limit from public.tour_packages where id = v_booking.package_id;
  if p_spots is null or p_spots < 1 or p_spots > least(20, coalesce(v_limit, 100) - v_booking.num_pax) then
    raise exception 'That is more people than this tour can take';
  end if;
  insert into public.group_trips (booking_id, spots, note) values (p_booking_id, p_spots, trim(coalesce(p_note, '')))
  on conflict (booking_id) do update set spots = excluded.spots, note = excluded.note, status = 'waiting';
end;
$$;

create or replace function public.answer_group_trip(p_booking_id uuid, p_agree boolean)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if public.booking_role(p_booking_id) is distinct from 'host' then raise exception 'Booking not found'; end if;
  update public.group_trips set status = case when p_agree then 'open' else 'declined' end
  where booking_id = p_booking_id and status = 'waiting';
  if not found then raise exception 'This has already been answered'; end if;
end;
$$;

-- What other guests see: trips with room, and people open to an invitation.
create or replace function public.list_group_trips()
returns table (booking_id uuid, title text, location text, trip_date date, guests integer, spots integer, price_each numeric, price_is_shared boolean,
  note text, host_name text, display_name text, intro text, avatar_url text, muslim_friendly boolean, request_status text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select b.id, public.booking_title(b), coalesce(k.location, r.destination, ''), b.booking_date, b.num_pax::int, public.group_spots_left(b.id),
    round(b.total_price_rmy / b.num_pax, 2), b.package_id is null, t.note,
    coalesce((select g.full_name from public.tour_guide_public_details g where g.id = b.tg_id), (select a.agency_name from public.tour_agency_public_profiles a where a.id = b.agency_id)),
    p.display_name, p.intro, case when p.show_photo then u.avatar_url end, coalesce(k.muslim_friendly, false),
    (select q.status from public.group_requests q where q.booking_id = b.id and q.guest_id = auth.uid())
  from public.group_trips t
  join public.bookings b on b.id = t.booking_id
  join public.group_profiles p on p.user_id = b.explorer_id and p.is_open
  join public.profiles u on u.id = b.explorer_id and u.account_status = 'active'
  left join public.tour_packages k on k.id = b.package_id
  left join public.trip_requests r on r.booking_id = b.id
  where public.is_adult_guest() and b.explorer_id <> auth.uid() and public.group_spots_left(b.id) > 0
    and public.booking_role(b.id) is null
  order by b.booking_date limit 60;
$$;

create or replace function public.list_group_travellers()
returns table (id uuid, display_name text, intro text, destinations text, date_from date, date_to date, country text, avatar_url text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.id, p.display_name, p.intro, p.destinations, p.date_from, p.date_to, e.country, case when p.show_photo then u.avatar_url end
  from public.group_profiles p
  join public.explorers e on e.id = p.user_id and e.age >= 18
  join public.profiles u on u.id = p.user_id and u.account_status = 'active'
  where public.is_adult_guest() and p.is_open and p.user_id <> auth.uid()
    and (p.date_to is null or p.date_to >= (now() at time zone 'Asia/Kuala_Lumpur')::date)
  order by p.updated_at desc limit 60;
$$;

create or replace function public.request_to_join(p_booking_id uuid, p_pax integer, p_message text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_adult_guest() then raise exception 'Only guests aged 18 or older can join a group'; end if;
  if not exists (select 1 from public.group_profiles where user_id = auth.uid()) then raise exception 'Fill in your group profile first'; end if;
  if public.booking_role(p_booking_id) is not null then raise exception 'You are already on this trip'; end if;
  if not exists (
    select 1 from public.bookings b join public.group_profiles p on p.user_id = b.explorer_id and p.is_open
    where b.id = p_booking_id
  ) or coalesce(public.group_spots_left(p_booking_id), 0) < p_pax then
    raise exception 'This trip no longer has room for you';
  end if;
  insert into public.group_requests (booking_id, guest_id, kind, pax, message)
  values (p_booking_id, auth.uid(), 'join', p_pax, trim(coalesce(p_message, '')))
  on conflict (booking_id, guest_id) do update set kind = 'join', pax = excluded.pax, message = excluded.message, status = 'pending', price_added_rmy = 0
    where group_requests.status in ('withdrawn', 'left');
  if not found then raise exception 'You have already asked about this trip'; end if;
end;
$$;

create or replace function public.invite_to_group(p_profile_id uuid, p_booking_id uuid, p_message text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_guest_id uuid;
begin
  if public.booking_role(p_booking_id) is distinct from 'guest' then raise exception 'Booking not found'; end if;
  if not public.is_adult_guest() then raise exception 'Only guests aged 18 or older can invite others'; end if;
  if coalesce(public.group_spots_left(p_booking_id), 0) < 1 then raise exception 'This trip is not open or has no room left'; end if;
  select p.user_id into v_guest_id from public.group_profiles p
  join public.profiles u on u.id = p.user_id and u.account_status = 'active'
  join public.explorers e on e.id = p.user_id and e.age >= 18
  where p.id = p_profile_id and p.is_open;
  if v_guest_id is null then raise exception 'This traveller is not taking invitations'; end if;
  if exists (
    select 1 from public.conversations c join public.conversation_participants m on m.conversation_id = c.id
    where c.booking_id = p_booking_id and m.user_id = v_guest_id
  ) then raise exception 'They are already on this trip'; end if;
  insert into public.group_requests (booking_id, guest_id, kind, message)
  values (p_booking_id, v_guest_id, 'invite', trim(coalesce(p_message, '')))
  -- Someone who left can be asked again; someone who said no cannot.
  on conflict (booking_id, guest_id) do update set kind = 'invite', pax = 1, message = excluded.message, status = 'pending', price_added_rmy = 0
    where group_requests.status in ('withdrawn', 'left');
  if not found then raise exception 'There is already a request between you for this trip'; end if;
end;
$$;

-- Answered by the trip's guest for 'join', and by the invited person for 'invite'.
-- Accepting adds them to the group chat and to the booking's guest count.
create or replace function public.answer_group_request(p_request_id uuid, p_accept boolean)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.group_requests%rowtype;
  v_booking public.bookings%rowtype;
  v_conversation_id uuid;
  v_added numeric := 0;
begin
  if not public.is_adult_guest() then raise exception 'Request not found'; end if;
  select b.* into v_booking from public.bookings b join public.group_requests r on r.booking_id = b.id where r.id = p_request_id for update of b;
  select * into v_request from public.group_requests where id = p_request_id for update;
  if not found or auth.uid() <> (case v_request.kind when 'join' then v_booking.explorer_id else v_request.guest_id end) then
    raise exception 'Request not found';
  end if;
  if v_request.status <> 'pending' then raise exception 'This request has already been answered'; end if;
  if not coalesce(p_accept, false) then
    update public.group_requests set status = 'declined' where id = p_request_id;
    return null;
  end if;
  if coalesce(public.group_spots_left(v_booking.id), 0) < v_request.pax then raise exception 'This trip no longer has enough room'; end if;
  if not exists (select 1 from public.profiles where id = v_request.guest_id and account_status = 'active') then
    raise exception 'This account is no longer active';
  end if;
  -- A package is priced per guest. A custom offer keeps its price, shared by more people.
  if v_booking.package_id is not null then
    v_added := round(v_booking.total_price_rmy / v_booking.num_pax * v_request.pax, 2);
  end if;
  update public.bookings
  set num_pax = num_pax + v_request.pax, total_price_rmy = total_price_rmy + v_added, tg_payout_rmy = tg_payout_rmy + v_added
  where id = v_booking.id;
  update public.group_trips set spots = spots - v_request.pax where booking_id = v_booking.id;
  update public.group_requests set status = 'accepted', price_added_rmy = v_added where id = p_request_id;
  select id into v_conversation_id from public.conversations where booking_id = v_booking.id;
  insert into public.conversation_participants (conversation_id, user_id, participant_role)
  values (v_conversation_id, v_request.guest_id, 'explorer') on conflict do nothing;
  perform public.refresh_payment_status(v_booking.id);
  return v_conversation_id;
end;
$$;

-- Takes back an unanswered request, or ends an accepted one: the guest
-- leaves, or the person who booked removes them.
create or replace function public.end_group_request(p_request_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.group_requests%rowtype;
  v_booking public.bookings%rowtype;
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Request not found'; end if;
  select b.* into v_booking from public.bookings b join public.group_requests r on r.booking_id = b.id where r.id = p_request_id for update of b;
  select * into v_request from public.group_requests where id = p_request_id for update;
  if not found or auth.uid() not in (v_booking.explorer_id, v_request.guest_id) then raise exception 'Request not found'; end if;
  if v_request.status = 'pending' and auth.uid() = (case v_request.kind when 'join' then v_request.guest_id else v_booking.explorer_id end) then
    update public.group_requests set status = 'withdrawn' where id = p_request_id;
  elsif v_request.status = 'accepted' and v_booking.status in ('pending', 'confirmed') then
    update public.group_requests set status = 'left' where id = p_request_id;
    update public.bookings
    set num_pax = num_pax - v_request.pax, total_price_rmy = total_price_rmy - v_request.price_added_rmy, tg_payout_rmy = tg_payout_rmy - v_request.price_added_rmy
    where id = v_booking.id;
    update public.group_trips set spots = least(20, spots + v_request.pax) where booking_id = v_booking.id;
    delete from public.conversation_participants p using public.conversations c
    where c.id = p.conversation_id and c.booking_id = v_booking.id and p.user_id = v_request.guest_id;
    perform public.refresh_payment_status(v_booking.id);
  else
    raise exception 'This request can no longer be changed';
  end if;
end;
$$;

create or replace function public.my_group_requests()
returns table (id uuid, booking_id uuid, kind text, pax integer, message text, status text, title text, trip_date date, price_each numeric,
  is_my_trip boolean, needs_answer boolean, other_name text, other_intro text, conversation_id uuid, updated_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select r.id, r.booking_id, r.kind, r.pax::int, r.message, r.status, public.booking_title(b), b.booking_date, round(b.total_price_rmy / b.num_pax, 2),
    b.explorer_id = auth.uid(),
    r.status = 'pending' and auth.uid() = (case r.kind when 'join' then b.explorer_id else r.guest_id end),
    o.display_name, o.intro,
    case when r.status = 'accepted' then c.id end, r.updated_at
  from public.group_requests r
  join public.bookings b on b.id = r.booking_id
  left join public.conversations c on c.booking_id = b.id
  left join public.group_profiles o on o.user_id = case when b.explorer_id = auth.uid() then r.guest_id else b.explorer_id end
  where public.is_account_active() and auth.uid() in (r.guest_id, b.explorer_id)
    and b.booking_date >= (now() at time zone 'Asia/Kuala_Lumpur')::date
  order by r.updated_at desc limit 100;
$$;

-- 6. Everything a trip's page needs, for the people on it ------------------------
create or replace function public.booking_trip(p_booking_id uuid)
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', b.id, 'role', v.role, 'title', public.booking_title(b), 'date', b.booking_date, 'guests', b.num_pax, 'status', b.status,
    'location', coalesce(k.location, r.destination, ''),
    'days', greatest(1, jsonb_array_length(coalesce(k.trail_days, '[]')), coalesce(r.end_date - r.start_date + 1, 1)),
    'price', case when v.role in ('guest', 'host') then b.total_price_rmy end,
    'priceEach', case when v.role <> 'guide' then round(b.total_price_rmy / b.num_pax, 2) end,
    'packageId', b.package_id,
    'maxGuests', k.max_group_size,
    'hostId', coalesce(b.tg_id, b.agency_id), 'hostKind', case when b.tg_id is null then 'agency' else 'guide' end,
    'hostName', coalesce((select full_name from public.tour_guide_public_details where id = b.tg_id), (select agency_name from public.tour_agency_public_profiles where id = b.agency_id)),
    'guide', (
      select jsonb_build_object('id', g.id, 'name', g.full_name, 'avatarUrl', g.avatar_url)
      from public.tour_guide_public_details g
      where g.id = coalesce(b.tg_id, (
        select a.tour_guide_id from public.agency_guide_requests a
        where a.booking_id = b.id and a.status = 'accepted' and a.agency_id = b.agency_id order by a.updated_at desc limit 1
      ))
    ),
    'conversationId', case when v.role <> 'guide' then (select id from public.conversations where booking_id = b.id) end,
    'muslimFriendly', case when v.role in ('host', 'guide') then exists (
        select 1 from public.explorers e where e.muslim_friendly and (e.id = b.explorer_id or e.id in (
          select p.user_id from public.conversations c join public.conversation_participants p on p.conversation_id = c.id where c.booking_id = b.id
        ))
      ) else exists (select 1 from public.explorers e where e.id = auth.uid() and e.muslim_friendly) end,
    'group', (select jsonb_build_object('spots', t.spots, 'note', t.note, 'status', t.status) from public.group_trips t where t.booking_id = b.id and v.role in ('guest', 'host'))
  )
  from public.bookings b
  cross join lateral (select public.booking_role(b.id) as role) v
  left join public.tour_packages k on k.id = b.package_id
  left join lateral (select * from public.trip_requests q where q.booking_id = b.id limit 1) r on true
  where b.id = p_booking_id and v.role is not null;
$$;

-- 7. Guide badges ------------------------------------------------------------------
create table if not exists public.guide_badges (
  guide_id uuid primary key references public.tour_guides(id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
alter table public.guide_badges enable row level security;
revoke all on public.guide_badges from anon, authenticated;

-- The signed-in guide's badge code. Renewing stops the old code working.
create or replace function public.my_badge_code(p_renew boolean default false)
returns text
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
begin
  if auth.uid() is null or not public.is_public_tour_package_owner(auth.uid(), null) then return null; end if;
  if p_renew then delete from public.guide_badges where guide_id = auth.uid(); end if;
  insert into public.guide_badges (guide_id) values (auth.uid()) on conflict (guide_id) do nothing;
  select code into v_code from public.guide_badges where guide_id = auth.uid();
  return v_code;
end;
$$;

-- What a scan shows: who the badge belongs to, whether they are verified right
-- now, and how that compares with the caller's own trips around today.
create or replace function public.verify_guide_badge(p_code text)
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  with caller_trips as (
    select b.id, public.booking_title(b) as title, b.booking_date, coalesce(b.tg_id, (
      select a.tour_guide_id from public.agency_guide_requests a
      where a.booking_id = b.id and a.status = 'accepted' and a.agency_id = b.agency_id order by a.updated_at desc limit 1
    )) as guide_id
    from public.bookings b
    where public.booking_role(b.id) in ('guest', 'member') and b.status in ('pending', 'confirmed')
      and b.booking_date between (now() at time zone 'Asia/Kuala_Lumpur')::date - 14 and (now() at time zone 'Asia/Kuala_Lumpur')::date + 60
    order by abs(b.booking_date - (now() at time zone 'Asia/Kuala_Lumpur')::date) limit 5
  )
  select jsonb_build_object(
    'guideId', g.id, 'name', p.full_name, 'avatarUrl', p.avatar_url, 'languages', g.badge_languages,
    'licenseEnd', right(g.tg_license_number, 4), 'rating', g.average_rating, 'reviews', g.total_reviews,
    'valid', g.verification_status = 'verified' and p.account_status = 'active',
    'trips', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'date', t.booking_date, 'isThisGuide', coalesce(t.guide_id = g.id, false),
        'guideName', (select full_name from public.tour_guide_public_details where id = t.guide_id)
      )) from caller_trips t
    ), '[]')
  )
  from public.guide_badges c join public.tour_guides g on g.id = c.guide_id join public.profiles p on p.id = g.id
  where c.code = lower(trim(p_code)) and auth.uid() is not null and public.is_account_active();
$$;

-- 8. Trip stories --------------------------------------------------------------------
create table if not exists public.trip_stories (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default 'A guest' check (char_length(trim(author_name)) between 2 and 40),
  title text not null default 'My trip' check (char_length(trim(title)) between 3 and 90),
  body text not null default '' check (char_length(body) <= 3000),
  photos text[] not null default '{}' check (cardinality(photos) <= 10),
  -- A copy of the stops, kept only if the author wants them shown.
  stops text[] not null default '{}' check (cardinality(stops) <= 100),
  location text not null default '',
  trip_date date not null,
  host_id uuid not null,
  -- 'private': only the author. 'link': anyone given the address. 'public': also listed.
  visibility text not null default 'private' check (visibility in ('private', 'link', 'public')),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_id, author_id)
);
create index if not exists idx_trip_stories_public on public.trip_stories (created_at desc) where visibility = 'public' and not is_hidden;
create index if not exists idx_trip_stories_host on public.trip_stories (host_id, created_at desc) where visibility = 'public' and not is_hidden;
drop trigger if exists trg_trip_stories_updated_at on public.trip_stories;
create trigger trg_trip_stories_updated_at before update on public.trip_stories
  for each row execute function public.set_updated_at();
alter table public.trip_stories enable row level security;
revoke all on public.trip_stories from anon, authenticated;
grant select, delete on public.trip_stories to authenticated;
drop policy if exists trip_stories_select on public.trip_stories;
create policy trip_stories_select on public.trip_stories for select to authenticated using (author_id = auth.uid() or public.is_admin());
drop policy if exists trip_stories_delete on public.trip_stories;
create policy trip_stories_delete on public.trip_stories for delete to authenticated using (author_id = auth.uid());

create or replace function public.owns_trip_story(p_story_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$ select public.is_account_active() and exists (select 1 from public.trip_stories where id::text = p_story_id and author_id = auth.uid()); $$;

-- Starts a private story for a finished trip, or returns the one already there.
create or replace function public.start_trip_story(p_booking_id uuid)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if coalesce(public.booking_role(p_booking_id), '') not in ('guest', 'member') then raise exception 'Booking not found'; end if;
  insert into public.trip_stories (booking_id, author_id, title, location, trip_date, host_id)
  select b.id, auth.uid(), left(public.booking_title(b), 90),
    coalesce((select location from public.tour_packages where id = b.package_id), (select destination from public.trip_requests where booking_id = b.id limit 1), ''),
    b.booking_date, coalesce(b.tg_id, b.agency_id)
  from public.bookings b where b.id = p_booking_id and b.status = 'completed'
  on conflict (booking_id, author_id) do nothing;
  select id into v_id from public.trip_stories where booking_id = p_booking_id and author_id = auth.uid();
  if v_id is null then raise exception 'You can tell the story once the trip is complete'; end if;
  return v_id;
end;
$$;

create or replace function public.save_trip_story(
  p_story_id uuid, p_author_name text, p_title text, p_body text, p_photos text[], p_show_stops boolean, p_visibility text
)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_booking_id uuid;
begin
  if not public.owns_trip_story(p_story_id::text) then raise exception 'Story not found'; end if;
  if exists (select 1 from unnest(p_photos) photo where photo !~ ('^' || p_story_id::text || '/[a-z0-9-]+\.(jpg|png|webp)$')) then
    raise exception 'Those photos do not belong to this story';
  end if;
  select booking_id into v_booking_id from public.trip_stories where id = p_story_id;
  update public.trip_stories set
    author_name = trim(p_author_name), title = trim(p_title), body = trim(p_body), photos = coalesce(p_photos, '{}'), visibility = p_visibility,
    stops = case when p_show_stops then coalesce((
      select array_agg(name order by day, start_time nulls last, position, created_at) from (
        select * from public.booking_stops where booking_id = v_booking_id and status = 'planned' and kind in ('place', 'food')
        order by day, start_time nulls last, position, created_at limit 30
      ) s
    ), '{}') else '{}' end
  where id = p_story_id;
end;
$$;

create or replace function public.set_story_hidden(p_story_id uuid, p_hidden boolean)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'Only administrators can do this'; end if;
  update public.trip_stories set is_hidden = p_hidden where id = p_story_id;
end;
$$;

-- For visitors: one story by its address, or the public ones, newest first.
-- Never says which account wrote it or which booking it came from.
create or replace function public.read_trip_stories(p_story_id uuid default null, p_host_id uuid default null, p_limit integer default 24, p_offset integer default 0)
returns table (id uuid, author_name text, title text, body text, photos text[], stops text[], location text, trip_date date, host_id uuid, host_kind text, host_name text,
  visibility text, created_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select s.id, s.author_name, s.title, s.body, s.photos, s.stops, s.location, s.trip_date,
    case when g.id is not null or a.id is not null then s.host_id end, case when g.id is not null then 'guide' when a.id is not null then 'agency' end,
    coalesce(g.full_name, a.agency_name), s.visibility, s.created_at
  from public.trip_stories s
  join public.profiles p on p.id = s.author_id and p.account_status = 'active'
  left join public.tour_guide_public_details g on g.id = s.host_id
  left join public.tour_agency_public_profiles a on a.id = s.host_id
  where not s.is_hidden
    and (case when p_story_id is not null then s.id = p_story_id and s.visibility in ('link', 'public') else s.visibility = 'public' end)
    and (p_host_id is null or s.host_id = p_host_id)
  order by s.created_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 48) offset greatest(coalesce(p_offset, 0), 0);
$$;

-- 9. Files -----------------------------------------------------------------------------
-- DuitNow codes are private; story photos open by their address.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('payment-qr', 'payment-qr', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('trip-stories', 'trip-stories', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists payment_qr_read on storage.objects;
create policy payment_qr_read on storage.objects for select to authenticated using (
  bucket_id = 'payment-qr' and ((storage.foldername(name))[1] = auth.uid()::text or public.can_pay_host((storage.foldername(name))[1]))
);
drop policy if exists payment_qr_insert on storage.objects;
create policy payment_qr_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'payment-qr' and (storage.foldername(name))[1] = auth.uid()::text and public.is_approved_host(auth.uid())
);
drop policy if exists payment_qr_delete on storage.objects;
create policy payment_qr_delete on storage.objects for delete to authenticated using (
  bucket_id = 'payment-qr' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists trip_stories_files_read on storage.objects;
create policy trip_stories_files_read on storage.objects for select to authenticated using (
  bucket_id = 'trip-stories' and public.owns_trip_story((storage.foldername(name))[1])
);
drop policy if exists trip_stories_files_insert on storage.objects;
create policy trip_stories_files_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'trip-stories' and public.owns_trip_story((storage.foldername(name))[1])
);
drop policy if exists trip_stories_files_delete on storage.objects;
create policy trip_stories_files_delete on storage.objects for delete to authenticated using (
  bucket_id = 'trip-stories' and public.owns_trip_story((storage.foldername(name))[1])
);

-- 10. The same account gate as every other table, and who may call what -------------------
do $$
declare
  t text;
  fn record;
begin
  foreach t in array array['booking_stops', 'host_payout_details', 'booking_deposits', 'group_profiles', 'group_trips', 'group_requests', 'guide_badges', 'trip_stories'] loop
    execute format('drop policy if exists account_status_gate on public.%I', t);
    execute format('create policy account_status_gate on public.%I as restrictive for all to authenticated using (public.is_admin() or public.is_account_active()) with check (public.is_admin() or public.is_account_active())', t);
  end loop;

  for fn in
    select p.oid::regprocedure as signature, p.proname as name from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in (
      'booking_role', 'copy_package_stops', 'can_pay_host', 'refresh_payment_status', 'request_deposit', 'submit_deposit', 'answer_deposit',
      'is_adult_guest', 'booking_title', 'group_spots_left', 'set_group_trip', 'answer_group_trip', 'list_group_trips', 'list_group_travellers',
      'request_to_join', 'invite_to_group', 'answer_group_request', 'end_group_request', 'my_group_requests', 'booking_trip',
      'my_badge_code', 'verify_guide_badge', 'owns_trip_story', 'start_trip_story', 'save_trip_story', 'set_story_hidden', 'read_trip_stories'
    )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.signature);
    -- Helpers used only inside other functions stay closed.
    if fn.name not in ('copy_package_stops', 'refresh_payment_status', 'booking_title', 'group_spots_left') then
      execute format('grant execute on function %s to authenticated', fn.signature);
    end if;
    if fn.name = 'read_trip_stories' then execute format('grant execute on function %s to anon', fn.signature); end if;
  end loop;
end;
$$;
