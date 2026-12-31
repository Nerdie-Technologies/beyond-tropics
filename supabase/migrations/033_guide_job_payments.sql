-- Guides track whether they have been paid for each job. Run after 032. Safe to run more than once.
--
-- Agencies and other clients sometimes pay guides late. A guide can now mark
-- any job, past or upcoming, as paid or unpaid:
--
--   1. guide_job_payments holds one mark per job: a Beyond Tropics tour
--      (bookings), an agency job (agency_guide_requests) or a job the guide
--      logged themselves (guide_past_jobs). A job with no row is "not marked".
--   2. An unpaid job has a due date (14 days after the job unless the guide
--      picks another); once that passes it shows as overdue. A paid job keeps
--      the date it was paid.
--   3. The guide alone sets the mark. The agency on the job and administrators
--      can read it; nobody else can. Nothing is sent to anyone and no money moves.
--   4. Nobody writes to the table directly; only the functions below do.
--
-- To undo: drop function public.set_job_payment(text, uuid, text, date, date, text),
--   public.clear_job_payment(text, uuid); drop table public.guide_job_payments.

-- 1. The marks ----------------------------------------------------------------------------
create table if not exists public.guide_job_payments (
  id uuid primary key default gen_random_uuid(),
  tour_guide_id uuid not null references public.tour_guides(id) on delete cascade,
  booking_id uuid unique references public.bookings(id) on delete cascade,
  request_id uuid unique references public.agency_guide_requests(id) on delete cascade,
  past_job_id uuid unique references public.guide_past_jobs(id) on delete cascade,
  -- Copied from the job when it is marked, so the agency can read its own marks.
  agency_id uuid references public.agencies(id) on delete set null,
  job_date date not null,
  job_title text not null default '' check (char_length(job_title) <= 200),
  -- What the job is worth to the guide, as of the last change to the mark.
  amount_rmy numeric(10,2) not null default 0 check (amount_rmy >= 0),
  status text not null check (status in ('paid', 'unpaid')),
  due_on date not null,
  paid_on date,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, request_id, past_job_id) = 1),
  check ((status = 'paid') = (paid_on is not null))
);
create index if not exists idx_guide_job_payments_guide on public.guide_job_payments (tour_guide_id, job_date desc);
create index if not exists idx_guide_job_payments_agency on public.guide_job_payments (agency_id, due_on) where agency_id is not null;
create index if not exists idx_guide_job_payments_unpaid on public.guide_job_payments (due_on) where status = 'unpaid';
drop trigger if exists trg_guide_job_payments_updated_at on public.guide_job_payments;
create trigger trg_guide_job_payments_updated_at
  before update on public.guide_job_payments
  for each row execute function public.set_updated_at();

alter table public.guide_job_payments enable row level security;
revoke all on public.guide_job_payments from anon, authenticated;
grant select on public.guide_job_payments to authenticated;
drop policy if exists guide_job_payments_read_parties on public.guide_job_payments;
create policy guide_job_payments_read_parties on public.guide_job_payments
  for select to authenticated
  using (tour_guide_id = auth.uid() or agency_id = auth.uid() or public.is_admin());
drop policy if exists account_status_gate on public.guide_job_payments;
create policy account_status_gate on public.guide_job_payments as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());

-- 2. The guide marks a job paid or unpaid ----------------------------------------------------
-- p_kind is 'booking', 'agency' or 'logged'. Tours must be confirmed or
-- completed and agency jobs accepted; cancelled jobs cannot be marked.
-- A null due date means 14 days after the job; a null paid date means today.
create or replace function public.set_job_payment(
  p_kind text, p_job_id uuid, p_status text, p_due_on date, p_paid_on date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_note text := trim(coalesce(p_note, ''));
  v_booking public.bookings%rowtype;
  v_request public.agency_guide_requests%rowtype;
  v_logged public.guide_past_jobs%rowtype;
  v_date date;
  v_title text;
  v_amount numeric(10,2);
  v_agency uuid;
  v_due date;
  v_paid date;
  v_id uuid;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Only active accounts can mark payments';
  end if;
  if p_status not in ('paid', 'unpaid') then raise exception 'Choose paid or unpaid'; end if;
  if char_length(v_note) > 300 then raise exception 'Keep the note to 300 characters'; end if;

  if p_kind = 'booking' then
    select * into v_booking from public.bookings where id = p_job_id and tg_id = auth.uid();
    if not found then raise exception 'Job not found'; end if;
    if v_booking.status not in ('confirmed', 'completed') then
      raise exception 'Only confirmed or completed tours can be marked';
    end if;
    select coalesce(v_booking.title, p.title, 'Tour') into v_title
    from (select 1) one left join public.tour_packages p on p.id = v_booking.package_id;
    v_date := v_booking.booking_date;
    v_amount := coalesce(v_booking.tg_payout_rmy, 0);
    v_agency := v_booking.agency_id;
  elsif p_kind = 'agency' then
    select * into v_request from public.agency_guide_requests where id = p_job_id and tour_guide_id = auth.uid();
    if not found then raise exception 'Job not found'; end if;
    if v_request.status <> 'accepted' then raise exception 'Only accepted agency jobs can be marked'; end if;
    select coalesce(p.title, 'Agency job') into v_title
    from (select 1) one left join public.tour_packages p on p.id = v_request.package_id;
    v_date := v_request.end_date;
    v_amount := coalesce(v_request.offered_rate_rmy, 0);
    v_agency := v_request.agency_id;
  elsif p_kind = 'logged' then
    select * into v_logged from public.guide_past_jobs where id = p_job_id and tour_guide_id = auth.uid();
    if not found then raise exception 'Job not found'; end if;
    v_title := v_logged.title;
    v_date := v_logged.job_date;
    v_amount := v_logged.earnings_rmy;
    v_agency := null;
  else
    raise exception 'Choose a job to mark';
  end if;

  v_due := coalesce(p_due_on, v_date + 14);
  if v_due < v_date - 366 or v_due > v_date + 366 then
    raise exception 'The due date must be within a year of the job';
  end if;
  if p_status = 'paid' then
    v_paid := coalesce(p_paid_on, v_today);
    if v_paid > v_today then raise exception 'The paid date cannot be in the future'; end if;
    if v_paid < v_date - 366 then raise exception 'The paid date must be within a year of the job'; end if;
  end if;

  insert into public.guide_job_payments as g (
    tour_guide_id, booking_id, request_id, past_job_id, agency_id, job_date, job_title,
    amount_rmy, status, due_on, paid_on, note
  ) values (
    auth.uid(),
    case when p_kind = 'booking' then p_job_id end,
    case when p_kind = 'agency' then p_job_id end,
    case when p_kind = 'logged' then p_job_id end,
    v_agency, v_date, left(v_title, 200), v_amount, p_status, v_due, v_paid, v_note
  )
  on conflict ((coalesce(booking_id, request_id, past_job_id))) do update
  set agency_id = excluded.agency_id, job_date = excluded.job_date, job_title = excluded.job_title,
      amount_rmy = excluded.amount_rmy, status = excluded.status, due_on = excluded.due_on,
      paid_on = excluded.paid_on, note = excluded.note
  where g.tour_guide_id = auth.uid()
  returning id into v_id;
  if v_id is null then raise exception 'Job not found'; end if;

  return v_id;
end;
$$;

-- One mark per job, whatever kind of job it is (used by the upsert above).
create unique index if not exists idx_guide_job_payments_one_per_job
  on public.guide_job_payments ((coalesce(booking_id, request_id, past_job_id)));

-- 3. The guide takes a mark off -----------------------------------------------------------
create or replace function public.clear_job_payment(p_kind text, p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Only active accounts can mark payments';
  end if;
  delete from public.guide_job_payments
  where tour_guide_id = auth.uid()
    and case p_kind
      when 'booking' then booking_id = p_job_id
      when 'agency' then request_id = p_job_id
      when 'logged' then past_job_id = p_job_id
      else false
    end;
end;
$$;

revoke all on function public.set_job_payment(text, uuid, text, date, date, text), public.clear_job_payment(text, uuid) from public, anon;
grant execute on function public.set_job_payment(text, uuid, text, date, date, text), public.clear_job_payment(text, uuid) to authenticated;
