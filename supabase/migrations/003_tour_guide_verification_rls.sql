-- Tour guide verification hardening.
-- Verification status is platform-controlled and must not be directly writable
-- by tour guide or admin browser sessions.

create or replace function public.set_tour_guide_verification_status(
  p_guide_id uuid,
  p_status verification_status
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change tour guide verification status';
  end if;

  if p_status not in ('verified', 'rejected') then
    raise exception 'Status must be verified or rejected';
  end if;

  update public.tour_guides
  set verification_status = p_status,
      updated_at = now()
  where id = p_guide_id;

  if not found then
    raise exception 'Tour guide not found';
  end if;
end;
$$;

revoke all on function public.set_tour_guide_verification_status(uuid, verification_status) from public;
grant execute on function public.set_tour_guide_verification_status(uuid, verification_status) to authenticated;

-- Tour guides may update their normal profile fields, but verification status
-- is not included in their column-level UPDATE grant.
drop policy if exists "tour_guides_update_own_or_admin" on public.tour_guides;
create policy "tour_guides_update_own_or_admin"
  on public.tour_guides for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

revoke update on public.tour_guides from authenticated;
grant update (
  age,
  tg_license_number,
  badge_languages,
  employment_type,
  target_markets,
  bio,
  updated_at
) on public.tour_guides to authenticated;
