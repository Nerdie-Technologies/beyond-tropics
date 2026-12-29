import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { formatPrice } from '@/lib/guide-rates'
import { getHostApproval, getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { formatRange } from '@/lib/trip-dates'
import { OfferForm, type OwnOffer } from './offer-form'

export const metadata = { title: 'Trip requests · Beyond Tropics' }

export default async function TripRequestsPage() {
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Ftrip-requests')
  const [profile, approval] = await Promise.all([getViewerProfile(), getHostApproval()])
  if (profile?.role !== 'tour_guide' && profile?.role !== 'agency') redirect('/onboarding')

  const [{ data: requestRows }, { data: offerRows }] = await Promise.all([
    supabase.from('trip_requests').select('id, guide_id, title, destination, details, start_date, end_date, num_pax, budget_rmy, status').gte('start_date', malaysiaToday()).order('start_date', { ascending: true }).limit(60),
    supabase.from('trip_offers').select('id, request_id, price_rmy, message, status').eq('host_id', user.id).order('created_at', { ascending: false }).limit(200),
  ])
  const offerByRequest = new Map((offerRows ?? []).map((offer) => [offer.request_id, { id: offer.id, price: Number(offer.price_rmy), message: offer.message, status: offer.status } satisfies OwnOffer]))
  const requests = requestRows ?? []
  const open = requests.filter((request) => request.status === 'open')
  const answered = requests.filter((request) => request.status !== 'open' && offerByRequest.has(request.id))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Trip requests</h1>
        <p className="mt-2 text-sm text-quiet">Guests describe what they want. Send your price, and the booking is confirmed when a guest accepts.</p>
        {approval !== 'approved' ? (
          <p className="glass-panel mt-6 px-5 py-10 text-center text-sm text-quiet">Trip requests open to you once your account is {profile.role === 'agency' ? 'approved' : 'verified'}.</p>
        ) : open.length ? (
          <ul className="mt-6 space-y-4">
            {open.map((request) => (
              <li key={request.id} className="glass-panel p-5">
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-medium text-ink">{request.title}</h2>{request.guide_id && <span className="rounded-full bg-good px-2 py-1 text-xs font-medium text-leaf">Sent only to you</span>}</div>
                <p className="mt-1 text-sm text-quiet">{request.destination} · {formatRange(request.start_date, request.end_date)} · {request.num_pax} {request.num_pax === 1 ? 'guest' : 'guests'} · {request.budget_rmy ? `Budget ${formatPrice(request.budget_rmy)}` : 'Flexible budget'}</p>
                {request.details && <p className="mt-3 whitespace-pre-wrap text-sm text-soft">{request.details}</p>}
                <OfferForm requestId={request.id} title={request.title} offer={offerByRequest.get(request.id) ?? null} />
              </li>
            ))}
          </ul>
        ) : <p className="glass-panel mt-6 px-5 py-10 text-center text-sm text-quiet">No open requests right now. New ones appear here and under the bell.</p>}

        {answered.length > 0 && (
          <section aria-labelledby="answered-title" className="mt-10">
            <h2 id="answered-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Answered offers</h2>
            <ul className="glass-panel mt-4 divide-y divide-line-soft">
              {answered.map((request) => {
                const offer = offerByRequest.get(request.id)!
                return <li key={request.id} className="flex items-center justify-between gap-3 px-5 py-4"><div><p className="text-sm font-medium text-ink">{request.title}</p><p className="mt-1 text-xs text-quiet">{formatRange(request.start_date, request.end_date)} · {formatPrice(offer.price)}</p></div><span className={`text-xs font-medium capitalize ${offer.status === 'accepted' ? 'text-leaf' : 'text-quiet'}`}>{offer.status}</span></li>
              })}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
