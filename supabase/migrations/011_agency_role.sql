-- Add the agency account type before migrations that reference the enum value.
alter type public.user_role add value if not exists 'agency';
