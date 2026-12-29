-- Saved trips that people can edit, and agencies assigning a guide to a booking.
-- Run after 020. Safe to run more than once. Changes no stored data.

-- 1. Trips someone saved. Private to them.
create table if not exists public.saved_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  destination text not null check (char_length(trim(destination)) between 2 and 120),
  summary text not null default '' check (char_length(summary) <= 1000),
  start_date date not null,
  end_date date not null,
  num_pax smallint not null check (num_pax between 1 and 100),
  budget_rmy numeric(10,2) check (budget_rmy > 0 and budget_rmy <= 1000000),
  -- [{ heading, activities: [{ text, suggestion }] }], one per day in order.
  days jsonb not null default '[]' check (jsonb_typeof(days) = 'array' and octet_length(days::text) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 30)
);
create index if not exists idx_saved_trips_user on public.saved_trips (user_id, updated_at desc);
drop trigger if exists trg_saved_trips_updated_at on public.saved_trips;
create trigger trg_saved_trips_updated_at before update on public.saved_trips
  for each row execute function public.set_updated_at();
alter table public.saved_trips enable row level security;
revoke all on public.saved_trips from anon, authenticated;
grant select, insert, update, delete on public.saved_trips to authenticated;
drop policy if exists saved_trips_own on public.saved_trips;
create policy saved_trips_own on public.saved_trips
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists account_status_gate on public.saved_trips;
create policy account_status_gate on public.saved_trips as restrictive
  for all to authenticated using (public.is_account_active()) with check (public.is_account_active());

-- 2. The planner is open to every signed-in account, still 5 plans a day each.
create or replace function public.claim_trip_plan()
returns boolean
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  c_daily_limit constant int := 5;
begin
  if auth.uid() is null or not public.is_account_active() then return false; end if;
  insert into public.trip_plan_usage (user_id, used_on) values (auth.uid(), (now() at time zone 'Asia/Kuala_Lumpur')::date)
  on conflict (user_id, used_on) do update set uses = trip_plan_usage.uses + 1 where trip_plan_usage.uses < c_daily_limit;
  return found;
end;
$$;

-- 3. An agency links one of its guide requests to a guest booking, or
--    unlinks it by passing no booking.
create or replace function public.assign_guide_request(p_request_id uuid, p_booking_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.agency_guide_requests%rowtype;
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Only active accounts can assign guides'; end if;
  select * into v_request from public.agency_guide_requests
  where id = p_request_id and agency_id = auth.uid() for update;
  if not found then raise exception 'Guide request not found'; end if;
  if p_booking_id is not null then
    if v_request.status not in ('pending', 'accepted') then raise exception 'This guide is not taking the job'; end if;
    if not exists (
      select 1 from public.bookings b
      where b.id = p_booking_id and b.agency_id = auth.uid() and b.status in ('pending', 'confirmed')
        and b.booking_date between v_request.start_date and v_request.end_date
    ) then
      raise exception 'Choose one of your open bookings within the guide''s dates';
    end if;
  end if;
  update public.agency_guide_requests set booking_id = p_booking_id where id = p_request_id;
end;
$$;

revoke all on function public.claim_trip_plan(), public.assign_guide_request(uuid, uuid) from public, anon;
grant execute on function public.claim_trip_plan(), public.assign_guide_request(uuid, uuid) to authenticated;
