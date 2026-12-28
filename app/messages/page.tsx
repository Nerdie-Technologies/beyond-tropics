import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowRight, MessageCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/sign-out-button'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'

export const instant = false

export default async function MessagesInboxPage() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fmessages')

  const { data: viewerProfile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const { data: participantRows } = await supabase
    .from('conversation_participants')
    .select('conversation_id')
    .eq('user_id', user.id)
  const conversationIds = [...new Set((participantRows ?? []).map((row) => row.conversation_id))]
  const { data: conversations } = conversationIds.length
    ? await supabase.from('conversations').select('id, booking_id, title, created_at').in('id', conversationIds).order('created_at', { ascending: false })
    : { data: [] as { id: string; booking_id: string; title: string; created_at: string }[] }

  const bookingIds = [...new Set((conversations ?? []).map((conversation) => conversation.booking_id))]
  const { data: bookings } = bookingIds.length
    ? await supabase.from('bookings').select('id, package_id, booking_date').in('id', bookingIds)
    : { data: [] as { id: string; package_id: string; booking_date: string }[] }
  const packageIds = [...new Set((bookings ?? []).map((booking) => booking.package_id))]
  const { data: packages } = packageIds.length
    ? await supabase.from('tour_packages').select('id, title').in('id', packageIds)
    : { data: [] as { id: string; title: string }[] }
  const { data: participants } = conversationIds.length
    ? await supabase.from('conversation_participants').select('conversation_id, user_id').in('conversation_id', conversationIds)
    : { data: [] as { conversation_id: string; user_id: string }[] }
  const { data: messages } = conversationIds.length
    ? await supabase.from('messages').select('conversation_id, body, created_at').in('conversation_id', conversationIds).order('created_at', { ascending: false }).limit(200)
    : { data: [] as { conversation_id: string; body: string; created_at: string }[] }

  const bookingById = new Map((bookings ?? []).map((booking) => [booking.id, booking]))
  const packageById = new Map((packages ?? []).map((pkg) => [pkg.id, pkg.title]))
  const lastMessageByConversation = new Map<string, { body: string; created_at: string }>()
  for (const message of messages ?? []) {
    if (!lastMessageByConversation.has(message.conversation_id)) lastMessageByConversation.set(message.conversation_id, message)
  }
  const memberCountByConversation = new Map<string, number>()
  for (const participant of participants ?? []) memberCountByConversation.set(participant.conversation_id, (memberCountByConversation.get(participant.conversation_id) ?? 0) + 1)

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]"><div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6"><Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</Link><div className="hidden md:block"><SignOutButton className="text-[#F2ECD8] hover:text-white" /></div><MobileMenu signedIn profile={viewerProfile} tone="dark" links={[]} /></div></header>
      <main className="mx-auto max-w-5xl px-4 py-9 sm:px-6">
        <p className="text-xs font-semibold uppercase text-[#A25D49]">Your conversations</p>
        <h1 className="mt-1 text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Messages</h1>
        {conversations?.length ? <div className="mt-6 divide-y divide-[#D5D2C7] border-y border-[#D5D2C7]">{conversations.map((conversation) => {
          const booking = bookingById.get(conversation.booking_id)
          const lastMessage = lastMessageByConversation.get(conversation.id)
          return <Link key={conversation.id} href={`/messages/${conversation.id}`} className="flex items-center justify-between gap-4 py-5 hover:bg-white/60">
            <div className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#DCE9DF] text-[#2E7D5B]"><MessageCircle className="h-5 w-5" /></span><span className="min-w-0"><span className="block truncate font-medium text-[#234131]">{conversation.title}</span><span className="mt-1 block truncate text-sm text-[#68736A]">{packageById.get(booking?.package_id ?? '') ?? 'Tour booking'} · {booking?.booking_date ?? ''}</span><span className="mt-1 block truncate text-xs text-[#81867E]">{lastMessage?.body ?? 'Start coordinating your tour'} · {memberCountByConversation.get(conversation.id) ?? 0} members</span></span></div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#738176]" />
          </Link>
        })}</div> : <div className="mt-8 border-y border-dashed border-[#CFCFC4] py-12 text-center"><MessageCircle className="mx-auto h-7 w-7 text-[#78907D]" /><p className="mt-3 font-medium text-[#294633]">No booking conversations yet</p><p className="mt-1 text-sm text-[#6A756C]">After you request a tour, the host’s group chat will appear here.</p><Link href="/packages" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#2E7D5B]">Browse tours <ArrowRight className="h-4 w-4" /></Link></div>}
      </main>
    </div>
  )
}
