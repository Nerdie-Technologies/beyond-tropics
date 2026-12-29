import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { SiteHeader } from '@/components/site-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { tripText } from '@/lib/saved-trips'
import { getSavedTrips } from '@/lib/supabase/saved-trips'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { addDays } from '@/lib/trip-dates'
import { isPlannerEnabled } from '@/lib/trip-planner'
import { RequestCard, type TripRequest } from './request-card'
import { SavedTripCard } from './saved-trip-card'
import { TripPlannerForm } from './trip-planner-form'

export const metadata = { title: 'Plan a trip · Beyond Tropics' }
// The planner's server action runs under this page's time limit.
export const maxDuration = 60

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

export default async function TripsPage({ searchParams }: { searchParams: Promise<{ guide?: string | string[]; date?: string | string[]; trip?: string | string[] }> }) {
  const [search, supabase, user] = await Promise.all([searchParams, getSupabase(), getViewer()])
  if (!user) return <SignedOutTrips />
  const role = (await getViewerProfile())?.role
  if (!role) redirect('/onboarding')
  const savedTrips = await getSavedTrips()
  // Guides, agencies and admins can plan and save trips; guests also send requests.
  const isGuest = role === 'explorer'

  const today = malaysiaToday()
  const guideId = isGuest && typeof search.guide === 'string' && UUID.test(search.guide) ? search.guide : null
  const [{ data: explorer }, { data: requestRows }, guideResult] = await Promise.all([
    supabase.from('explorers').select('planned_visit_date, num_pax').eq('id', user.id).maybeSingle(),
    !isGuest ? { data: [] } : supabase.from('trip_requests').select('id, guide_id, title, destination, details, start_date, end_date, num_pax, budget_rmy, status').order('created_at', { ascending: false }).limit(30),
    guideId ? supabase.from('tour_guide_public_details').select('id, full_name').eq('id', guideId).maybeSingle() : { data: null },
  ])
  const requests = requestRows ?? []
  const { data: offerRows } = await supabase.from('trip_offers').select('id, request_id, host_id, price_rmy, message, status').in('request_id', requests.map((request) => request.id)).order('price_rmy', { ascending: true })
  const offers = (offerRows ?? []).filter((offer) => offer.status !== 'withdrawn')
  const hostIds = [...new Set([...offers.map((offer) => offer.host_id), ...requests.flatMap((request) => request.guide_id ?? [])])]
  const [{ data: guides }, { data: agencies }] = await Promise.all([
    supabase.from('tour_guide_public_details').select('id, full_name').in('id', hostIds),
    supabase.from('tour_agency_public_profiles').select('id, agency_name').in('id', hostIds),
  ])
  const guideNames = new Map((guides ?? []).map((guide) => [guide.id, guide.full_name ?? 'Local tour guide']))
  const agencyNames = new Map((agencies ?? []).map((agency) => [agency.id, agency.agency_name]))

  const trips = requests.map((request): TripRequest => ({
    id: request.id,
    title: request.title,
    destination: request.destination,
    details: request.details,
    startDate: request.start_date,
    endDate: request.end_date,
    guests: request.num_pax,
    budget: request.budget_rmy === null ? null : Number(request.budget_rmy),
    status: request.status,
    guideName: request.guide_id ? guideNames.get(request.guide_id) ?? 'your guide' : null,
    expired: request.start_date < today,
    offers: offers.filter((offer) => offer.request_id === request.id).map((offer) => ({
      id: offer.id,
      hostName: guideNames.get(offer.host_id) ?? agencyNames.get(offer.host_id) ?? 'Local host',
      hostHref: agencyNames.has(offer.host_id) ? `/agencies/${offer.host_id}` : `/guides/${offer.host_id}`,
      price: Number(offer.price_rmy),
      message: offer.message,
      status: offer.status,
    })),
  }))

  const asked = typeof search.date === 'string' && DATE.test(search.date) && search.date >= today ? search.date : null
  const planned = explorer?.planned_visit_date && explorer.planned_visit_date >= today ? explorer.planned_visit_date : null
  const startDate = asked ?? planned ?? addDays(today, 7)
  const chosen = savedTrips.find((trip) => trip.id === search.trip)
  const guide = guideResult.data ? { id: guideResult.data.id, name: guideResult.data.full_name ?? 'this guide' } : null

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Plan a trip</h1>
        <p className="mb-6 mt-2 text-sm text-quiet">{isGuest ? 'Plan and save a trip, send it to local guides and agencies, and choose the offer you like.' : 'Plan a trip around our tours and guides, then save and edit it.'}</p>
        <TripPlannerForm
          key={`${guide?.id ?? ''}${startDate}${chosen ? chosen.id + chosen.updatedAt : ''}`}
          canRequest={isGuest}
          plannerEnabled={isPlannerEnabled()}
          guide={guide}
          today={today}
          defaults={chosen ? { title: chosen.title, destination: chosen.destination, details: tripText(chosen), startDate: chosen.startDate, endDate: chosen.endDate, guests: chosen.guests, budget: chosen.budget } : { title: '', destination: '', details: '', startDate, endDate: asked ? startDate : addDays(startDate, 1), guests: explorer?.num_pax ?? 2, budget: null }}
        />
        <section id="my-trips" aria-labelledby="my-trips-title" className="mt-10 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="my-trips-title" className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>My trips</h2>
            <Link href="/trips/new" className="press inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-5 text-sm font-medium text-ink hover:bg-inset"><Plus className="h-4 w-4" /> Write your own</Link>
          </div>
          {savedTrips.length ? <ul className="mt-4 space-y-4">{savedTrips.map((trip) => <SavedTripCard key={trip.id} trip={trip} canRequest={isGuest} />)}</ul> : <p className="mt-3 text-sm text-quiet">Trips you save will appear here, ready to edit.</p>}
        </section>
        {isGuest && <section aria-labelledby="my-requests-title" className="mt-10">
          <h2 id="my-requests-title" className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>My requests</h2>
          {trips.length ? <ul className="mt-4 space-y-4">{trips.map((trip) => <RequestCard key={trip.id} request={trip} />)}</ul> : <p className="mt-3 text-sm text-quiet">Requests you send, and the offers you get, will appear here.</p>}
        </section>}
      </main>
    </div>
  )
}

function SignedOutTrips() {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Plan a trip</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-soft">Plan your days around local tours and guides, save the trip, edit it whenever you like, and ask our guides and agencies for offers.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/auth/login?next=%2Ftrips" className="press inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover">Log in to plan</Link>
          <Link href="/auth/signup" className="press inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-medium text-ink hover:bg-inset">Create an account</Link>
        </div>
      </main>
    </div>
  )
}
