import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { CalendarDays, Camera, MapPin, MessageCircle, ScanLine, Users } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { outlineClass, primaryClass } from '@/components/form-classes'
import { malaysiaToday } from '@/lib/guide-analytics'
import { stateOf } from '@/lib/prayer-times'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { addDays, formatRange } from '@/lib/trip-dates'
import { countGuests, formatRinggit } from '@/lib/trip-types'
import { DepositPanel } from './deposit-panel'
import { GroupPanel } from './group-panel'
import { PrayerPanel } from './prayer-panel'
import { StopsPanel } from './stops-panel'

export const metadata = { title: 'Trip · Beyond Tropics' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STATUS = {
  pending: ['Waiting for the host', 'bg-warn text-amber'],
  confirmed: ['Confirmed', 'bg-good text-leaf'],
  completed: ['Completed', 'bg-good text-leaf'],
  cancelled: ['Declined', 'bg-bad text-danger'],
} as const

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, supabase, user] = await Promise.all([params, getSupabase(), getViewer()])
  if (!user) redirect('/auth/login')
  if (!UUID.test(id)) notFound()
  const { data: trip } = await supabase.rpc('booking_trip', { p_booking_id: id })
  if (!trip) notFound()

  const seesMoney = trip.role === 'guest' || trip.role === 'host'
  const [{ data: stops }, { data: deposits }, { data: payout }, { data: groupProfile }] = await Promise.all([
    supabase.from('booking_stops').select('id, day, start_time, name, note, kind, halal, status, created_by').eq('booking_id', id)
      .order('day').order('start_time', { nullsFirst: false }).order('position').order('created_at'),
    seesMoney ? supabase.from('booking_deposits').select('id, amount_rmy, due_date, note, status, payer_reference, host_note, paid_at').eq('booking_id', id).order('created_at', { ascending: false }) : { data: [] },
    // Row-level security shows guests these details only while a payment is open.
    seesMoney ? supabase.from('host_payout_details').select('account_name, duitnow_id, qr_path').eq('host_id', trip.hostId).maybeSingle() : { data: null },
    trip.role === 'guest' ? supabase.from('group_profiles').select('is_open').maybeSingle() : { data: null },
  ])
  const { data: qr } = payout?.qr_path ? await supabase.storage.from('payment-qr').createSignedUrl(payout.qr_path, 3600) : { data: null }

  const today = malaysiaToday()
  const isOpen = trip.status === 'pending' || trip.status === 'confirmed'
  const isTraveller = trip.role === 'guest' || trip.role === 'member'
  const [statusLabel, statusClass] = STATUS[trip.status]
  const guideHref = trip.guide ? `/guides/${trip.guide.id}` : null

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}>{statusLabel}</span>
        <h1 className="mt-3 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{trip.title}</h1>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-soft">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-clay" />{formatRange(trip.date, addDays(trip.date, trip.days - 1))}</span>
          <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-clay" />{countGuests(trip.guests)}</span>
          {trip.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-clay" />{trip.location}</span>}
        </p>
        <p className="mt-2 text-sm text-soft">
          Hosted by {trip.hostName ? <Link href={trip.hostKind === 'agency' ? `/agencies/${trip.hostId}` : `/guides/${trip.hostId}`} className="font-medium text-leaf hover:underline">{trip.hostName}</Link> : 'your host'}
          {trip.hostKind === 'agency' && (guideHref ? <> · Guide: <Link href={guideHref} className="font-medium text-leaf hover:underline">{trip.guide?.name ?? 'Tour guide'}</Link></> : ' · No guide assigned yet')}
          {trip.price !== null ? ` · ${formatRinggit(trip.price)} in total` : trip.priceEach !== null ? ` · ${formatRinggit(trip.priceEach)} per guest` : ''}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {trip.conversationId && <Link href={`/messages/${trip.conversationId}`} className={primaryClass}><MessageCircle className="h-4 w-4" /> Group chat</Link>}
          {isTraveller && isOpen && <Link href="/verify" className={outlineClass}><ScanLine className="h-4 w-4" /> Check your guide</Link>}
          {isTraveller && trip.status === 'completed' && <Link href={`/bookings/${trip.id}/story`} className={outlineClass}><Camera className="h-4 w-4" /> Tell the story</Link>}
        </div>

        <StopsPanel bookingId={trip.id} startDate={trip.date} days={trip.days} canPlan={trip.role === 'host' || trip.role === 'guide'} canChange={isOpen} viewerId={user.id} stops={stops ?? []} muslimFriendly={trip.muslimFriendly} />
        {trip.muslimFriendly && <PrayerPanel forHost={!isTraveller} startDate={trip.date} days={trip.days} initialState={stateOf(trip.location)} location={trip.location} />}
        {trip.price !== null && (isOpen || Boolean(deposits?.length)) && (
          <DepositPanel
            bookingId={trip.id}
            isHost={trip.role === 'host'}
            isOpen={isOpen}
            hostKind={trip.hostKind}
            total={trip.price}
            today={today}
            deposits={(deposits ?? []).map((deposit) => ({ ...deposit, amount_rmy: Number(deposit.amount_rmy) }))}
            payout={payout ? { accountName: payout.account_name, duitnowId: payout.duitnow_id, qrUrl: qr?.signedUrl ?? null } : null}
          />
        )}
        {seesMoney && isOpen && trip.date >= today && (trip.role === 'guest' || trip.group) && (
          <GroupPanel bookingId={trip.id} isHost={trip.role === 'host'} group={trip.group} profileOpen={Boolean(groupProfile?.is_open)} room={Math.min(20, (trip.maxGuests ?? 100) - trip.guests)} />
        )}
      </main>
    </div>
  )
}
