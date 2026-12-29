import 'server-only'
import type { NotificationItem, NotificationPrefs } from '@/lib/notifications'
import { getSupabase } from '@/lib/supabase/session'

type Supabase = Awaited<ReturnType<typeof getSupabase>>

const WINDOW_DAYS = 14
const LIMIT = 20

const dateFormat = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short' })
const formatDate = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))
const guests = (count: number) => `${count} ${count === 1 ? 'guest' : 'guests'}`

/** Recent activity for one person, built from the tables their role can read. */
export async function getNotificationFeed(
  supabase: Supabase,
  viewer: { id: string; role: string | null },
  prefs: NotificationPrefs,
): Promise<NotificationItem[]> {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString()
  const groups = await Promise.all([
    prefs.messages ? messageItems(supabase, viewer.id, since) : [],
    prefs.bookings ? bookingItems(supabase, viewer, since) : [],
    prefs.requests ? requestItems(supabase, viewer, since) : [],
    prefs.requests ? tripItems(supabase, viewer, since) : [],
  ])
  return groups.flat().sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, LIMIT)
}

async function messageItems(supabase: Supabase, userId: string, since: string): Promise<NotificationItem[]> {
  const { data: memberships } = await supabase.from('conversation_participants').select('conversation_id').eq('user_id', userId)
  const ids = [...new Set((memberships ?? []).map((row) => row.conversation_id))]
  if (!ids.length) return []

  const [{ data: messages }, { data: conversations }] = await Promise.all([
    supabase.from('messages').select('id, conversation_id, body, created_at').in('conversation_id', ids).neq('sender_id', userId).gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT),
    supabase.from('conversations').select('id, title').in('id', ids),
  ])
  const titles = new Map((conversations ?? []).map((row) => [row.id, row.title]))
  return (messages ?? []).map((message) => ({
    id: `message-${message.id}`,
    category: 'messages',
    title: titles.get(message.conversation_id) ?? 'New message',
    detail: message.body.slice(0, 120),
    href: `/messages/${message.conversation_id}`,
    at: message.created_at,
  }))
}

async function bookingItems(supabase: Supabase, { id, role }: { id: string; role: string | null }, since: string): Promise<NotificationItem[]> {
  const columns = 'id, tg_id, booking_date, num_pax, status, created_at, updated_at'
  if (role === 'explorer') {
    const { data } = await supabase.from('bookings').select(columns).eq('explorer_id', id).neq('status', 'pending').gte('updated_at', since).order('updated_at', { ascending: false }).limit(LIMIT)
    return (data ?? []).map((booking) => ({
      id: `booking-${booking.id}-${booking.status}`,
      category: 'bookings',
      title: booking.status === 'cancelled' ? 'Booking declined' : `Booking ${booking.status}`,
      detail: booking.status === 'completed' && booking.tg_id ? 'Enjoyed it? Recommend your guide.' : `${formatDate(booking.booking_date)} · ${guests(booking.num_pax)}`,
      href: booking.status === 'completed' && booking.tg_id ? `/guides/${booking.tg_id}` : '/messages',
      at: booking.updated_at,
    }))
  }
  if (role !== 'tour_guide' && role !== 'agency') return []

  const { data } = await supabase.from('bookings').select(columns).eq(role === 'agency' ? 'agency_id' : 'tg_id', id).eq('status', 'pending').gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT)
  return (data ?? []).map((booking) => ({
    id: `booking-${booking.id}`,
    category: 'bookings',
    title: 'New booking request',
    detail: `${formatDate(booking.booking_date)} · ${guests(booking.num_pax)}`,
    href: role === 'agency' ? '/messages' : '/dashboard/tour-guide',
    at: booking.created_at,
  }))
}

async function requestItems(supabase: Supabase, { id, role }: { id: string; role: string | null }, since: string): Promise<NotificationItem[]> {
  if (role === 'admin') {
    const [{ data: pendingGuides }, { data: pendingAgencies }] = await Promise.all([
      supabase.from('tour_guides').select('id, tg_license_number, created_at').eq('verification_status', 'pending').gte('created_at', since).limit(LIMIT),
      supabase.from('agencies').select('id, agency_name, created_at').eq('application_status', 'pending').gte('created_at', since).limit(LIMIT),
    ])
    return [
      ...(pendingGuides ?? []).map((guide): NotificationItem => ({ id: `guide-${guide.id}`, category: 'requests', title: 'Guide waiting for verification', detail: `License ${guide.tg_license_number}`, href: '/admin', at: guide.created_at })),
      ...(pendingAgencies ?? []).map((agency): NotificationItem => ({ id: `agency-${agency.id}`, category: 'requests', title: 'Agency waiting for approval', detail: agency.agency_name, href: '/admin', at: agency.created_at })),
    ]
  }
  if (role !== 'tour_guide' && role !== 'agency') return []

  const base = supabase.from('agency_guide_requests').select('id, start_date, end_date, guest_count, status, created_at, updated_at')
  const { data } = role === 'tour_guide'
    ? await base.eq('tour_guide_id', id).eq('status', 'pending').gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT)
    : await base.eq('agency_id', id).in('status', ['accepted', 'declined']).gte('updated_at', since).order('updated_at', { ascending: false }).limit(LIMIT)
  return (data ?? []).map((request) => ({
    id: `request-${request.id}-${request.status}`,
    category: 'requests',
    title: role === 'tour_guide' ? 'Agency wants to book you' : `Guide ${request.status} your request`,
    detail: `${formatDate(request.start_date)} – ${formatDate(request.end_date)} · ${guests(request.guest_count)}`,
    href: role === 'tour_guide' ? '/dashboard/tour-guide' : '/dashboard/agency',
    at: role === 'tour_guide' ? request.created_at : request.updated_at,
  }))
}

/** New trip requests for hosts, and new offers for guests. */
async function tripItems(supabase: Supabase, { id, role }: { id: string; role: string | null }, since: string): Promise<NotificationItem[]> {
  if (role === 'explorer') {
    const { data: offers } = await supabase.from('trip_offers').select('id, request_id, price_rmy, updated_at').eq('status', 'pending').gte('updated_at', since).order('updated_at', { ascending: false }).limit(LIMIT)
    const { data: requests } = await supabase.from('trip_requests').select('id, title').in('id', (offers ?? []).map((offer) => offer.request_id))
    const titles = new Map((requests ?? []).map((request) => [request.id, request.title]))
    return (offers ?? []).map((offer) => ({
      id: `offer-${offer.id}`,
      category: 'requests',
      title: `New offer: RM ${Number(offer.price_rmy).toLocaleString('en-MY')}`,
      detail: titles.get(offer.request_id) ?? 'Your trip request',
      href: '/trips',
      at: offer.updated_at,
    }))
  }
  if (role !== 'tour_guide' && role !== 'agency') return []
  const { data } = await supabase.from('trip_requests').select('id, guide_id, title, start_date, num_pax, created_at').eq('status', 'open').gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT)
  return (data ?? []).map((request) => ({
    id: `trip-${request.id}`,
    category: 'requests',
    title: request.guide_id === id ? 'A guest asked for you' : 'New trip request',
    detail: `${request.title} · ${formatDate(request.start_date)} · ${guests(request.num_pax)}`,
    href: '/trip-requests',
    at: request.created_at,
  }))
}
