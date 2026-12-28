import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import { ConversationChat, type ChatMember, type ChatMessage } from './conversation-chat'

export const instant = false

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  await connection()
  const { conversationId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?next=%2Fmessages%2F${conversationId}`)

  const { data: viewerProfile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const { data: conversation } = await supabase
    .from('conversations')
    .select('id, booking_id, title')
    .eq('id', conversationId)
    .maybeSingle()
  if (!conversation) notFound()

  const [participantsResult, messagesResult, bookingResult] = await Promise.all([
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
    supabase
      .from('bookings')
      .select('package_id, booking_date, num_pax')
      .eq('id', conversation.booking_id)
      .maybeSingle(),
  ])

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
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]"><div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6"><Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</Link><Link href="/messages" className="hidden items-center gap-2 text-sm text-[#F2ECD8] hover:text-white md:inline-flex"><ArrowLeft className="h-4 w-4" /> All messages</Link><MobileMenu signedIn profile={viewerProfile} tone="dark" links={[{ href: '/messages', label: 'All messages' }]} /></div></header>
      <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6">
        <p className="text-xs font-semibold uppercase text-[#A25D49]">Booking group chat</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{conversation.title}</h1>
        <p className="mt-2 text-sm text-[#68736A]">{pkg?.title ?? 'Tour booking'} · {bookingResult.data?.booking_date ?? ''} · {bookingResult.data?.num_pax ?? 1} guests · {members.length} members</p>
        <div className="mt-6"><ConversationChat conversationId={conversationId} currentUserId={user.id} members={members} messages={messages} /></div>
      </main>
    </div>
  )
}
