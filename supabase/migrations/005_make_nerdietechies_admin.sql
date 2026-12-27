-- Promote the account with this email to the admin role.
-- Run this migration in the Supabase project where the account already exists.

update public.profiles
set role = 'admin',
    updated_at = now()
from auth.users
where profiles.id = auth.users.id
  and lower(auth.users.email) = lower('nerdietechies@gmail.com');
