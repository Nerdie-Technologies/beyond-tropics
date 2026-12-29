-- Lets the host of a booking (guide or agency) confirm, decline or complete it.
-- Bookings stay read-only otherwise (see 018). Adds one function, nothing else.
--
--   pending   -> confirmed   until the tour date has passed
--   pending   -> cancelled   any time
--   confirmed -> completed   from the tour date onwards
--
-- To undo: drop function public.update_booking_status(uuid, text);

create or replace function public.update_booking_status(p_booking_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Only active accounts can update bookings';
  end if;

  select * into v_booking from public.bookings
  where id = p_booking_id and auth.uid() in (tg_id, agency_id)
  for update;
  if not found then raise exception 'Booking not found'; end if;

  if p_status = 'confirmed' and v_booking.status = 'pending' then
    if v_booking.booking_date < v_today then raise exception 'This tour date has already passed'; end if;
  elsif p_status = 'cancelled' and v_booking.status = 'pending' then
    null;
  elsif p_status = 'completed' and v_booking.status = 'confirmed' then
    if v_booking.booking_date > v_today then raise exception 'A tour can be completed from its date onwards'; end if;
  else
    raise exception 'This booking can no longer be changed that way';
  end if;

  update public.bookings set status = p_status::public.booking_status where id = p_booking_id;
end;
$$;
revoke all on function public.update_booking_status(uuid, text) from public, anon;
grant execute on function public.update_booking_status(uuid, text) to authenticated;
