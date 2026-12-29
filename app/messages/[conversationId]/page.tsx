import { AppHeader } from '@/components/app-header'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Map as MapIcon } from 'lucide-react'
import { outlineClass } from '@/components/form-classes'
import { countGuests, formatDate } from '@/lib/trip-types'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { ConversationChat, type ChatMember, type ChatMessage } from './conversation-chat'

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  await connection()
  const { conversationId } = await params
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=%2Fmessages%2F${conversationId}`)

  const [{ data: conversation }, participantsResult, messagesResult] = await Promise.all([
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

  const { data: trip } = await supabase.rpc('booking_trip', { p_booking_id: conversation.booking_id })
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
    <div className="min-h-screen text-body">
      <AppHeader />
      <main className="page-shell grid items-start gap-8 py-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <div className="min-w-0">
        <p className="type-eyebrow text-clay">Booking group chat</p>
        <h1 className="type-h2 mt-1 break-words text-ink">{conversation.title}</h1>
        <p className="mt-2 text-sm text-quiet">{trip ? `${trip.title} · ${formatDate(trip.date)} · ${countGuests(trip.guests)} · ` : ''}{members.length} members</p>
        {trip && <Link href={`/bookings/${trip.id}`} className={`${outlineClass} mt-4`}><MapIcon className="h-4 w-4" /> Trip details and stops</Link>}
        </div>
        <div className="min-w-0"><ConversationChat conversationId={conversationId} currentUserId={user.id} members={members} messages={messages} /></div>
      </main>
    </div>
  )
}
