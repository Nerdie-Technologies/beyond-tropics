-- Each guide manages only their own date availability. Unlike active package
-- listings, availability is private until a guest-facing booking flow is added.
create table if not exists public.tour_guide_availability (
  id uuid primary key default uuid_generate_v4(),
  tg_id uuid not null references public.tour_guides(id) on delete cascade,
  available_date date not null,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tg_id, available_date)
);

create index if not exists idx_tour_guide_availability_tg_date
  on public.tour_guide_availability (tg_id, available_date);

create trigger trg_tour_guide_availability_updated_at
  before update on public.tour_guide_availability
  for each row execute function public.set_updated_at();

alter table public.tour_guide_availability enable row level security;

create policy "guide_availability_select_own_or_admin"
  on public.tour_guide_availability for select
  using (tg_id = auth.uid() or public.is_admin());

create policy "guide_availability_insert_own_or_admin"
  on public.tour_guide_availability for insert
  with check (
    (tg_id = auth.uid() and public.current_user_role() = 'tour_guide')
    or public.is_admin()
  );

create policy "guide_availability_update_own_or_admin"
  on public.tour_guide_availability for update
  using (tg_id = auth.uid() or public.is_admin())
  with check (tg_id = auth.uid() or public.is_admin());

create policy "guide_availability_delete_own_or_admin"
  on public.tour_guide_availability for delete
  using (tg_id = auth.uid() or public.is_admin());

grant select, insert, update, delete on public.tour_guide_availability to authenticated;
