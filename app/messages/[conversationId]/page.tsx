import { AppHeader } from '@/components/app-header'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Map as MapIcon } from 'lucide-react'
import { outlineClass } from '@/components/form-classes'
import { CHAT_BUCKET, messagePreview, type MessageKind } from '@/lib/chat'
import { countGuests, formatDate } from '@/lib/trip-types'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { ConversationChat, type ChatMember, type ChatMessage, type ChatState } from './conversation-chat'

const MESSAGE_LIMIT = 200
const FULL_MESSAGE_COLUMNS = 'id, sender_id, body, created_at, kind, reply_to_id, attachment_path, attachment_name, attachment_type, attachment_size, duration_ms, link_url'

type MessageRow = {
  id: string
  sender_id: string
  body: string
  created_at: string
  kind?: MessageKind
  reply_to_id?: string | null
  attachment_path?: string | null
  attachment_name?: string | null
  attachment_type?: string | null
  attachment_size?: number | null
  duration_ms?: number | null
  link_url?: string | null
}

const ROLE_LABELS: Record<string, string> = { explorer: 'Guest', tour_guide: 'Tour guide', agency: 'Agency' }

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  await connection()
  const { conversationId } = await params
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=%2Fmessages%2F${conversationId}`)

  // The newer columns arrive with migration 029. Until it is applied the page
  // falls back to the columns every chat has, so messaging keeps working.
  const [conversationResult, membersResult, newestFirst, { data: isAdmin }] = await Promise.all([
    supabase
      .from('conversations')
      .select('id, booking_id, title, closed_at, close_reason, reopened_at, reopened_for_booking_id')
      .eq('id', conversationId)
      .maybeSingle(),
    supabase.rpc('conversation_members', { p_conversation_id: conversationId }),
    supabase
      .from('messages')
      .select(FULL_MESSAGE_COLUMNS)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(MESSAGE_LIMIT),
    supabase.rpc('is_admin'),
  ])

  let conversation: { id: string; booking_id: string; title: string; closed_at?: string | null; close_reason?: string | null; reopened_for_booking_id?: string | null } | null = conversationResult.data
  if (conversationResult.error) {
    const { data } = await supabase.from('conversations').select('id, booking_id, title').eq('id', conversationId).maybeSingle()
    conversation = data
  }
  if (!conversation) notFound()

  let messageRows: MessageRow[] = newestFirst.data ?? []
  const upgraded = !newestFirst.error
  if (!upgraded) {
    const { data } = await supabase
      .from('messages')
      .select('id, sender_id, body, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(MESSAGE_LIMIT)
    messageRows = data ?? []
  }
  messageRows = [...messageRows].reverse()

  let members: ChatMember[]
  if (membersResult.error || !membersResult.data?.length) {
    const { data } = await supabase.from('conversation_participants').select('user_id, participant_role').eq('conversation_id', conversationId)
    members = (data ?? []).map((member) => ({ userId: member.user_id, role: member.participant_role, name: ROLE_LABELS[member.participant_role] ?? 'Member', avatarUrl: null, lastReadAt: null }))
  } else {
    members = membersResult.data.map((member) => ({
      userId: member.user_id,
      role: member.participant_role,
      name: member.display_name,
      avatarUrl: member.avatar_url,
      lastReadAt: member.last_read_at,
    }))
  }

  const messageIds = messageRows.map((message) => message.id)
  const attachmentPaths = messageRows.flatMap((message) => message.attachment_path ?? [])
  const [{ data: trip }, reactionsResult, signedResult] = await Promise.all([
    supabase.rpc('booking_trip', { p_booking_id: conversation.booking_id }),
    upgraded && messageIds.length
      ? supabase.from('message_reactions').select('message_id, user_id, emoji').in('message_id', messageIds)
      : Promise.resolve({ data: [] as { message_id: string; user_id: string; emoji: string }[] }),
    attachmentPaths.length
      ? supabase.storage.from(CHAT_BUCKET).createSignedUrls(attachmentPaths, 60 * 60)
      : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
  ])

  const urlByPath = new Map((signedResult.data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])))
  const reactionsByMessage = new Map<string, { emoji: string; userId: string }[]>()
  for (const reaction of reactionsResult.data ?? []) {
    const list = reactionsByMessage.get(reaction.message_id) ?? []
    list.push({ emoji: reaction.emoji, userId: reaction.user_id })
    reactionsByMessage.set(reaction.message_id, list)
  }
  const byId = new Map(messageRows.map((message) => [message.id, message]))

  const messages: ChatMessage[] = messageRows.map((message) => {
    const quoted = message.reply_to_id ? byId.get(message.reply_to_id) : null
    return {
      id: message.id,
      senderId: message.sender_id,
      body: message.body,
      createdAt: message.created_at,
      kind: message.kind ?? 'text',
      attachmentUrl: message.attachment_path ? urlByPath.get(message.attachment_path) ?? null : null,
      attachmentName: message.attachment_name ?? null,
      attachmentType: message.attachment_type ?? null,
      attachmentSize: message.attachment_size ?? null,
      durationMs: message.duration_ms ?? null,
      linkUrl: message.link_url ?? null,
      replyTo: message.reply_to_id
        ? quoted
          ? { id: quoted.id, senderId: quoted.sender_id, preview: messagePreview({ kind: quoted.kind ?? 'text', body: quoted.body, attachmentName: quoted.attachment_name }) }
          : { id: message.reply_to_id, senderId: null, preview: 'An earlier message' }
        : null,
      reactions: reactionsByMessage.get(message.id) ?? [],
    }
  })

  const viewerRole = members.find((member) => member.userId === user.id)?.role
  const state: ChatState = {
    upgraded,
    closedAt: conversation.closed_at ?? null,
    closeReason: conversation.close_reason ?? null,
    reopenedForBookingId: conversation.reopened_for_booking_id ?? null,
    canManage: Boolean(isAdmin) || ((viewerRole === 'tour_guide' || viewerRole === 'agency') && conversation.close_reason !== 'admin'),
  }

  return (
    <div className="min-h-screen text-body">
      <AppHeader />
      <main className="page-shell grid items-start gap-8 py-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <div className="min-w-0">
        <p className="type-eyebrow text-clay">Booking group chat</p>
        <h1 className="type-h2 mt-1 break-words text-ink">{conversation.title}</h1>
        <p className="mt-2 text-sm text-quiet">{trip ? `${trip.title} · ${formatDate(trip.date)} · ${countGuests(trip.guests)} · ` : ''}{members.length} members</p>
        {trip && <Link href={`/bookings/${trip.id}`} className={`${outlineClass} mt-4`}><MapIcon className="h-4 w-4" /> Trip details and stops</Link>}
        <ul className="mt-6 hidden space-y-2 xl:block">
          {members.map((member) => <li key={member.userId} className="flex items-center gap-2 text-sm text-body"><span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-inset text-xs font-semibold text-soft">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {member.avatarUrl ? <img src={member.avatarUrl} alt="" className="h-full w-full object-cover" /> : member.name.slice(0, 1).toUpperCase()}
          </span><span className="min-w-0 truncate">{member.userId === user.id ? 'You' : member.name}</span><span className="text-xs text-faint">{ROLE_LABELS[member.role] ?? ''}</span></li>)}
        </ul>
        </div>
        <div className="min-w-0"><ConversationChat conversationId={conversationId} currentUserId={user.id} members={members} messages={messages} state={state} /></div>
      </main>
    </div>
  )
}
