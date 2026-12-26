-- ============================================================================
-- Onboarding RPC functions
-- Each function runs as a single transaction so a profile update and the
-- role-specific insert (tour_guides / explorers) can never be left half-done.
-- Both are SECURITY DEFINER so they can write ic_number_encrypted (which has
-- no direct insert policy for clients) while still checking auth.uid().
-- ============================================================================

-- Set this once per project, e.g.:
--   alter database postgres set app.settings.ic_encryption_key = '<your-secret>';
-- In production, prefer pulling this from Supabase Vault instead of a GUC.

create or replace function public.complete_tour_guide_onboarding(
  p_full_name          text,
  p_phone              text,
  p_ic_number          text,
  p_age                int,
  p_tg_license_number  text,
  p_badge_languages    text[],
  p_employment_type    employment_type,
  p_target_markets     text[],
  p_bio                text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_key text := current_setting('app.settings.ic_encryption_key', true);
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if v_key is null then
    raise exception 'IC encryption key is not configured';
  end if;

  update public.profiles
  set role = 'tour_guide',
      full_name = p_full_name,
      phone = p_phone
  where id = v_uid;

  insert into public.tour_guides (
    id, ic_number_encrypted, age, tg_license_number,
    badge_languages, employment_type, target_markets, bio,
    verification_status
  )
  values (
    v_uid,
    public.encrypt_ic_number(p_ic_number, v_key),
    p_age,
    p_tg_license_number,
    p_badge_languages,
    p_employment_type,
    p_target_markets,
    p_bio,
    'pending'
  )
  on conflict (id) do update set
    ic_number_encrypted = excluded.ic_number_encrypted,
    age = excluded.age,
    tg_license_number = excluded.tg_license_number,
    badge_languages = excluded.badge_languages,
    employment_type = excluded.employment_type,
    target_markets = excluded.target_markets,
    bio = excluded.bio;
end;
$$;

create or replace function public.complete_explorer_onboarding(
  p_full_name          text,
  p_phone              text,
  p_age                int,
  p_country            text,
  p_travel_style       travel_style,
  p_planned_visit_date date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles
  set role = 'explorer',
      full_name = p_full_name,
      phone = p_phone
  where id = v_uid;

  insert into public.explorers (id, age, country, travel_style, planned_visit_date)
  values (v_uid, p_age, p_country, p_travel_style, p_planned_visit_date)
  on conflict (id) do update set
    age = excluded.age,
    country = excluded.country,
    travel_style = excluded.travel_style,
    planned_visit_date = excluded.planned_visit_date;
end;
$$;

-- Clients call these through supabase.rpc(...), not direct table inserts,
-- so grant execute to the authenticated role:
grant execute on function public.complete_tour_guide_onboarding to authenticated;
grant execute on function public.complete_explorer_onboarding to authenticated;
