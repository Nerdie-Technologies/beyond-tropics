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
    .select('role, full_name, avatar_url')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  const { data: guide } = await supabase
    .from('tour_guides')
    .select('tg_license_number, badge_languages, employment_type, target_markets, bio, verification_status, average_rating, total_reviews')
    .eq('id', user.id)
    .maybeSingle()

  if (!guide) redirect('/onboarding/tour-guide')

  const today = new Date().toISOString().slice(0, 10)
  const [packagesResult, bookingsResult, reservedDatesResult, reviewsResult, availabilityResult] = await Promise.all([
    supabase
      .from('tour_packages')
      .select('id, title, description, location, base_price_rmy, duration_hours, max_group_size, itinerary_summary, cover_image_url, is_active, created_at')
      .eq('tg_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('bookings')
      .select('id, package_id, booking_date, num_pax, total_price_rmy, status, payment_status')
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
  ])

  const packages = (packagesResult.data ?? []).map((pkg) => ({
    ...pkg,
    itinerary: getItinerary(pkg.itinerary_summary),
  }))
  const packageTitleById = new Map(packages.map((pkg) => [pkg.id, pkg.title]))
  const bookings = (bookingsResult.data ?? []).map((booking) => ({
    ...booking,
    packageTitle: packageTitleById.get(booking.package_id) ?? 'Tour package',
  }))

  return (
    <TourGuideDashboard
      guide={{
        name: profile.full_name ?? 'Tour guide',
        avatarUrl: profile.avatar_url,
        license: guide.tg_license_number,
        languages: guide.badge_languages,
        employment: guide.employment_type,
        markets: guide.target_markets,
        bio: guide.bio,
        verification: guide.verification_status,
        rating: Number(guide.average_rating),
        reviewCount: guide.total_reviews,
      }}
      packages={packages}
      bookings={bookings}
      reservedDates={[...new Set((reservedDatesResult.data ?? []).map((booking) => booking.booking_date))]}
      reviews={reviewsResult.data ?? []}
      availability={(availabilityResult.data ?? []).map((slot) => ({
        date: slot.available_date,
        isAvailable: slot.is_available,
      }))}
      today={today}
    />
  )
}
