-- Promote an existing Beyond Tropics account to tour_guide.
-- Run through Supabase migrations/CLI so public-table RLS is bypassed.

update public.profiles
set role = 'tour_guide',
    updated_at = now()
where id = '0fefe1d6-83a3-48e8-9f61-a89b8da18626';

insert into public.tour_guides (
  id,
  tg_license_number,
  badge_languages,
  employment_type,
  target_markets,
  bio,
  verification_status,
  average_rating,
  total_reviews
)
values (
  '0fefe1d6-83a3-48e8-9f61-a89b8da18626',
  'TG-0fefe1d6',
  array['English', 'Bahasa Malaysia'],
  'full_time',
  array['Domestic', 'International'],
  'Verified Beyond Tropics tour guide.',
  'verified',
  4.80,
  0
)
on conflict (id) do update set
  tg_license_number = excluded.tg_license_number,
  badge_languages = excluded.badge_languages,
  employment_type = excluded.employment_type,
  target_markets = excluded.target_markets,
  bio = excluded.bio,
  verification_status = 'verified',
  updated_at = now();
