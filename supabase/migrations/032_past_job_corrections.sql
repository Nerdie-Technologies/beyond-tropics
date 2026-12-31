-- Guides correct past jobs that did not happen. Run after 031. Safe to run more than once.
--
-- A job can be cancelled in real life without anyone recording it, and then
-- show as done: a tour marked complete, or an accepted agency job that counts
-- as done once its date passes. The guide on that job can now mark it
-- cancelled, with a reason, so their earnings stay accurate.
--
--   1. Every correction is kept in job_corrections: who changed which job,
--      from what status, when, why, and the amount it took out of earnings.
--   2. The agency on the job and administrators can read it. The agency can
--      flag a correction for review; administrators can undo one, which puts
--      the job back the way it was.
--   3. Nobody writes to job_corrections directly; only the functions below do.
--
-- To undo: drop function public.correct_past_job(uuid, uuid, text),
--   public.flag_job_correction(uuid, text), public.undo_job_correction(uuid);
--   drop table public.job_corrections. Jobs already marked cancelled stay so.

-- 1. The record ------------------------------------------------------------------------
create table if not exists public.job_corrections (
  id uuid primary key default gen_random_uuid(),
  tour_guide_id uuid not null references public.tour_guides(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete cascade,
  request_id uuid references public.agency_guide_requests(id) on delete cascade,
  agency_id uuid references public.agencies(id) on delete set null,
  job_date date not null,
  job_title text not null default '' check (char_length(job_title) <= 200),
  previous_status text not null check (previous_status in ('confirmed', 'completed', 'accepted')),
  new_status text not null default 'cancelled' check (new_status = 'cancelled'),
  -- What the job was worth to the guide when it was corrected.
  earnings_rmy numeric(10,2) not null default 0 check (earnings_rmy >= 0),
  -- Whether the guest had already paid for the booking.
  was_paid boolean not null default false,
  reason text not null check (char_length(trim(reason)) between 5 and 500),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  flagged_at timestamptz,
  flagged_by uuid references public.profiles(id) on delete set null,
  flag_note text check (flag_note is null or char_length(flag_note) <= 500),
  undone_at timestamptz,
  undone_by uuid references public.profiles(id) on delete set null,
  check (num_nonnulls(booking_id, request_id) = 1)
);
create index if not exists idx_job_corrections_guide on public.job_corrections (tour_guide_id, created_at desc);
create index if not exists idx_job_corrections_agency on public.job_corrections (agency_id, created_at desc);
-- One standing correction per job.
create unique index if not exists idx_job_corrections_one_per_job
  on public.job_corrections (coalesce(booking_id, request_id)) where undone_at is null;

alter table public.job_corrections enable row level security;
revoke all on public.job_corrections from anon, authenticated;
grant select on public.job_corrections to authenticated;
drop policy if exists job_corrections_read_parties on public.job_corrections;
create policy job_corrections_read_parties on public.job_corrections
  for select to authenticated
  using (tour_guide_id = auth.uid() or agency_id = auth.uid() or public.is_admin());
drop policy if exists account_status_gate on public.job_corrections;
create policy account_status_gate on public.job_corrections as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());

-- 2. The guide marks a past job cancelled -----------------------------------------------
-- Pass a booking or an agency request, not both. Jobs from the first day of
-- the month 11 months ago up to today can be corrected: the same span the
-- guide's earnings charts cover.
create or replace function public.correct_past_job(p_booking_id uuid, p_request_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_since date := (date_trunc('month', (now() at time zone 'Asia/Kuala_Lumpur')::date) - interval '11 months')::date;
  v_reason text := trim(coalesce(p_reason, ''));
  v_booking public.bookings%rowtype;
  v_request public.agency_guide_requests%rowtype;
  v_title text;
  v_id uuid;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Only active accounts can correct jobs';
  end if;
  if char_length(v_reason) < 5 then raise exception 'Say in a few words why the job did not happen'; end if;
  if char_length(v_reason) > 500 then raise exception 'Keep the reason to 500 characters'; end if;
  if num_nonnulls(p_booking_id, p_request_id) <> 1 then raise exception 'Choose one job to correct'; end if;

  if p_booking_id is not null then
    select * into v_booking from public.bookings
    where id = p_booking_id and tg_id = auth.uid()
    for update;
    if not found then raise exception 'Job not found'; end if;
    if v_booking.status not in ('confirmed', 'completed') then
      raise exception 'Only confirmed or completed tours can be marked cancelled';
    end if;
    if v_booking.booking_date > v_today then
      raise exception 'Upcoming tours are cancelled from the booking, not corrected';
    end if;
    if v_booking.booking_date < v_since then
      raise exception 'Jobs older than your earnings history cannot be corrected';
    end if;

    select coalesce(v_booking.title, p.title, 'Tour') into v_title
    from (select 1) one left join public.tour_packages p on p.id = v_booking.package_id;

    update public.bookings set status = 'cancelled' where id = v_booking.id;

    insert into public.job_corrections (
      tour_guide_id, booking_id, agency_id, job_date, job_title, previous_status,
      earnings_rmy, was_paid, reason, created_by
    ) values (
      auth.uid(), v_booking.id, v_booking.agency_id, v_booking.booking_date, left(v_title, 200), v_booking.status::text,
      case when v_booking.status = 'completed' then coalesce(v_booking.tg_payout_rmy, 0) else 0 end,
      v_booking.payment_status = 'paid', v_reason, auth.uid()
    ) returning id into v_id;
  else
    select * into v_request from public.agency_guide_requests
    where id = p_request_id and tour_guide_id = auth.uid()
    for update;
    if not found then raise exception 'Job not found'; end if;
    if v_request.status <> 'accepted' then
      raise exception 'Only accepted agency jobs can be marked cancelled';
    end if;
    if v_request.start_date > v_today then
      raise exception 'Agency jobs can be corrected from their first day onwards';
    end if;
    if v_request.end_date < v_since then
      raise exception 'Jobs older than your earnings history cannot be corrected';
    end if;

    select coalesce(p.title, 'Agency job') into v_title
    from (select 1) one left join public.tour_packages p on p.id = v_request.package_id;

    update public.agency_guide_requests set status = 'cancelled', updated_at = now() where id = v_request.id;

    insert into public.job_corrections (
      tour_guide_id, request_id, agency_id, job_date, job_title, previous_status,
      earnings_rmy, reason, created_by
    ) values (
      auth.uid(), v_request.id, v_request.agency_id, v_request.end_date, left(v_title, 200), 'accepted',
      coalesce(v_request.offered_rate_rmy, 0), v_reason, auth.uid()
    ) returning id into v_id;
  end if;

  return v_id;
end;
$$;

-- 3. The agency flags a correction it disagrees with --------------------------------------
create or replace function public.flag_job_correction(p_correction_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Only active accounts can flag corrections';
  end if;
  if char_length(coalesce(v_note, '')) > 500 then raise exception 'Keep the note to 500 characters'; end if;

  update public.job_corrections
  set flagged_at = now(), flagged_by = auth.uid(), flag_note = v_note
  where id = p_correction_id and agency_id = auth.uid() and undone_at is null and flagged_at is null;
  if not found then raise exception 'Correction not found or already flagged'; end if;
end;
$$;

-- 4. An administrator undoes a correction -------------------------------------------------
create or replace function public.undo_job_correction(p_correction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_correction public.job_corrections%rowtype;
begin
  if not public.is_admin() then raise exception 'Only administrators can undo corrections'; end if;

  select * into v_correction from public.job_corrections
  where id = p_correction_id and undone_at is null
  for update;
  if not found then raise exception 'Correction not found or already undone'; end if;

  if v_correction.booking_id is not null then
    update public.bookings set status = v_correction.previous_status::public.booking_status
    where id = v_correction.booking_id and status = 'cancelled';
  else
    update public.agency_guide_requests set status = v_correction.previous_status, updated_at = now()
    where id = v_correction.request_id and status = 'cancelled';
  end if;
  if not found then raise exception 'The job has changed since it was corrected'; end if;

  update public.job_corrections set undone_at = now(), undone_by = auth.uid() where id = v_correction.id;
end;
$$;

revoke all on function public.correct_past_job(uuid, uuid, text), public.flag_job_correction(uuid, text), public.undo_job_correction(uuid) from public, anon;
grant execute on function public.correct_past_job(uuid, uuid, text), public.flag_job_correction(uuid, text), public.undo_job_correction(uuid) to authenticated;
