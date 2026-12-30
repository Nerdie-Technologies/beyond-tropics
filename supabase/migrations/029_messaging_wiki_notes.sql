-- Advanced messaging, the travel wiki and private guide notes. Run after 028.
-- Safe to run more than once. Adds columns to conversations and messages,
-- new tables, functions and three private storage buckets. It changes no
-- stored message: every existing message stays a text message.
--
--   1. Messages: replies, voice notes, files, photos and cloud links
--   2. Read receipts
--   3. Emoji reactions
--   4. Pausing a chat after the trip, and opening it again on a new booking
--   5. Status updates that last 24 hours
--   6. The travel wiki (general, and for tour guides only)
--   7. Private guide notes, saved links and their files

-- 0. Helpers ---------------------------------------------------------------------------
-- The conversations table was first made outside these migrations; the new
-- columns below assume the shape it has on the live project.

-- Whether the chat accepts new messages, reactions and files.
alter table public.conversations
  add column if not exists closed_at timestamptz,
  add column if not exists closed_by uuid references public.profiles(id) on delete set null,
  add column if not exists close_reason text,
  add column if not exists reopened_at timestamptz,
  add column if not exists reopened_for_booking_id uuid references public.bookings(id) on delete set null;

alter table public.conversations drop constraint if exists conversations_close_reason_check;
alter table public.conversations add constraint conversations_close_reason_check
  check (close_reason is null or close_reason in ('trip_completed', 'trip_cancelled', 'host', 'admin'));

create or replace function public.is_conversation_open(p_conversation_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.conversations where id = p_conversation_id and closed_at is null);
$$;

-- An active member of an open chat. Everything people add to a chat checks this.
create or replace function public.can_post_in_conversation(p_conversation_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
    and public.is_account_active()
    and public.is_conversation_participant(p_conversation_id, auth.uid())
    and public.is_conversation_open(p_conversation_id);
$$;

-- Whether two accounts are members of at least one chat together.
create or replace function public.shares_conversation(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p_a is not null and p_b is not null and (p_a = p_b or exists (
    select 1 from public.conversation_participants x
    join public.conversation_participants y on y.conversation_id = x.conversation_id
    where x.user_id = p_a and y.user_id = p_b
  ));
$$;

-- The name to show for an account: an agency's business name, else the person's name.
create or replace function public.account_display_name(p_user_id uuid)
returns text
language sql stable security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    nullif(trim(a.agency_name), ''),
    nullif(trim(p.full_name), ''),
    case p.role when 'tour_guide' then 'Tour guide' when 'agency' then 'Agency' when 'admin' then 'Beyond Tropics' else 'Guest' end
  )
  from public.profiles p left join public.agencies a on a.id = p.id
  where p.id = p_user_id;
$$;

-- 1. Messages ---------------------------------------------------------------------------
alter table public.messages
  add column if not exists kind text not null default 'text',
  add column if not exists reply_to_id uuid references public.messages(id) on delete set null,
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists attachment_type text,
  add column if not exists attachment_size integer,
  add column if not exists duration_ms integer,
  add column if not exists link_url text;

alter table public.messages alter column body set default '';

-- Text messages still need words; a voice note, file, photo or cloud link may
-- come without any.
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check check (
  char_length(body) <= 4000 and (kind <> 'text' or char_length(trim(both from body)) >= 1)
);
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text', 'voice', 'file', 'image', 'cloud'));
alter table public.messages drop constraint if exists messages_attachment_check;
alter table public.messages add constraint messages_attachment_check check (
  case
    when kind in ('voice', 'file', 'image') then
      attachment_path is not null
      and attachment_path ~ ('^' || conversation_id::text || '/' || sender_id::text || '/[a-z0-9-]+\.[a-z0-9]{1,8}$')
      and char_length(coalesce(attachment_name, '')) between 1 and 200
      and char_length(coalesce(attachment_type, '')) between 3 and 120
      and attachment_size between 1 and 20971520
      and link_url is null
    when kind = 'cloud' then
      attachment_path is null and link_url ~ '^https://[^\s]+$' and char_length(link_url) <= 1000
      and char_length(coalesce(attachment_name, '')) <= 200
    else attachment_path is null and link_url is null
  end
);
alter table public.messages drop constraint if exists messages_duration_check;
alter table public.messages add constraint messages_duration_check check (
  duration_ms is null or (kind = 'voice' and duration_ms between 0 and 600000)
);

create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at);
create index if not exists idx_messages_reply_to on public.messages (reply_to_id) where reply_to_id is not null;

-- A reply must quote a message from the same chat.
create or replace function public.check_message_reply()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if new.reply_to_id is not null and not exists (
    select 1 from public.messages where id = new.reply_to_id and conversation_id = new.conversation_id
  ) then
    raise exception 'You can only reply to a message in this chat';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_messages_check_reply on public.messages;
create trigger trg_messages_check_reply before insert or update of reply_to_id on public.messages
  for each row execute function public.check_message_reply();

-- Members of an open chat can write; a paused chat is read-only.
drop policy if exists messages_insert_members on public.messages;
create policy messages_insert_members on public.messages for insert to authenticated with check (
  sender_id = auth.uid() and public.can_post_in_conversation(conversation_id)
);

-- Files sent in chats. Private: each one opens through a short-lived signed
-- address, for members of the chat only. Path: <chat id>/<sender id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('chat-attachments', 'chat-attachments', false, 20971520, array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
    'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav', 'audio/x-m4a',
    'video/mp4', 'video/quicktime', 'video/webm',
    'application/pdf', 'text/plain', 'text/csv',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip'
  ])
on conflict (id) do nothing;

-- Reads the chat id from a stored file's path without failing on odd names.
create or replace function public.chat_file_conversation(p_name text)
returns uuid
language sql immutable
set search_path = public, pg_temp
as $$
  select case when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
    then split_part(p_name, '/', 1)::uuid end;
$$;

drop policy if exists chat_attachments_read on storage.objects;
create policy chat_attachments_read on storage.objects for select to authenticated using (
  bucket_id = 'chat-attachments' and (
    public.is_conversation_participant(public.chat_file_conversation(name), auth.uid()) or public.is_admin()
  )
);
drop policy if exists chat_attachments_insert on storage.objects;
create policy chat_attachments_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'chat-attachments'
  and array_length(storage.foldername(name), 1) = 2
  and (storage.foldername(name))[2] = (auth.uid())::text
  and public.can_post_in_conversation(public.chat_file_conversation(name))
);
drop policy if exists chat_attachments_delete on storage.objects;
create policy chat_attachments_delete on storage.objects for delete to authenticated using (
  bucket_id = 'chat-attachments' and (storage.foldername(name))[2] = (auth.uid())::text
);

-- 2. Read receipts ----------------------------------------------------------------------
-- One row per member: the time they last had the chat open. A message counts
-- as seen by everyone whose time is later than the message.
create table if not exists public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table public.conversation_reads enable row level security;
revoke all on public.conversation_reads from anon, authenticated;
grant select on public.conversation_reads to authenticated;
drop policy if exists conversation_reads_members on public.conversation_reads;
create policy conversation_reads_members on public.conversation_reads for select to authenticated using (
  public.is_conversation_participant(conversation_id, auth.uid()) or public.is_admin()
);

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_account_active()
    or not public.is_conversation_participant(p_conversation_id, auth.uid()) then
    return;
  end if;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at)
  values (p_conversation_id, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = greatest(public.conversation_reads.last_read_at, excluded.last_read_at);
end;
$$;

-- The members of a chat with their names and photos, for its members and administrators.
create or replace function public.conversation_members(p_conversation_id uuid)
returns table (user_id uuid, participant_role text, display_name text, avatar_url text, last_read_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select cp.user_id, cp.participant_role, public.account_display_name(cp.user_id), p.avatar_url, r.last_read_at
  from public.conversation_participants cp
  join public.profiles p on p.id = cp.user_id
  left join public.conversation_reads r on r.conversation_id = cp.conversation_id and r.user_id = cp.user_id
  where cp.conversation_id = p_conversation_id
    and (public.is_conversation_participant(p_conversation_id, auth.uid()) or public.is_admin())
  order by cp.joined_at;
$$;

-- Unread messages in each of the caller's chats, for the inbox.
create or replace function public.my_unread_counts()
returns table (conversation_id uuid, unread integer)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select cp.conversation_id, count(m.id)::integer
  from public.conversation_participants cp
  left join public.conversation_reads r on r.conversation_id = cp.conversation_id and r.user_id = cp.user_id
  join public.messages m on m.conversation_id = cp.conversation_id
    and m.sender_id <> cp.user_id
    and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz)
  where cp.user_id = auth.uid()
  group by cp.conversation_id;
$$;

-- 3. Emoji reactions --------------------------------------------------------------------
create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists idx_message_reactions_message on public.message_reactions (message_id);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select, insert (message_id, emoji), delete on public.message_reactions to authenticated;

create or replace function public.message_conversation(p_message_id uuid)
returns uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select conversation_id from public.messages where id = p_message_id;
$$;

drop policy if exists message_reactions_read on public.message_reactions;
create policy message_reactions_read on public.message_reactions for select to authenticated using (
  public.is_conversation_participant(public.message_conversation(message_id), auth.uid()) or public.is_admin()
);
drop policy if exists message_reactions_add on public.message_reactions;
create policy message_reactions_add on public.message_reactions for insert to authenticated with check (
  user_id = auth.uid() and public.can_post_in_conversation(public.message_conversation(message_id))
);
drop policy if exists message_reactions_remove on public.message_reactions;
create policy message_reactions_remove on public.message_reactions for delete to authenticated using (
  user_id = auth.uid()
);

-- 4. Pausing and opening chats ------------------------------------------------------------
-- The host (guide or agency) or an administrator can pause a chat by hand or
-- open it again. Finishing or cancelling the trip pauses it by itself, and a
-- confirmed new booking between the same guest and host opens it again.
create or replace function public.set_conversation_closed(p_conversation_id uuid, p_closed boolean)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_admin boolean := public.is_admin();
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Sign in first'; end if;
  if not v_admin and not exists (
    select 1 from public.conversation_participants
    where conversation_id = p_conversation_id and user_id = auth.uid() and participant_role in ('tour_guide', 'agency')
  ) then
    raise exception 'Only the guide or agency hosting this trip can pause or open the chat';
  end if;
  if p_closed then
    update public.conversations
    set closed_at = now(), closed_by = auth.uid(), close_reason = case when v_admin then 'admin' else 'host' end
    where id = p_conversation_id and closed_at is null;
  else
    -- A chat Beyond Tropics paused stays paused until an administrator opens it.
    update public.conversations
    set closed_at = null, closed_by = null, close_reason = null, reopened_at = now(), reopened_for_booking_id = null
    where id = p_conversation_id and closed_at is not null and (v_admin or coalesce(close_reason, '') <> 'admin');
  end if;
end;
$$;

create or replace function public.sync_conversation_with_booking()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_host uuid := coalesce(new.tg_id, new.agency_id);
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;

  if new.status in ('completed', 'cancelled') then
    update public.conversations
    set closed_at = now(), closed_by = null,
        close_reason = case when new.status = 'completed' then 'trip_completed' else 'trip_cancelled' end
    where booking_id = new.id and closed_at is null;
  elsif new.status = 'confirmed' and v_host is not null then
    -- Booked again: open the earlier chats this guest had with this host.
    update public.conversations c
    set closed_at = null, closed_by = null, close_reason = null, reopened_at = now(), reopened_for_booking_id = new.id
    where c.closed_at is not null
      and c.booking_id <> new.id
      and coalesce(c.close_reason, '') <> 'admin'
      and exists (select 1 from public.conversation_participants p where p.conversation_id = c.id and p.user_id = new.explorer_id)
      and exists (select 1 from public.conversation_participants p where p.conversation_id = c.id and p.user_id = v_host);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_bookings_sync_conversation on public.bookings;
create trigger trg_bookings_sync_conversation after insert or update of status on public.bookings
  for each row execute function public.sync_conversation_with_booking();

-- Trips that already finished or were cancelled start out paused.
update public.conversations c
set closed_at = coalesce(b.updated_at, now()),
    close_reason = case when b.status = 'completed' then 'trip_completed' else 'trip_cancelled' end
from public.bookings b
where b.id = c.booking_id and b.status in ('completed', 'cancelled') and c.closed_at is null and c.close_reason is null and c.reopened_at is null;

-- 5. Status updates ------------------------------------------------------------------------
-- A short text or a photo that disappears after 24 hours, seen by the people
-- the writer shares a chat with.
create table if not exists public.status_updates (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'photo')),
  body text not null default '' check (char_length(body) <= 500),
  background text not null default 'leaf' check (background in ('leaf', 'clay', 'coral', 'forest', 'ink')),
  photo_path text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours'),
  check (
    (kind = 'text' and char_length(trim(body)) >= 1 and photo_path is null)
    or (kind = 'photo' and photo_path ~ ('^' || author_id::text || '/[a-z0-9-]+\.(jpg|png|webp)$'))
  )
);
create index if not exists idx_status_updates_author_live on public.status_updates (author_id, expires_at desc);
alter table public.status_updates enable row level security;
revoke all on public.status_updates from anon, authenticated;
grant select, delete on public.status_updates to authenticated;
grant insert (kind, body, background, photo_path) on public.status_updates to authenticated;

create or replace function public.my_live_status_count()
returns integer
language sql stable security definer
set search_path = public, pg_temp
as $$
  select count(*)::integer from public.status_updates where author_id = auth.uid() and expires_at > now();
$$;

drop policy if exists status_updates_read on public.status_updates;
create policy status_updates_read on public.status_updates for select to authenticated using (
  author_id = auth.uid()
  or (expires_at > now() and public.shares_conversation(author_id, auth.uid()))
  or public.is_admin()
);
drop policy if exists status_updates_add on public.status_updates;
create policy status_updates_add on public.status_updates for insert to authenticated with check (
  author_id = auth.uid() and public.is_account_active() and public.my_live_status_count() < 30
);
drop policy if exists status_updates_remove on public.status_updates;
create policy status_updates_remove on public.status_updates for delete to authenticated using (
  author_id = auth.uid() or public.is_admin()
);

create table if not exists public.status_views (
  status_id uuid not null references public.status_updates(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (status_id, viewer_id)
);
alter table public.status_views enable row level security;
revoke all on public.status_views from anon, authenticated;
grant select on public.status_views to authenticated;
drop policy if exists status_views_read on public.status_views;
create policy status_views_read on public.status_views for select to authenticated using (
  viewer_id = auth.uid()
  or exists (select 1 from public.status_updates s where s.id = status_id and s.author_id = auth.uid())
);

create or replace function public.mark_status_viewed(p_status_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_account_active() then return; end if;
  insert into public.status_views (status_id, viewer_id)
  select s.id, auth.uid() from public.status_updates s
  where s.id = p_status_id and s.author_id <> auth.uid() and s.expires_at > now()
    and public.shares_conversation(s.author_id, auth.uid())
  on conflict do nothing;
end;
$$;

-- Live updates from the caller's chat contacts and from the caller, with names.
create or replace function public.status_feed()
returns table (id uuid, author_id uuid, author_name text, avatar_url text, kind text, body text, background text,
               photo_path text, created_at timestamptz, expires_at timestamptz, seen boolean, view_count integer)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select s.id, s.author_id, public.account_display_name(s.author_id), p.avatar_url, s.kind, s.body, s.background,
    s.photo_path, s.created_at, s.expires_at,
    exists (select 1 from public.status_views v where v.status_id = s.id and v.viewer_id = auth.uid()),
    case when s.author_id = auth.uid() then (select count(*)::integer from public.status_views v where v.status_id = s.id) end
  from public.status_updates s join public.profiles p on p.id = s.author_id
  where auth.uid() is not null and public.is_account_active() and s.expires_at > now()
    and (s.author_id = auth.uid() or public.shares_conversation(s.author_id, auth.uid()))
  order by (s.author_id = auth.uid()) desc, s.created_at;
$$;

-- Who has seen one of the caller's updates.
create or replace function public.status_viewers(p_status_id uuid)
returns table (viewer_id uuid, display_name text, viewed_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select v.viewer_id, public.account_display_name(v.viewer_id), v.viewed_at
  from public.status_views v join public.status_updates s on s.id = v.status_id
  where v.status_id = p_status_id and s.author_id = auth.uid()
  order by v.viewed_at desc;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('status-media', 'status-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.can_read_status_file(p_name text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or public.is_admin()
    or exists (
      select 1 from public.status_updates s
      where s.photo_path = p_name and s.expires_at > now() and public.shares_conversation(s.author_id, auth.uid())
    )
  );
$$;

drop policy if exists status_media_read on storage.objects;
create policy status_media_read on storage.objects for select to authenticated using (
  bucket_id = 'status-media' and public.can_read_status_file(name)
);
drop policy if exists status_media_insert on storage.objects;
create policy status_media_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'status-media'
  and array_length(storage.foldername(name), 1) = 1
  and (storage.foldername(name))[1] = (auth.uid())::text
  and public.is_account_active()
);
drop policy if exists status_media_delete on storage.objects;
create policy status_media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'status-media' and (storage.foldername(name))[1] = (auth.uid())::text
);

-- 6. The travel wiki ---------------------------------------------------------------------
-- Entries about history, culture and how to reach popular places. Verified
-- tour guides write them. General entries are public once an administrator
-- publishes them; entries for guides are read by tour guides only and go
-- live as soon as their writer publishes them.
create or replace function public.wiki_role()
returns text
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case
    when auth.uid() is null or not public.is_account_active() then null
    when public.is_admin() then 'admin'
    when exists (select 1 from public.tour_guides g join public.profiles p on p.id = g.id
                 where g.id = auth.uid() and p.role = 'tour_guide' and g.verification_status = 'verified') then 'guide'
  end;
$$;

-- Links on an entry: up to 12 of { "label": text, "url": "https://…", "kind": "map" | "video" | "link" }.
create or replace function public.wiki_links_valid(p_links jsonb)
returns boolean
language sql immutable
set search_path = public, pg_temp
as $$
  select jsonb_typeof(p_links) = 'array' and jsonb_array_length(p_links) <= 12 and not exists (
    select 1 from jsonb_array_elements(p_links) e
    where jsonb_typeof(e) <> 'object'
      or coalesce(e->>'url', '') !~ '^https://[^\s]+$' or char_length(e->>'url') > 1000
      or char_length(coalesce(e->>'label', '')) > 120
      or coalesce(e->>'kind', 'link') not in ('map', 'video', 'link')
  );
$$;

create table if not exists public.wiki_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 3 and 80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category text not null check (category in ('cultural', 'economic', 'political', 'culinary', 'religion', 'architecture', 'lore', 'directions')),
  audience text not null default 'general' check (audience in ('general', 'guides')),
  title text not null check (char_length(trim(title)) between 3 and 120),
  summary text not null default '' check (char_length(summary) <= 300),
  -- Written in the same small Markdown subset as articles; see lib/content/markdown.tsx.
  body text not null default '' check (char_length(body) <= 40000),
  place text not null default '' check (char_length(place) <= 120),
  state text not null default '' check (char_length(state) <= 60),
  links jsonb not null default '[]'::jsonb check (public.wiki_links_valid(links)),
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  review_note text not null default '' check (char_length(review_note) <= 500),
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  byline text not null default '' check (char_length(byline) <= 80),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
create index if not exists idx_wiki_entries_live on public.wiki_entries (audience, category, published_at desc) where status = 'published';
create index if not exists idx_wiki_entries_author on public.wiki_entries (author_id, updated_at desc);
drop trigger if exists trg_wiki_entries_updated_at on public.wiki_entries;
create trigger trg_wiki_entries_updated_at before update on public.wiki_entries
  for each row execute function public.set_updated_at();

-- Keeps the review rules whatever a writer sends: only administrators publish
-- general entries or write review notes, a guide's change to a published
-- general entry goes back for review, and the writer and byline stay put.
create or replace function public.guard_wiki_entry()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_admin boolean := public.is_admin();
begin
  if tg_op = 'INSERT' then
    if not v_admin then
      new.author_id := auth.uid();
      new.review_note := '';
    end if;
    new.byline := coalesce(nullif(trim(new.byline), ''), public.account_display_name(new.author_id), '');
  else
    new.author_id := old.author_id;
    new.created_at := old.created_at;
    if not v_admin then
      new.review_note := old.review_note;
      new.byline := old.byline;
    end if;
  end if;

  if not v_admin and new.status = 'published' and new.audience = 'general' then
    new.status := 'review';
  end if;
  if new.status = 'published' then
    new.published_at := coalesce(case when tg_op = 'UPDATE' then old.published_at end, now());
  end if;
  return new;
end;
$$;
drop trigger if exists trg_wiki_entries_guard on public.wiki_entries;
create trigger trg_wiki_entries_guard before insert or update on public.wiki_entries
  for each row execute function public.guard_wiki_entry();

alter table public.wiki_entries enable row level security;
revoke all on public.wiki_entries from anon, authenticated;
grant select (id, slug, category, audience, title, summary, body, place, state, links, byline, published_at, updated_at, status)
  on public.wiki_entries to anon;
grant select, delete on public.wiki_entries to authenticated;
grant insert (slug, category, audience, title, summary, body, place, state, links, status, byline) on public.wiki_entries to authenticated;
grant update (slug, category, audience, title, summary, body, place, state, links, status, review_note, byline) on public.wiki_entries to authenticated;

drop policy if exists wiki_entries_public on public.wiki_entries;
create policy wiki_entries_public on public.wiki_entries for select to anon, authenticated using (
  status = 'published' and audience = 'general'
);
drop policy if exists wiki_entries_guides on public.wiki_entries;
create policy wiki_entries_guides on public.wiki_entries for select to authenticated using (
  (status = 'published' and audience = 'guides' and public.wiki_role() is not null)
  or author_id = auth.uid()
  or public.is_admin()
);
drop policy if exists wiki_entries_write on public.wiki_entries;
create policy wiki_entries_write on public.wiki_entries for insert to authenticated with check (
  public.wiki_role() is not null and (author_id = auth.uid() or public.is_admin())
);
drop policy if exists wiki_entries_edit on public.wiki_entries;
create policy wiki_entries_edit on public.wiki_entries for update to authenticated
  using (public.is_admin() or (author_id = auth.uid() and public.wiki_role() is not null))
  with check (public.is_admin() or (author_id = auth.uid() and public.wiki_role() is not null));
drop policy if exists wiki_entries_remove on public.wiki_entries;
create policy wiki_entries_remove on public.wiki_entries for delete to authenticated using (
  public.is_admin() or (author_id = auth.uid() and public.wiki_role() is not null)
);

-- 7. Private guide notes ------------------------------------------------------------------
-- A tour guide's own notes and saved links. Nobody else can read them,
-- administrators included, unless the guide shares a note with an account.
create table if not exists public.guide_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note', 'link')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 20000),
  url text check (url is null or (url ~ '^https?://[^\s]+$' and char_length(url) <= 2000)),
  preview_title text not null default '' check (char_length(preview_title) <= 300),
  preview_description text not null default '' check (char_length(preview_description) <= 600),
  preview_image text check (preview_image is null or (preview_image ~ '^https://[^\s]+$' and char_length(preview_image) <= 2000)),
  preview_site text not null default '' check (char_length(preview_site) <= 120),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'link' or url is not null)
);
create index if not exists idx_guide_notes_owner on public.guide_notes (owner_id, updated_at desc);
drop trigger if exists trg_guide_notes_updated_at on public.guide_notes;
create trigger trg_guide_notes_updated_at before update on public.guide_notes
  for each row execute function public.set_updated_at();

create table if not exists public.guide_note_shares (
  note_id uuid not null references public.guide_notes(id) on delete cascade,
  shared_with uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (note_id, shared_with)
);
create index if not exists idx_guide_note_shares_with on public.guide_note_shares (shared_with);

create table if not exists public.guide_note_files (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.guide_notes(id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  path text not null unique,
  name text not null check (char_length(name) between 1 and 200),
  mime_type text not null check (char_length(mime_type) between 3 and 120),
  size_bytes integer not null check (size_bytes between 1 and 20971520),
  created_at timestamptz not null default now(),
  check (path ~ ('^' || owner_id::text || '/' || note_id::text || '/[a-z0-9-]+\.[a-z0-9]{1,8}$'))
);
create index if not exists idx_guide_note_files_note on public.guide_note_files (note_id);

create or replace function public.guide_note_owner(p_note_id uuid)
returns uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select owner_id from public.guide_notes where id = p_note_id;
$$;

create or replace function public.guide_note_shared_with_me(p_note_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and public.is_account_active()
    and exists (select 1 from public.guide_note_shares where note_id = p_note_id and shared_with = auth.uid());
$$;

create or replace function public.can_keep_guide_notes()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and public.is_account_active() and public.current_user_role() = 'tour_guide'::user_role;
$$;

alter table public.guide_notes enable row level security;
alter table public.guide_note_shares enable row level security;
alter table public.guide_note_files enable row level security;
revoke all on public.guide_notes, public.guide_note_shares, public.guide_note_files from anon, authenticated;
grant select, delete on public.guide_notes to authenticated;
grant insert (kind, title, body, url, preview_title, preview_description, preview_image, preview_site, tags, pinned) on public.guide_notes to authenticated;
grant update (kind, title, body, url, preview_title, preview_description, preview_image, preview_site, tags, pinned) on public.guide_notes to authenticated;
grant select, delete on public.guide_note_shares to authenticated;
grant select, delete on public.guide_note_files to authenticated;
grant insert (note_id, path, name, mime_type, size_bytes) on public.guide_note_files to authenticated;

drop policy if exists guide_notes_read on public.guide_notes;
create policy guide_notes_read on public.guide_notes for select to authenticated using (
  owner_id = auth.uid() or public.guide_note_shared_with_me(id)
);
drop policy if exists guide_notes_write on public.guide_notes;
create policy guide_notes_write on public.guide_notes for insert to authenticated with check (
  owner_id = auth.uid() and public.can_keep_guide_notes()
);
drop policy if exists guide_notes_edit on public.guide_notes;
create policy guide_notes_edit on public.guide_notes for update to authenticated
  using (owner_id = auth.uid() and public.is_account_active())
  with check (owner_id = auth.uid());
drop policy if exists guide_notes_remove on public.guide_notes;
create policy guide_notes_remove on public.guide_notes for delete to authenticated using (owner_id = auth.uid());

drop policy if exists guide_note_shares_read on public.guide_note_shares;
create policy guide_note_shares_read on public.guide_note_shares for select to authenticated using (
  shared_with = auth.uid() or public.guide_note_owner(note_id) = auth.uid()
);
-- The owner stops sharing, or the person it was shared with removes it from their list.
drop policy if exists guide_note_shares_remove on public.guide_note_shares;
create policy guide_note_shares_remove on public.guide_note_shares for delete to authenticated using (
  shared_with = auth.uid() or public.guide_note_owner(note_id) = auth.uid()
);

drop policy if exists guide_note_files_read on public.guide_note_files;
create policy guide_note_files_read on public.guide_note_files for select to authenticated using (
  owner_id = auth.uid() or public.guide_note_shared_with_me(note_id)
);
drop policy if exists guide_note_files_write on public.guide_note_files;
create policy guide_note_files_write on public.guide_note_files for insert to authenticated with check (
  owner_id = auth.uid() and public.guide_note_owner(note_id) = auth.uid() and public.can_keep_guide_notes()
);
drop policy if exists guide_note_files_remove on public.guide_note_files;
create policy guide_note_files_remove on public.guide_note_files for delete to authenticated using (owner_id = auth.uid());

-- Shares a note with the account that signed up with this email.
create or replace function public.share_guide_note(p_note_id uuid, p_email text)
returns text
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not public.is_account_active() then raise exception 'Sign in first'; end if;
  if public.guide_note_owner(p_note_id) is distinct from auth.uid() then raise exception 'Only the owner can share this note'; end if;
  select p.id into v_id
  from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email)) and p.account_status = 'active';
  if v_id is null then raise exception 'No active account uses that email'; end if;
  if v_id = auth.uid() then raise exception 'This note is already yours'; end if;
  if (select count(*) from public.guide_note_shares where note_id = p_note_id) >= 50 then
    raise exception 'A note can be shared with up to 50 people';
  end if;
  insert into public.guide_note_shares (note_id, shared_with) values (p_note_id, v_id) on conflict do nothing;
  return public.account_display_name(v_id);
end;
$$;

-- The people a note is shared with, for its owner.
create or replace function public.guide_note_share_list(p_note_id uuid)
returns table (user_id uuid, display_name text, created_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select s.shared_with, public.account_display_name(s.shared_with), s.created_at
  from public.guide_note_shares s
  where s.note_id = p_note_id and public.guide_note_owner(p_note_id) = auth.uid()
  order by s.created_at;
$$;

-- Notes other guides shared with the caller, with the owner's name.
create or replace function public.notes_shared_with_me()
returns table (id uuid, owner_name text, kind text, title text, body text, url text, preview_title text,
               preview_description text, preview_image text, preview_site text, updated_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select n.id, public.account_display_name(n.owner_id), n.kind, n.title, n.body, n.url, n.preview_title,
    n.preview_description, n.preview_image, n.preview_site, n.updated_at
  from public.guide_note_shares s join public.guide_notes n on n.id = s.note_id
  where s.shared_with = auth.uid() and public.is_account_active()
  order by n.updated_at desc;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('guide-notes', 'guide-notes', false, 20971520, array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
    'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav', 'audio/x-m4a',
    'video/mp4', 'video/quicktime', 'video/webm',
    'application/pdf', 'text/plain', 'text/csv', 'text/markdown',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip'
  ])
on conflict (id) do nothing;

-- Path: <owner id>/<note id>/<file>. The owner, and people the note is shared with, read it.
create or replace function public.can_read_note_file(p_name text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/' and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or exists (
      select 1 from public.guide_notes n join public.guide_note_shares s on s.note_id = n.id
      where n.id::text = split_part(p_name, '/', 2) and n.owner_id::text = split_part(p_name, '/', 1)
        and s.shared_with = auth.uid() and public.is_account_active()
    )
  );
$$;

create or replace function public.can_add_note_file(p_name text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.can_keep_guide_notes() and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$'
    and split_part(p_name, '/', 1) = auth.uid()::text
    and exists (select 1 from public.guide_notes n where n.id::text = split_part(p_name, '/', 2) and n.owner_id = auth.uid());
$$;

drop policy if exists guide_notes_files_read on storage.objects;
create policy guide_notes_files_read on storage.objects for select to authenticated using (
  bucket_id = 'guide-notes' and public.can_read_note_file(name)
);
drop policy if exists guide_notes_files_insert on storage.objects;
create policy guide_notes_files_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'guide-notes' and public.can_add_note_file(name)
);
drop policy if exists guide_notes_files_delete on storage.objects;
create policy guide_notes_files_delete on storage.objects for delete to authenticated using (
  bucket_id = 'guide-notes' and (storage.foldername(name))[1] = (auth.uid())::text
);

-- 8. The account gate on every new table, and who may call what ---------------------------
do $$
declare
  t text;
  fn record;
begin
  foreach t in array array['conversation_reads', 'message_reactions', 'status_updates', 'status_views',
                           'wiki_entries', 'guide_notes', 'guide_note_shares', 'guide_note_files'] loop
    execute format('drop policy if exists account_status_gate on public.%I', t);
    execute format('create policy account_status_gate on public.%I as restrictive for all to authenticated using (public.is_admin() or public.is_account_active()) with check (public.is_admin() or public.is_account_active())', t);
  end loop;

  for fn in
    select p.oid::regprocedure as signature from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in (
      'is_conversation_open', 'can_post_in_conversation', 'shares_conversation', 'account_display_name',
      'conversation_members', 'check_message_reply', 'chat_file_conversation', 'mark_conversation_read',
      'my_unread_counts', 'message_conversation', 'set_conversation_closed', 'sync_conversation_with_booking',
      'my_live_status_count', 'mark_status_viewed', 'status_feed', 'status_viewers', 'can_read_status_file',
      'wiki_role', 'guard_wiki_entry', 'guide_note_owner', 'guide_note_shared_with_me', 'can_keep_guide_notes',
      'share_guide_note', 'guide_note_share_list', 'notes_shared_with_me', 'can_read_note_file', 'can_add_note_file'
    )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.signature);
    execute format('grant execute on function %s to authenticated', fn.signature);
  end loop;
end;
$$;

-- The wiki's public policy runs for visitors who are not signed in, and its
-- link check runs inside a table constraint.
grant execute on function public.wiki_links_valid(jsonb) to anon, authenticated;
