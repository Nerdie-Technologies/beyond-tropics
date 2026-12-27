-- Keep complete guide records private to their owner and admins. Public
-- discovery reads only the explicit safe projection below.
create or replace view public.tour_guide_public_details as
select
  p.id,
  p.full_name,
  p.avatar_url,
  tg.average_rating,
  tg.total_reviews,
  tg.badge_languages
from public.profiles p
join public.tour_guides tg on tg.id = p.id
where tg.verification_status = 'verified';

grant select on public.tour_guide_public_details to anon, authenticated;

drop policy if exists "tour_guides_select_public_verified_or_own_or_admin" on public.tour_guides;
drop policy if exists "tour_guides_select_own_or_admin" on public.tour_guides;
create policy "tour_guides_select_own_or_admin"
  on public.tour_guides for select
  using (id = auth.uid() or public.is_admin());
