import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { TourGuideDashboard } from './tour-guide-dashboard'

export const instant = false

type ItineraryStop = string | { name?: string; label?: string }

function getItinerary(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((stop: ItineraryStop) => typeof stop === 'string' ? stop : stop.name ?? stop.label ?? '')
    .filter(Boolean)
}

export default async function TourGuideDashboardPage() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  const today = new Date().toISOString().slice(0, 10)
  const [packagesResult, bookingsResult, reservedDatesResult, reviewsResult, availabilityResult, agencyRequestsResult] = await Promise.all([
    supabase
      .from('tour_packages')
      .select('id, title, description, location, base_price_rmy, duration_hours, max_group_size, itinerary_summary, cover_image_url, is_active, created_at')
      .eq('tg_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('bookings')
      .select('id, package_id, booking_date, num_pax, total_price_rmy, status, payment_status, explorer_id')
      .eq('tg_id', user.id)
      .gte('booking_date', today)
      .in('status', ['pending', 'confirmed'])
      .order('booking_date', { ascending: true })
      .limit(12),
    supabase
      .from('bookings')
      .select('booking_date')
      .eq('tg_id', user.id)
      .gte('booking_date', today)
      .in('status', ['pending', 'confirmed']),
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at')
      .eq('reviewee_id', user.id)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('tour_guide_availability')
      .select('available_date, is_available')
      .eq('tg_id', user.id)
      .gte('available_date', today),
    supabase
      .from('agency_guide_requests')
      .select('id, agency_id, package_id, start_date, end_date, guest_count, message, offered_rate_rmy, created_at')
      .eq('tour_guide_id', user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  ])

  const packages = (packagesResult.data ?? []).map((pkg) => ({
    ...pkg,
    itinerary: getItinerary(pkg.itinerary_summary),
  }))
  const packageTitleById = new Map(packages.map((pkg) => [pkg.id, pkg.title]))

  const explorerIds = [...new Set((bookingsResult.data ?? []).map((booking) => booking.explorer_id).filter(Boolean))]
  const { data: explorerProfiles } = explorerIds.length
    ? await supabase
        .from('explorers')
        .select('id, age, country, travel_style, planned_visit_date, search_destinations, group_type, num_pax')
        .in('id', explorerIds)
    : { data: [] as { id: string; age: number | null; country: string | null; travel_style: string | null; planned_visit_date: string | null; search_destinations: string[] | null; group_type: string | null; num_pax: number }[] }
  const explorerById = new Map((explorerProfiles ?? []).map((e) => [e.id, e]))

  const { data: explorerProfileRows } = explorerIds.length
    ? await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', explorerIds)
    : { data: [] as { id: string; full_name: string | null; avatar_url: string | null }[] }
  const explorerProfileById = new Map((explorerProfileRows ?? []).map((p) => [p.id, p]))

  const bookings = (bookingsResult.data ?? []).map((booking) => {
    const explorer = explorerById.get(booking.explorer_id)
    const explorerProfile = explorerProfileById.get(booking.explorer_id)
    return {
      ...booking,
      explorerId: booking.explorer_id,
      packageTitle: packageTitleById.get(booking.package_id) ?? 'Tour package',
      guestName: explorerProfile?.full_name ?? 'Guest',
      guestAvatarUrl: explorerProfile?.avatar_url ?? null,
      guestCountry: explorer?.country ?? null,
      guestTravelStyle: explorer?.travel_style ?? null,
      guestNumPax: explorer?.num_pax ?? booking.num_pax,
    }
  })

  const agencyIds = [...new Set((agencyRequestsResult.data ?? []).map((request) => request.agency_id))]
  const { data: agencyProfiles } = agencyIds.length
    ? await supabase.from('tour_agency_public_profiles').select('id, agency_name').in('id', agencyIds)
    : { data: [] as { id: string; agency_name: string }[] }
  const agencyNameById = new Map((agencyProfiles ?? []).map((agency) => [agency.id, agency.agency_name]))
  const agencyRequests = (agencyRequestsResult.data ?? []).map((request) => ({
    ...request,
    agencyName: agencyNameById.get(request.agency_id) ?? 'Travel agency',
    packageTitle: request.package_id ? packageTitleById.get(request.package_id) ?? 'Selected guide package' : null,
  }))

  const totalRevenue = bookings.reduce((sum, b) => sum + Number(b.total_price_rmy), 0)
  const totalGuests = bookings.reduce((sum, b) => sum + b.num_pax, 0)

  return (
    <TourGuideDashboard
      packages={packages}
      bookings={bookings}
      agencyRequests={agencyRequests}
      reservedDates={[...new Set((reservedDatesResult.data ?? []).map((booking) => booking.booking_date))]}
      reviews={reviewsResult.data ?? []}
      availability={(availabilityResult.data ?? []).map((slot) => ({
        date: slot.available_date,
        isAvailable: slot.is_available,
      }))}
      today={today}
      totalRevenue={totalRevenue}
      totalGuests={totalGuests}
    />
  )
}
