-- Locked profile details. Run after 033. Safe to run more than once.
--
--   1. People change their own email (through Supabase Auth, with a
--      confirmation link) and phone number. Every other profile detail is
--      fixed once sign-up is done: name, guide licence and languages, agency
--      name and bio, explorer travel details. Support changes them on request
--      (support@beyondtropics.asia), as an administrator or from the dashboard.
--      Still open to the owner: phone, profile photo, and the explorer's
--      Muslim-friendly trip setting. Role, status and approval stay protected
--      by the triggers from migrations 016 and 017.
--   2. The sign-up functions refuse to run a second time, so they cannot be
--      used to rewrite details (or switch role) after sign-up.
--
-- To undo: drop trigger trg_profiles_lock_details on public.profiles; (and the same on
--   explorers, tour_guides, agencies); drop function public.lock_profile_details();
--   then re-run the sign-up functions from 002_onboarding_rpc.sql.

-- 1. Locked profile details ----------------------------------------------------------------
-- Rejects a change by the signed-in person to any column not named in the
-- trigger's arguments. Administrators, the sign-up functions, the dashboard
-- and the service role do not run as anon or authenticated and are not affected.
create or replace function public.lock_profile_details()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_new jsonb := to_jsonb(new);
  v_old jsonb := to_jsonb(old);
  v_column text;
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;
  foreach v_column in array tg_argv loop
    v_new := v_new - v_column;
    v_old := v_old - v_column;
  end loop;
  if v_new is distinct from v_old then
    raise exception 'To change these details, email support@beyondtropics.asia'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.lock_profile_details() from public, anon, authenticated;

-- Phone and photo stay with the owner. Role and account status are checked by
-- trg_profiles_protect_privileged_columns.
drop trigger if exists trg_profiles_lock_details on public.profiles;
create trigger trg_profiles_lock_details
  before update on public.profiles
  for each row execute function public.lock_profile_details(
    'phone', 'avatar_url', 'avatar_path', 'updated_at',
    'role', 'account_status', 'status_reason', 'status_updated_at'
  );

-- The Muslim-friendly trip setting in Settings stays with the guest.
drop trigger if exists trg_explorers_lock_details on public.explorers;
create trigger trg_explorers_lock_details
  before update on public.explorers
  for each row execute function public.lock_profile_details('muslim_friendly', 'updated_at');

-- Verification and ratings are checked by trg_tour_guides_protect_approval.
drop trigger if exists trg_tour_guides_lock_details on public.tour_guides;
create trigger trg_tour_guides_lock_details
  before update on public.tour_guides
  for each row execute function public.lock_profile_details(
    'updated_at', 'verification_status', 'average_rating', 'total_reviews'
  );

-- Approval is checked by trg_agencies_protect_approval.
drop trigger if exists trg_agencies_lock_details on public.agencies;
create trigger trg_agencies_lock_details
  before update on public.agencies
  for each row execute function public.lock_profile_details(
    'updated_at', 'application_status', 'verification_status'
  );

-- 2. Sign-up runs once -----------------------------------------------------------------
create or replace function public.complete_explorer_onboarding(p_full_name text, p_phone text, p_age integer, p_country text, p_travel_style travel_style, p_planned_visit_date date, p_search_destinations text[] DEFAULT '{}'::text[], p_group_age_range text DEFAULT NULL::text, p_group_type text DEFAULT 'individual'::text, p_dietary_requirements text DEFAULT NULL::text, p_special_requirements text DEFAULT NULL::text, p_budget_per_person_rmy numeric DEFAULT NULL::numeric, p_num_pax smallint DEFAULT 1)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if exists (select 1 from public.explorers where id = v_uid) then
    raise exception 'Your profile is already set up. To change your details, email support@beyondtropics.asia' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = v_uid and role is not null and role <> 'explorer') then
    raise exception 'Account role cannot be changed after selection' using errcode = '42501';
  end if;
  if p_group_type not in ('individual', 'group') then raise exception 'Invalid group type'; end if;
  if p_num_pax < 1 or p_num_pax > 100 then raise exception 'Guest count must be between 1 and 100'; end if;

  update public.profiles
  set role = 'explorer', full_name = p_full_name, phone = p_phone, updated_at = now()
  where id = v_uid;

  insert into public.explorers (
    id, age, country, travel_style, planned_visit_date, search_destinations,
    group_age_range, group_type, dietary_requirements, special_requirements,
    budget_per_person_rmy, num_pax
  ) values (
    v_uid, p_age, p_country, p_travel_style, p_planned_visit_date,
    coalesce(p_search_destinations, '{}'), p_group_age_range, p_group_type,
    p_dietary_requirements, p_special_requirements, p_budget_per_person_rmy,
    p_num_pax
  );
end;
$function$;

create or replace function public.complete_tour_guide_onboarding(p_full_name text, p_phone text, p_ic_number text, p_age integer, p_tg_license_number text, p_badge_languages text[], p_employment_type employment_type, p_target_markets text[], p_bio text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_key text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if exists (select 1 from public.tour_guides where id = v_uid) then
    raise exception 'Your profile is already set up. To change your details, email support@beyondtropics.asia' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = v_uid and role is not null and role <> 'tour_guide') then
    raise exception 'Account role cannot be changed after selection' using errcode = '42501';
  end if;

  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'ic_encryption_key';

  if v_key is null then
    raise exception 'IC encryption key is not configured in Vault';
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
  );
end;
$function$;
