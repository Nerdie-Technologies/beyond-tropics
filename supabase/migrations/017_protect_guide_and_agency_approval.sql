-- Only administrators may verify guides, approve agencies or change ratings.
-- Run 016_protect_profile_role_and_status.sql first: these rules trust admins.
--
-- A guide who changes their licence number goes back to "pending", because the
-- check was made against the old licence. This includes the onboarding form.
--
-- Not affected: the admin page, the Supabase dashboard and the service role.
--
-- To undo: drop trigger trg_tour_guides_protect_approval on public.tour_guides;
--          drop trigger trg_agencies_protect_approval on public.agencies;
--          drop function public.protect_tour_guide_approval();
--          drop function public.protect_agency_approval();

create or replace function public.protect_tour_guide_approval()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.verification_status::text <> 'pending' or new.average_rating <> 0 or new.total_reviews <> 0 then
        raise exception 'Only administrators can verify guides or set ratings' using errcode = '42501';
      end if;
    elsif new.verification_status is distinct from old.verification_status
      or new.average_rating is distinct from old.average_rating
      or new.total_reviews is distinct from old.total_reviews
    then
      raise exception 'Only administrators can verify guides or set ratings' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'UPDATE'
    and auth.uid() = new.id
    and new.tg_license_number is distinct from old.tg_license_number
  then
    new.verification_status := 'pending';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_tour_guide_approval() from public, anon, authenticated;

drop trigger if exists trg_tour_guides_protect_approval on public.tour_guides;
create trigger trg_tour_guides_protect_approval
  before insert or update on public.tour_guides
  for each row execute function public.protect_tour_guide_approval();

create or replace function public.protect_agency_approval()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.application_status <> 'pending' or new.verification_status::text <> 'pending' then
      raise exception 'Only administrators can approve agencies' using errcode = '42501';
    end if;
  elsif new.application_status is distinct from old.application_status
    or new.verification_status is distinct from old.verification_status
  then
    raise exception 'Only administrators can approve agencies' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_agency_approval() from public, anon, authenticated;

drop trigger if exists trg_agencies_protect_approval on public.agencies;
create trigger trg_agencies_protect_approval
  before insert or update on public.agencies
  for each row execute function public.protect_agency_approval();
