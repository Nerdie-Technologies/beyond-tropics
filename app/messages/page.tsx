import { AppHeader } from '@/components/app-header'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowRight, Lock, MessageCircle } from 'lucide-react'
import { STATUS_BUCKET } from '@/lib/chat'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { StatusStrip, type StatusItem } from './status-strip'

export default async function MessagesInboxPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fmessages')

  const { data: participantRows } = await supabase.from('conversation_participants').select('conversation_id').eq('user_id', user.id)
  const conversationIds = [...new Set((participantRows ?? []).map((row) => row.conversation_id))]
  const [{ data: conversations }, { data: participants }, { data: messages }] = await Promise.all([
    supabase.from('conversations').select('id, booking_id, title, created_at').in('id', conversationIds).order('created_at', { ascending: false }),
    supabase.from('conversation_participants').select('conversation_id, user_id').in('conversation_id', conversationIds),
    supabase.from('messages').select('conversation_id, body, created_at').in('conversation_id', conversationIds).order('created_at', { ascending: false }).limit(200),
  ])

  // Unread counts, paused chats and status updates come with migration 029; until
  // then these queries fail quietly and the inbox looks as it did before.
  const [{ data: unreadRows }, { data: pausedRows }, { data: feed, error: feedError }] = await Promise.all([
    supabase.rpc('my_unread_counts'),
    conversationIds.length
      ? supabase.from('conversations').select('id, closed_at').in('id', conversationIds).not('closed_at', 'is', null)
      : Promise.resolve({ data: [] as { id: string; closed_at: string | null }[] }),
    supabase.rpc('status_feed'),
  ])
  const unreadByConversation = new Map((unreadRows ?? []).map((row) => [row.conversation_id, row.unread]))
  const paused = new Set((pausedRows ?? []).map((row) => row.id))
  const photoPaths = (feed ?? []).flatMap((item) => item.photo_path ?? [])
  const { data: signedPhotos } = photoPaths.length
    ? await supabase.storage.from(STATUS_BUCKET).createSignedUrls(photoPaths, 60 * 60)
    : { data: [] as { path: string | null; signedUrl: string }[] }
  const photoUrl = new Map((signedPhotos ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])))
  const statuses: StatusItem[] = (feed ?? []).map((item) => ({
    id: item.id,
    authorId: item.author_id,
    authorName: item.author_name,
    avatarUrl: item.avatar_url,
    kind: item.kind,
    body: item.body,
    background: item.background,
    photoUrl: item.photo_path ? photoUrl.get(item.photo_path) ?? null : null,
    createdAt: item.created_at,
    expiresAt: item.expires_at,
    seen: item.seen,
    viewCount: item.view_count,
  }))

  const bookingIds = [...new Set((conversations ?? []).map((conversation) => conversation.booking_id))]
  const { data: bookings } = bookingIds.length
    ? await supabase.from('bookings').select('id, package_id, title, booking_date').in('id', bookingIds)
    : { data: [] as { id: string; package_id: string | null; title: string | null; booking_date: string }[] }
  const packageIds = [...new Set((bookings ?? []).flatMap((booking) => booking.package_id ?? []))]
  const { data: packages } = packageIds.length
    ? await supabase.from('tour_packages').select('id, title').in('id', packageIds)
    : { data: [] as { id: string; title: string }[] }

  const bookingById = new Map((bookings ?? []).map((booking) => [booking.id, booking]))
  const packageById = new Map((packages ?? []).map((pkg) => [pkg.id, pkg.title]))
  const lastMessageByConversation = new Map<string, { body: string; created_at: string }>()
  for (const message of messages ?? []) {
    if (!lastMessageByConversation.has(message.conversation_id)) lastMessageByConversation.set(message.conversation_id, message)
  }
  const memberCountByConversation = new Map<string, number>()
  for (const participant of participants ?? []) memberCountByConversation.set(participant.conversation_id, (memberCountByConversation.get(participant.conversation_id) ?? 0) + 1)

  return (
    <div className="min-h-screen text-body">
      <AppHeader />
      <main className="page-shell py-8">
        <p className="type-eyebrow text-clay">Your conversations</p>
        <h1 className="type-h1 mt-1 text-ink">Messages</h1>
        {!feedError && <StatusStrip currentUserId={user.id} statuses={statuses} />}
        {conversations?.length ? <div className="glass-panel mt-8 divide-y divide-line-soft overflow-hidden">{conversations.map((conversation) => {
          const booking = bookingById.get(conversation.booking_id)
          const lastMessage = lastMessageByConversation.get(conversation.id)
          const unread = unreadByConversation.get(conversation.id) ?? 0
          return <Link key={conversation.id} href={`/messages/${conversation.id}`} className="flex items-center justify-between gap-4 px-4 py-6 hover:bg-inset/60 sm:px-6">
            <div className="flex min-w-0 items-center gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-good text-leaf"><MessageCircle className="h-5 w-5" /></span><span className="min-w-0"><span className="block truncate font-medium text-ink">{conversation.title}</span><span className="mt-1 block truncate text-sm text-quiet">{booking?.title ?? packageById.get(booking?.package_id ?? '') ?? 'Tour booking'} · {booking?.booking_date ?? ''}</span><span className="mt-1 block truncate text-xs text-faint">{paused.has(conversation.id) && <><Lock className="mr-1 inline h-3 w-3" aria-hidden />Paused · </>}{lastMessage ? lastMessage.body || 'Sent an attachment' : 'Start coordinating your tour'} · {memberCountByConversation.get(conversation.id) ?? 0} members</span></span></div>
            <span className="flex shrink-0 items-center gap-2">{unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-coral-fill px-2 text-xs font-semibold text-white" aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>}<ArrowRight className="h-4 w-4 text-quiet" /></span>
          </Link>
        })}</div> : <div className="mt-8 border-y border-dashed border-line py-12 text-center"><MessageCircle className="mx-auto h-8 w-8 text-faint" /><p className="mt-4 font-medium text-ink">No booking conversations yet</p><p className="mt-1 text-sm text-quiet">After you request a tour, the host’s group chat will appear here.</p><Link href="/packages" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-leaf">Browse tours <ArrowRight className="h-4 w-4" /></Link></div>}
      </main>
    </div>
  )
}
