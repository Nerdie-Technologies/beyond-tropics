-- ============================================================================
-- Public-safe projection of verified tour guides' profile info.
--
-- Why this exists: the Explorer Discovery page (Section 5.3) needs to show
-- each package's guide name publicly, but `profiles` RLS only allows a user
-- to read their own row (see profiles_select_own_or_admin in
-- 001_initial_schema.sql). Joining straight to `profiles` from a public page
-- would either return nothing (RLS blocks it) or, if we loosened that
-- policy, would also expose `phone` to the public — which we don't want.
--
-- This view exposes only the columns that are safe to show anyone, for
-- guides who have actually passed verification. It intentionally omits
-- `phone`. Views are evaluated with the privileges of their owner (the
-- migration role) rather than the caller, so this bypasses profiles' RLS
-- for exactly these three columns, for exactly these rows.
-- ============================================================================

create view public.tour_guide_public_profiles as
select p.id, p.full_name, p.avatar_url
from public.profiles p
join public.tour_guides tg on tg.id = p.id
where tg.verification_status = 'verified';

grant select on public.tour_guide_public_profiles to anon, authenticated;
