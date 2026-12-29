-- Certifications and licences a guide tracks, with the date each one expires,
-- so the dashboard and the notification bell can remind them to renew.
-- Private: only the guide and administrators can read them, and only the
-- guide can change them. Safe to run more than once.
create table if not exists public.guide_certifications (
  id uuid primary key default gen_random_uuid(),
  tour_guide_id uuid not null default auth.uid() references public.tour_guides(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  issuer text not null default '' check (char_length(issuer) <= 120),
  reference_number text not null default '' check (char_length(reference_number) <= 80),
  issued_on date,
  -- Empty means it does not expire, so no reminder is sent.
  expires_on date,
  -- How many days before expires_on the first reminder appears.
  remind_days_before smallint not null default 60 check (remind_days_before between 1 and 365),
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (issued_on is null or expires_on is null or expires_on >= issued_on)
);
create index if not exists idx_guide_certifications_guide_expiry
  on public.guide_certifications (tour_guide_id, expires_on);
drop trigger if exists trg_guide_certifications_updated_at on public.guide_certifications;
create trigger trg_guide_certifications_updated_at
  before update on public.guide_certifications
  for each row execute function public.set_updated_at();

alter table public.guide_certifications enable row level security;
revoke all on public.guide_certifications from anon, authenticated;
grant select, insert, update, delete on public.guide_certifications to authenticated;
drop policy if exists guide_certifications_select_own_or_admin on public.guide_certifications;
create policy guide_certifications_select_own_or_admin on public.guide_certifications
  for select to authenticated using (tour_guide_id = auth.uid() or public.is_admin());
drop policy if exists guide_certifications_insert_own on public.guide_certifications;
create policy guide_certifications_insert_own on public.guide_certifications
  for insert to authenticated with check (tour_guide_id = auth.uid());
drop policy if exists guide_certifications_update_own on public.guide_certifications;
create policy guide_certifications_update_own on public.guide_certifications
  for update to authenticated using (tour_guide_id = auth.uid()) with check (tour_guide_id = auth.uid());
drop policy if exists guide_certifications_delete_own on public.guide_certifications;
create policy guide_certifications_delete_own on public.guide_certifications
  for delete to authenticated using (tour_guide_id = auth.uid());
drop policy if exists account_status_gate on public.guide_certifications;
create policy account_status_gate on public.guide_certifications as restrictive
  for all to authenticated using (public.is_admin() or public.is_account_active())
  with check (public.is_admin() or public.is_account_active());
