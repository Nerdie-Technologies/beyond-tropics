-- Only administrators may change a profile's role or account status.
-- People still choose explorer, tour_guide or agency once, when they sign up.
--
-- Not affected: the onboarding functions, the Supabase dashboard and the
-- service role, which do not run as the signed-in user's database role.
--
-- To undo: drop trigger trg_profiles_protect_privileged_columns on public.profiles;
--          drop function public.protect_profile_privileged_columns();

create or replace function public.protect_profile_privileged_columns()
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
    if new.role::text not in ('explorer', 'tour_guide', 'agency') then
      raise exception 'This role cannot be chosen' using errcode = '42501';
    end if;
    if new.account_status is distinct from 'active' then
      raise exception 'Only administrators can set account status' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Account role cannot be changed after selection' using errcode = '42501';
  end if;
  if new.account_status is distinct from old.account_status
    or new.status_reason is distinct from old.status_reason
    or new.status_updated_at is distinct from old.status_updated_at
  then
    raise exception 'Only administrators can change account status' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_profile_privileged_columns() from public, anon, authenticated;

drop trigger if exists trg_profiles_protect_privileged_columns on public.profiles;
create trigger trg_profiles_protect_privileged_columns
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();
