-- Tours the platform manager picks for "Featured tours" on the home page.
-- Kept apart from tour_packages so agencies, who may edit their own packages,
-- cannot feature themselves. Safe to run more than once.
create table if not exists public.featured_packages (
  package_id uuid primary key references public.tour_packages(id) on delete cascade,
  -- Last day it is shown; empty means until an administrator removes it.
  featured_until date,
  featured_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.featured_packages enable row level security;
revoke all on public.featured_packages from anon, authenticated;
-- Visitors learn only which tours are featured now, not until when or by whom.
grant select (package_id, created_at) on public.featured_packages to anon;
grant select, delete, insert (package_id, featured_until), update (featured_until) on public.featured_packages to authenticated;

drop policy if exists featured_packages_read on public.featured_packages;
create policy featured_packages_read on public.featured_packages for select to anon
  using (featured_until is null or featured_until >= (now() at time zone 'Asia/Kuala_Lumpur')::date);
drop policy if exists featured_packages_admin on public.featured_packages;
create policy featured_packages_admin on public.featured_packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
