-- Past jobs logged by guides, guide recommendations from guests, and a link
-- from an agency's guide request to the guest booking it is for.
-- Safe to run more than once.
-- Additive only: no existing table data, policy, view or function changes.

-- 1. Past jobs and earnings. Private to the guide (and admins).
create table if not exists public.guide_past_jobs (
  id uuid primary key default gen_random_uuid(),
  tour_guide_id uuid not null references public.tour_guides(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  job_date date not null,
  location text not null default '' check (char_length(location) <= 120),
  client_name text not null default '' check (char_length(client_name) <= 120),
  guest_count smallint check (guest_count between 1 and 500),
  earnings_rmy numeric(10,2) not null check (earnings_rmy between 0 and 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_guide_past_jobs_guide_date on public.guide_past_jobs (tour_guide_id, job_date desc);
drop trigger if exists trg_guide_past_jobs_updated_at on public.guide_past_jobs;
create trigger trg_guide_past_jobs_updated_at
  before update on public.guide_past_jobs
  for each row execute function public.set_updated_at();

alter table public.guide_past_jobs enable row level security;
revoke all on public.guide_past_jobs from anon, authenticated;
grant select, insert, update, delete on public.guide_past_jobs to authenticated;
drop policy if exists guide_past_jobs_select_own_or_admin on public.guide_past_jobs;
create policy guide_past_jobs_select_own_or_admin on public.guide_past_jobs
  for select to authenticated using (tour_guide_id = auth.uid() or public.is_admin());
drop policy if exists guide_past_jobs_insert_own on public.guide_past_jobs;
create policy guide_past_jobs_insert_own on public.guide_past_jobs
  for insert to authenticated with check (tour_guide_id = auth.uid());
drop policy if exists guide_past_jobs_update_own on public.guide_past_jobs;
create policy guide_past_jobs_update_own on public.guide_past_jobs
  for update to authenticated using (tour_guide_id = auth.uid()) with check (tour_guide_id = auth.uid());
drop policy if exists guide_past_jobs_delete_own on public.guide_past_jobs;
create policy guide_past_jobs_delete_own on public.guide_past_jobs
  for delete to authenticated using (tour_guide_id = auth.uid());
drop policy if exists account_status_gate on public.guide_past_jobs;
create policy account_status_gate on public.guide_past_jobs as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());

-- 2. Recommendations: one per guest per guide, for verified guides.
create table if not exists public.guide_recommendations (
  tour_guide_id uuid not null references public.tour_guides(id) on delete cascade,
  recommender_id uuid not null references public.explorers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tour_guide_id, recommender_id)
);
create index if not exists idx_guide_recommendations_recommender on public.guide_recommendations (recommender_id);

alter table public.guide_recommendations enable row level security;
revoke all on public.guide_recommendations from anon, authenticated;
grant select, insert, delete on public.guide_recommendations to authenticated;
drop policy if exists guide_recommendations_select_own_or_admin on public.guide_recommendations;
create policy guide_recommendations_select_own_or_admin on public.guide_recommendations
  for select to authenticated using (recommender_id = auth.uid() or public.is_admin());
drop policy if exists guide_recommendations_insert_explorer on public.guide_recommendations;
create policy guide_recommendations_insert_explorer on public.guide_recommendations
  for insert to authenticated with check (
    recommender_id = auth.uid()
    and public.current_user_role() = 'explorer'
    and exists (select 1 from public.tour_guide_public_details g where g.id = tour_guide_id)
  );
drop policy if exists guide_recommendations_delete_own on public.guide_recommendations;
create policy guide_recommendations_delete_own on public.guide_recommendations
  for delete to authenticated using (recommender_id = auth.uid() or public.is_admin());
drop policy if exists account_status_gate on public.guide_recommendations;
create policy account_status_gate on public.guide_recommendations as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());

-- What other signed-in people see: the picture only, never a name or id column.
create or replace view public.guide_public_recommendations as
select r.tour_guide_id, p.avatar_url, r.created_at
from public.guide_recommendations r
join public.profiles p on p.id = r.recommender_id and p.account_status = 'active'
join public.tour_guide_public_details g on g.id = r.tour_guide_id;
revoke all on public.guide_public_recommendations from anon, authenticated;
grant select on public.guide_public_recommendations to authenticated;

-- 3. Which guest booking an agency's guide request is for (optional).
alter table public.agency_guide_requests
  add column if not exists booking_id uuid references public.bookings(id) on delete set null;
create index if not exists idx_agency_guide_requests_booking on public.agency_guide_requests (booking_id);
drop policy if exists agency_guide_requests_own_booking on public.agency_guide_requests;
create policy agency_guide_requests_own_booking on public.agency_guide_requests as restrictive
  for insert to authenticated with check (
    booking_id is null
    or exists (select 1 from public.bookings b where b.id = booking_id and b.agency_id = auth.uid())
  );
