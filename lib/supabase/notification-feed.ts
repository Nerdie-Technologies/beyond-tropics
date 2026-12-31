import 'server-only'
import { addDays, certificationStage, expiryPhrase, FINAL_WEEK_DAYS } from '@/lib/certifications'
import { malaysiaToday } from '@/lib/guide-analytics'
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
    prefs.requests && viewer.role === 'explorer' ? groupItems(supabase) : [],
    prefs.bookings ? paymentItems(supabase, viewer, since) : [],
    prefs.bookings ? stopItems(supabase, viewer, since) : [],
    prefs.bookings && (viewer.role === 'agency' || viewer.role === 'admin') ? correctionItems(supabase, viewer, since) : [],
    prefs.renewals && viewer.role === 'tour_guide' ? renewalItems(supabase, viewer.id) : [],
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
      // A booking cancelled on or after its date was a trip marked as not having happened.
      title: booking.status === 'cancelled' ? booking.booking_date <= booking.updated_at.slice(0, 10) ? 'Trip marked cancelled' : 'Booking declined' : `Booking ${booking.status}`,
      detail: booking.status === 'completed' ? booking.tg_id ? 'Enjoyed it? Recommend your guide.' : 'Tell the story of your trip.' : `${formatDate(booking.booking_date)} · ${guests(booking.num_pax)}`,
      href: booking.status === 'completed' && booking.tg_id ? `/guides/${booking.tg_id}` : `/bookings/${booking.id}`,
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

/** Past jobs a guide marked cancelled, for the agency; reviews agencies asked for, for admins. */
async function correctionItems(supabase: Supabase, { id, role }: { id: string; role: string | null }, since: string): Promise<NotificationItem[]> {
  const base = supabase.from('job_corrections').select('id, job_title, job_date, created_at, flagged_at')
  const { data } = role === 'admin'
    ? await base.is('undone_at', null).gte('flagged_at', since).order('flagged_at', { ascending: false }).limit(LIMIT)
    : await base.eq('agency_id', id).gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT)
  return (data ?? []).map((row) => ({
    id: `correction-${row.id}${role === 'admin' ? '-flagged' : ''}`,
    category: 'bookings',
    title: role === 'admin' ? 'Agency asked to review a cancelled job' : 'A guide marked a past job cancelled',
    detail: `${row.job_title} · ${formatDate(row.job_date)}`,
    href: role === 'admin' ? '/admin/corrections' : '/dashboard/agency#job-corrections',
    at: role === 'admin' ? row.flagged_at ?? row.created_at : row.created_at,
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

/** People waiting for this guest's answer about travelling together. */
async function groupItems(supabase: Supabase): Promise<NotificationItem[]> {
  const { data } = await supabase.rpc('my_group_requests')
  return (data ?? []).filter((request) => request.needs_answer || (request.status === 'accepted' && request.is_my_trip === (request.kind === 'invite'))).map((request) => ({
    id: `group-${request.id}-${request.status}`,
    category: 'requests',
    title: request.status === 'accepted'
      ? request.is_my_trip ? `${request.other_name ?? 'A guest'} joined your trip` : 'You are on the trip'
      : request.kind === 'join' ? `${request.other_name ?? 'A guest'} wants to join your trip` : `${request.other_name ?? 'A guest'} invited you to a trip`,
    detail: `${request.title} · ${formatDate(request.trip_date)}`,
    href: '/groups',
    at: request.updated_at,
  }))
}

/** Payments: the guest is asked and told, the host hears when one was sent. */
async function paymentItems(supabase: Supabase, { role }: { role: string | null }, since: string): Promise<NotificationItem[]> {
  if (role !== 'explorer' && role !== 'tour_guide' && role !== 'agency') return []
  const { data } = await supabase.from('booking_deposits').select('id, booking_id, amount_rmy, status, host_note, updated_at')
    .in('status', role === 'explorer' ? ['requested', 'paid'] : ['submitted']).gte('updated_at', since).order('updated_at', { ascending: false }).limit(LIMIT)
  return (data ?? []).map((deposit) => ({
    id: `deposit-${deposit.id}-${deposit.status}-${deposit.updated_at}`,
    category: 'bookings',
    title: deposit.status === 'submitted' ? 'A guest says they paid' : deposit.status === 'paid' ? 'Your payment arrived' : deposit.host_note ? 'Your payment has not arrived' : 'Your host asked for a payment',
    detail: `RM ${Number(deposit.amount_rmy).toLocaleString('en-MY')}`,
    href: `/bookings/${deposit.booking_id}#payment`,
    at: deposit.updated_at,
  }))
}

/** Hosts hear about stops guests suggest, and trips guests want to open. */
async function stopItems(supabase: Supabase, { role }: { role: string | null }, since: string): Promise<NotificationItem[]> {
  if (role !== 'tour_guide' && role !== 'agency') return []
  const [{ data: stops }, { data: groups }] = await Promise.all([
    supabase.from('booking_stops').select('id, booking_id, name, created_at').eq('status', 'suggested').gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT),
    supabase.from('group_trips').select('booking_id, spots, updated_at').eq('status', 'waiting').gte('updated_at', since).limit(LIMIT),
  ])
  return [
    ...(stops ?? []).map((stop): NotificationItem => ({ id: `stop-${stop.id}`, category: 'bookings', title: 'A guest suggested a stop', detail: stop.name, href: `/bookings/${stop.booking_id}#plan`, at: stop.created_at })),
    ...(groups ?? []).map((group): NotificationItem => ({ id: `open-${group.booking_id}-${group.updated_at}`, category: 'bookings', title: 'A guest wants to share their trip', detail: `Room for ${group.spots} more`, href: `/bookings/${group.booking_id}#group`, at: group.updated_at })),
  ]
}

const malaysiaMidnight = (day: string) => new Date(`${day}T00:00:00+08:00`).toISOString()

/**
 * Licences and certifications close to expiring. Each one appears when its
 * reminder starts, again in its last week, and once more when it expires.
 * Updating the expiry date after renewing clears it.
 */
async function renewalItems(supabase: Supabase, guideId: string): Promise<NotificationItem[]> {
  const today = malaysiaToday()
  const { data } = await supabase.from('guide_certifications').select('id, name, expires_on, remind_days_before, created_at')
    .eq('tour_guide_id', guideId).not('expires_on', 'is', null).lte('expires_on', addDays(today, 365)).order('expires_on', { ascending: true }).limit(LIMIT)
  return (data ?? []).flatMap((cert): NotificationItem[] => {
    const stage = certificationStage(cert, today)
    if (!cert.expires_on || (stage !== 'due' && stage !== 'final_week' && stage !== 'expired')) return []
    const startsOn = stage === 'expired' ? cert.expires_on : addDays(cert.expires_on, -(stage === 'final_week' ? FINAL_WEEK_DAYS : cert.remind_days_before))
    // One added inside its reminder window counts from when it was added.
    const at = new Date(Math.max(Date.parse(malaysiaMidnight(startsOn)), Date.parse(cert.created_at))).toISOString()
    return [{
      id: `cert-${cert.id}-${stage}-${cert.expires_on}`,
      category: 'renewals',
      title: `${cert.name} ${expiryPhrase(cert.expires_on, today)}`,
      detail: stage === 'expired' ? `Expired ${formatDate(cert.expires_on)}. Update the date once you renew.` : `Expires ${formatDate(cert.expires_on)}. Update the date once you renew.`,
      href: '/dashboard/tour-guide#certifications',
      at,
    }]
  })
}
