import { AppHeader } from '@/components/app-header'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { dashboardHref } from '@/lib/account'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { ConversationChat, type ChatMember, type ChatMessage } from './conversation-chat'

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  await connection()
  const { conversationId } = await params
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=%2Fmessages%2F${conversationId}`)

  const [viewerProfile, { data: conversation }, participantsResult, messagesResult] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('conversations')
      .select('id, booking_id, title')
      .eq('id', conversationId)
      .maybeSingle(),
    supabase
      .from('conversation_participants')
      .select('user_id, participant_role')
      .eq('conversation_id', conversationId),
    supabase
      .from('messages')
      .select('id, sender_id, body, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(500),
  ])
  if (!conversation) notFound()

  const bookingResult = await supabase
    .from('bookings')
    .select('package_id, booking_date, num_pax')
    .eq('id', conversation.booking_id)
    .maybeSingle()
  const { data: pkg } = bookingResult.data?.package_id
    ? await supabase.from('tour_packages').select('title').eq('id', bookingResult.data.package_id).maybeSingle()
    : { data: null }
  const members: ChatMember[] = (participantsResult.data ?? []).map((member) => ({
    userId: member.user_id,
    role: member.participant_role,
  }))
  const messages: ChatMessage[] = (messagesResult.data ?? []).map((message) => ({
    id: message.id,
    senderId: message.sender_id,
    body: message.body,
    createdAt: message.created_at,
  }))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role={viewerProfile?.role} width="sm" links={[{ href: '/messages', label: 'All messages' }, { href: dashboardHref(viewerProfile?.role), label: 'Dashboard' }]} />
      <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6">
        <p className="text-xs font-semibold uppercase text-clay">Booking group chat</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{conversation.title}</h1>
        <p className="mt-2 text-sm text-quiet">{pkg?.title ?? 'Tour booking'} · {bookingResult.data?.booking_date ?? ''} · {bookingResult.data?.num_pax ?? 1} guests · {members.length} members</p>
        <div className="mt-6"><ConversationChat conversationId={conversationId} currentUserId={user.id} members={members} messages={messages} /></div>
      </main>
    </div>
  )
}
