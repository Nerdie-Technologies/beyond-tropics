-- Local business directory: categories, business listings, a Featured spot
-- with start and end dates (so it can be sold later), and admin-run adverts.
-- Only administrators add or change anything here. Visitors read what is
-- published. Safe to run more than once. Changes no existing table.
--
-- Other features (reviews, spotlights) should point at public.businesses(id).
-- The slug is the stable public address: /directory/<slug>.

-- 1. Categories ------------------------------------------------------------------------
create table if not exists public.business_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(name) between 2 and 60),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.business_categories (slug, name, position) values
  ('food-and-drink', 'Food and drink', 10),
  ('stays', 'Places to stay', 20),
  ('crafts-and-shopping', 'Crafts and shopping', 30),
  ('activities', 'Activities and experiences', 40),
  ('wellness', 'Wellness and spa', 50),
  ('transport', 'Transport and rentals', 60),
  ('services', 'Local services', 70)
on conflict (slug) do nothing;

-- 2. Businesses ------------------------------------------------------------------------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name text not null check (length(name) between 2 and 100),
  category_id uuid references public.business_categories(id) on delete set null,
  tagline text not null default '' check (length(tagline) <= 140),
  description text not null default '' check (length(description) <= 4000),
  -- Malaysian state or federal territory, matching tour package locations.
  location text not null check (length(location) between 2 and 60),
  area text not null default '' check (length(area) <= 80),
  address text not null default '' check (length(address) <= 300),
  phone text not null default '' check (length(phone) <= 40),
  whatsapp text not null default '' check (length(whatsapp) <= 40),
  email text not null default '' check (length(email) <= 120),
  website text not null default '' check (website = '' or website ~* '^https?://'),
  instagram text not null default '' check (length(instagram) <= 60),
  opening_hours text not null default '' check (length(opening_hours) <= 300),
  price_level smallint check (price_level between 1 and 4),
  muslim_friendly boolean not null default false,
  -- Paths in the business-photos bucket.
  logo_path text,
  cover_path text,
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  is_published boolean not null default false,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists businesses_category_idx on public.businesses (category_id);
create index if not exists businesses_published_idx on public.businesses (is_published, created_at desc);

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

-- 3. Featured businesses ---------------------------------------------------------------
-- One row per featured spot. Start and end dates let the spot be sold for a
-- period later on. The note (for example who paid and how much) is for
-- administrators only.
create table if not exists public.featured_businesses (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  starts_on date not null default ((now() at time zone 'Asia/Kuala_Lumpur')::date),
  -- Last day it is shown; empty means until an administrator removes it.
  ends_on date,
  position integer not null default 0,
  note text not null default '' check (length(note) <= 300),
  featured_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

-- 4. Adverts ---------------------------------------------------------------------------
-- Placements: the banner at the top of the directory, a card among the
-- directory results, and a card on each business page.
create table if not exists public.directory_ads (
  id uuid primary key default gen_random_uuid(),
  placement text not null check (placement in ('directory_banner', 'directory_feed', 'business_page')),
  title text not null check (length(title) between 2 and 80),
  body text not null default '' check (length(body) <= 200),
  cta_label text not null default 'Learn more' check (length(cta_label) between 2 and 30),
  -- Either a business in the directory or an outside address.
  business_id uuid references public.businesses(id) on delete cascade,
  link_url text not null default '' check (link_url = '' or link_url ~* '^https://'),
  image_path text,
  starts_on date not null default ((now() at time zone 'Asia/Kuala_Lumpur')::date),
  ends_on date,
  is_active boolean not null default true,
  position integer not null default 0,
  -- Who the advert is for and any deal, for administrators only.
  advertiser text not null default '' check (length(advertiser) <= 120),
  note text not null default '' check (length(note) <= 300),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  check (business_id is not null or link_url <> '')
);

create index if not exists directory_ads_placement_idx on public.directory_ads (placement, position);

drop trigger if exists trg_directory_ads_updated_at on public.directory_ads;
create trigger trg_directory_ads_updated_at before update on public.directory_ads
  for each row execute function public.set_updated_at();

-- 5. Who can read and write ----------------------------------------------------------------
alter table public.business_categories enable row level security;
alter table public.businesses enable row level security;
alter table public.featured_businesses enable row level security;
alter table public.directory_ads enable row level security;

revoke all on public.business_categories, public.businesses, public.featured_businesses, public.directory_ads from anon, authenticated;

-- Categories: everyone reads, administrators write.
grant select on public.business_categories to anon, authenticated;
grant insert (slug, name, position), update (slug, name, position), delete on public.business_categories to authenticated;
drop policy if exists business_categories_read on public.business_categories;
create policy business_categories_read on public.business_categories for select to anon, authenticated using (true);
drop policy if exists business_categories_admin on public.business_categories;
create policy business_categories_admin on public.business_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Businesses: visitors read published listings, but not who added them.
grant select (id, slug, name, category_id, tagline, description, location, area, address, phone, whatsapp, email, website, instagram, opening_hours, price_level, muslim_friendly, logo_path, cover_path, photos, is_published, created_at, updated_at)
  on public.businesses to anon, authenticated;
grant insert (slug, name, category_id, tagline, description, location, area, address, phone, whatsapp, email, website, instagram, opening_hours, price_level, muslim_friendly, logo_path, cover_path, photos, is_published),
  update (slug, name, category_id, tagline, description, location, area, address, phone, whatsapp, email, website, instagram, opening_hours, price_level, muslim_friendly, logo_path, cover_path, photos, is_published),
  delete on public.businesses to authenticated;
drop policy if exists businesses_read on public.businesses;
create policy businesses_read on public.businesses for select to anon, authenticated
  using (is_published or public.is_admin());
drop policy if exists businesses_admin_write on public.businesses;
create policy businesses_admin_write on public.businesses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Featured: visitors learn only which listings are featured today and in
-- what order, not the dates, the note or who chose them. As with
-- featured_packages, the site reads this without a session; signed-in
-- accounts other than administrators see nothing.
grant select (business_id, position, created_at) on public.featured_businesses to anon;
grant select, insert (business_id, starts_on, ends_on, position, note), update (starts_on, ends_on, position, note), delete
  on public.featured_businesses to authenticated;
drop policy if exists featured_businesses_read on public.featured_businesses;
create policy featured_businesses_read on public.featured_businesses for select to anon
  using (
    starts_on <= (now() at time zone 'Asia/Kuala_Lumpur')::date
    and (ends_on is null or ends_on >= (now() at time zone 'Asia/Kuala_Lumpur')::date)
    and exists (select 1 from public.businesses b where b.id = business_id and b.is_published)
  );
drop policy if exists featured_businesses_admin on public.featured_businesses;
create policy featured_businesses_admin on public.featured_businesses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Adverts: visitors read running adverts, without the advertiser or note.
-- Read without a session, like Featured.
grant select (id, placement, title, body, cta_label, business_id, link_url, image_path, position)
  on public.directory_ads to anon;
grant select, insert (placement, title, body, cta_label, business_id, link_url, image_path, starts_on, ends_on, is_active, position, advertiser, note),
  update (placement, title, body, cta_label, business_id, link_url, image_path, starts_on, ends_on, is_active, position, advertiser, note),
  delete on public.directory_ads to authenticated;
drop policy if exists directory_ads_read on public.directory_ads;
create policy directory_ads_read on public.directory_ads for select to anon
  using (
    is_active
    and starts_on <= (now() at time zone 'Asia/Kuala_Lumpur')::date
    and (ends_on is null or ends_on >= (now() at time zone 'Asia/Kuala_Lumpur')::date)
    and (business_id is null or exists (select 1 from public.businesses b where b.id = business_id and b.is_published))
  );
drop policy if exists directory_ads_admin on public.directory_ads;
create policy directory_ads_admin on public.directory_ads for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- The same account gate as every other table.
do $$
declare
  t text;
begin
  foreach t in array array['business_categories', 'businesses', 'featured_businesses', 'directory_ads'] loop
    execute format('drop policy if exists account_status_gate on public.%I', t);
    execute format('create policy account_status_gate on public.%I as restrictive for all to authenticated using (public.is_admin() or public.is_account_active()) with check (public.is_admin() or public.is_account_active())', t);
  end loop;
end;
$$;

-- 6. Photos ----------------------------------------------------------------------------
-- Logos, covers, gallery photos and advert images. Anyone can open them by
-- their address; only administrators upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('business-photos', 'business-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists business_photos_admin_read on storage.objects;
create policy business_photos_admin_read on storage.objects for select to authenticated using (
  bucket_id = 'business-photos' and public.is_admin()
);
drop policy if exists business_photos_admin_insert on storage.objects;
create policy business_photos_admin_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'business-photos' and public.is_admin()
);
drop policy if exists business_photos_admin_delete on storage.objects;
create policy business_photos_admin_delete on storage.objects for delete to authenticated using (
  bucket_id = 'business-photos' and public.is_admin()
);
