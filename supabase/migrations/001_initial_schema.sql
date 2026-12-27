-- ============================================================================
-- Beyond Tropics — Initial Schema Migration
-- Covers PRD Section 4 (Database Schema) and Section 7 (RLS, PDPA, indexes)
-- Target: Supabase (PostgreSQL)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. EXTENSIONS
-- ----------------------------------------------------------------------------
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";   -- used for IC number encryption (PDPA)

-- ----------------------------------------------------------------------------
-- 1. ENUM TYPES
-- ----------------------------------------------------------------------------
create type user_role            as enum ('explorer', 'tour_guide', 'admin');
create type employment_type      as enum ('part_time', 'full_time');
create type verification_status as enum ('pending', 'verified', 'rejected');
create type travel_style         as enum ('solo', 'group', 'family', 'couple');
create type booking_status       as enum ('pending', 'confirmed', 'completed', 'cancelled');
create type payment_status       as enum ('unpaid', 'paid', 'refunded');

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- 2.1 profiles — extends auth.users
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        user_role not null,
  full_name   text,
  avatar_url  text,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Extends auth.users with platform role and basic profile info.';

-- 2.2 tour_guides — TG-specific data
create table public.tour_guides (
  id                  uuid primary key references public.profiles(id) on delete cascade,
  ic_number_encrypted bytea,                       -- PDPA: encrypted at rest, see helper functions below
  age                 int check (age >= 18 and age <= 100),
  tg_license_number   text not null unique,
  badge_languages      text[] not null default '{}',
  employment_type      employment_type not null default 'part_time',
  target_markets        text[] not null default '{}',
  bio                 text,
  verification_status verification_status not null default 'pending',
  average_rating      decimal(3,2) not null default 0,
  total_reviews       int not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.tour_guides is 'Tour guide specific data. ic_number is stored encrypted for PDPA compliance.';

-- 2.3 explorers — traveler-specific data
create table public.explorers (
  id                 uuid primary key references public.profiles(id) on delete cascade,
  age                int check (age >= 0 and age <= 120),
  country            text,
  travel_style       travel_style,
  planned_visit_date date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- 2.4 tour_packages
create table public.tour_packages (
  id                 uuid primary key default uuid_generate_v4(),
  tg_id              uuid not null references public.tour_guides(id) on delete cascade,
  title              text not null,
  description        text,
  location           text not null,
  base_price_rmy     decimal(10,2) not null check (base_price_rmy >= 0),
  duration_hours     int not null check (duration_hours > 0),
  max_group_size     int not null check (max_group_size > 0),
  itinerary_summary  jsonb not null default '[]',
  cover_image_url    text,
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- 2.5 bookings
create table public.bookings (
  id                       uuid primary key default uuid_generate_v4(),
  package_id               uuid not null references public.tour_packages(id) on delete restrict,
  explorer_id              uuid not null references public.explorers(id) on delete restrict,
  tg_id                    uuid not null references public.tour_guides(id) on delete restrict,
  booking_date             date not null,
  num_pax                  int not null check (num_pax > 0),
  total_price_rmy          decimal(10,2) not null check (total_price_rmy >= 0),
  platform_commission_rmy  decimal(10,2) not null default 0,
  tg_payout_rmy            decimal(10,2) not null default 0,
  status                   booking_status not null default 'pending',
  payment_status           payment_status not null default 'unpaid',
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- 2.6 reviews
create table public.reviews (
  id          uuid primary key default uuid_generate_v4(),
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  comment     text,
  created_at  timestamptz not null default now(),
  -- one review per reviewer per booking
  unique (booking_id, reviewer_id)
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES (Section 7: booking_date, tg_id, location)
-- ----------------------------------------------------------------------------
create index idx_bookings_booking_date   on public.bookings (booking_date);
create index idx_bookings_tg_id          on public.bookings (tg_id);
create index idx_bookings_explorer_id    on public.bookings (explorer_id);
create index idx_bookings_package_id     on public.bookings (package_id);
create index idx_tour_packages_tg_id     on public.tour_packages (tg_id);
create index idx_tour_packages_location  on public.tour_packages (location);
create index idx_tour_packages_is_active on public.tour_packages (is_active);
create index idx_tour_guides_verification on public.tour_guides (verification_status);
create index idx_reviews_reviewee        on public.reviews (reviewee_id);
create index idx_reviews_booking         on public.reviews (booking_id);

-- ----------------------------------------------------------------------------
-- 4. UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at      before update on public.profiles      for each row execute function public.set_updated_at();
create trigger trg_tour_guides_updated_at   before update on public.tour_guides   for each row execute function public.set_updated_at();
create trigger trg_explorers_updated_at     before update on public.explorers     for each row execute function public.set_updated_at();
create trigger trg_tour_packages_updated_at before update on public.tour_packages for each row execute function public.set_updated_at();
create trigger trg_bookings_updated_at      before update on public.bookings      for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PDPA: IC NUMBER ENCRYPTION HELPERS
--    Encryption key should be set via Supabase Vault / project secrets, not
--    hardcoded. This uses pgcrypto's symmetric encryption as a baseline;
--    for production, prefer Supabase Vault-managed keys.
-- ----------------------------------------------------------------------------
create or replace function public.encrypt_ic_number(ic_plain text, key text)
returns bytea
language sql
immutable
as $$
  select extensions.pgp_sym_encrypt(ic_plain, key);
$$;

create or replace function public.decrypt_ic_number(ic_cipher bytea, key text)
returns text
language sql
immutable
as $$
  select extensions.pgp_sym_decrypt(ic_cipher, key);
$$;

-- ----------------------------------------------------------------------------
-- 6. HELPER FUNCTIONS FOR RLS
-- ----------------------------------------------------------------------------

-- Returns the role of the currently authenticated user
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

alter table public.profiles      enable row level security;
alter table public.tour_guides   enable row level security;
alter table public.explorers     enable row level security;
alter table public.tour_packages enable row level security;
alter table public.bookings      enable row level security;
alter table public.reviews       enable row level security;

-- ===== profiles =====
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ===== tour_guides =====
-- Public can view verified guides (needed for discovery pages); owner and admin
-- can view regardless of verification status.
create policy "tour_guides_select_public_verified_or_own_or_admin"
  on public.tour_guides for select
  using (
    verification_status = 'verified'
    or id = auth.uid()
    or public.is_admin()
  );

create policy "tour_guides_insert_own"
  on public.tour_guides for insert
  with check (id = auth.uid() and public.current_user_role() = 'tour_guide');

create policy "tour_guides_update_own_or_admin"
  on public.tour_guides for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ===== explorers =====
create policy "explorers_select_own_or_admin"
  on public.explorers for select
  using (id = auth.uid() or public.is_admin());

create policy "explorers_insert_own"
  on public.explorers for insert
  with check (id = auth.uid() and public.current_user_role() = 'explorer');

create policy "explorers_update_own_or_admin"
  on public.explorers for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ===== tour_packages =====
-- Public can see active packages (discovery). TG owner sees/manages all of
-- their own packages (active or not). Admin sees everything.
create policy "tour_packages_select_active_or_own_or_admin"
  on public.tour_packages for select
  using (
    is_active = true
    or tg_id = auth.uid()
    or public.is_admin()
  );

create policy "tour_packages_insert_own_tg"
  on public.tour_packages for insert
  with check (tg_id = auth.uid() and public.current_user_role() = 'tour_guide');

create policy "tour_packages_update_own_or_admin"
  on public.tour_packages for update
  using (tg_id = auth.uid() or public.is_admin())
  with check (tg_id = auth.uid() or public.is_admin());

create policy "tour_packages_delete_own_or_admin"
  on public.tour_packages for delete
  using (tg_id = auth.uid() or public.is_admin());

-- ===== bookings =====
-- Explorers can only read their own bookings; TGs can only read bookings for
-- their own packages; admin sees all (Section 7 requirement).
create policy "bookings_select_own_explorer_or_own_tg_or_admin"
  on public.bookings for select
  using (
    explorer_id = auth.uid()
    or tg_id = auth.uid()
    or public.is_admin()
  );

create policy "bookings_insert_own_explorer"
  on public.bookings for insert
  with check (explorer_id = auth.uid() and public.current_user_role() = 'explorer');

-- Explorers may only update their own bookings to cancel while pending;
-- TGs may update status/payment fields on bookings for their own packages;
-- admin can update anything. Fine-grained field control is best enforced in
-- application/API layer in addition to this row-level check.
create policy "bookings_update_own_tg_or_own_explorer_or_admin"
  on public.bookings for update
  using (
    tg_id = auth.uid()
    or explorer_id = auth.uid()
    or public.is_admin()
  )
  with check (
    tg_id = auth.uid()
    or explorer_id = auth.uid()
    or public.is_admin()
  );

-- ===== reviews =====
-- Reviews are publicly readable (shown on package/guide pages). Insert is
-- restricted to a participant (explorer or TG) of a completed booking.
create policy "reviews_select_public"
  on public.reviews for select
  using (true);

create policy "reviews_insert_participant_of_completed_booking"
  on public.reviews for insert
  with check (
    reviewer_id = auth.uid()
    and exists (
      select 1
      from public.bookings b
      where b.id = booking_id
        and b.status = 'completed'
        and (b.explorer_id = auth.uid() or b.tg_id = auth.uid())
    )
  );

create policy "reviews_delete_admin_only"
  on public.reviews for delete
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 8. NOTES
-- ----------------------------------------------------------------------------
-- * ic_number is stored as ic_number_encrypted (bytea) rather than plain text,
--   using pgcrypto's pgp_sym_encrypt/pgp_sym_decrypt. The encryption key must
--   be supplied by the application at insert/select time (e.g. pulled from
--   Supabase Vault or a server-side secret) — it is never hardcoded in SQL.
-- * Row Level Security is enabled on every table per Section 7. Service-role
--   calls from trusted backend code (e.g. Edge Functions) bypass RLS by
--   design in Supabase, so sensitive writes (commission calculation, payout
--   approval) should be done via a service role from server-side code, not
--   directly from the client.
-- * Consider adding a trigger on auth.users insert to auto-create a stub
--   profiles row, depending on your onboarding flow (role selection happens
--   client-side per Section 5.2, so this is optional and omitted here to
--   avoid assuming the role before the user picks one).
