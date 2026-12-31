import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { firstMonthStart, malaysiaToday } from '@/lib/guide-analytics'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AgencyDashboard, type GuestRequest, type GuideOption, type GuideRequestRow } from './agency-dashboard'
import { tourPhotoUrl } from '@/lib/tour-photos'
import type { PackageItem } from './package-manager'
import type { AgencyJobCorrection } from './job-corrections-panel'
import type { AgencyUnpaidJob } from './guide-payments-panel'

export default async function AgencyDashboardPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fagency')

  const today = malaysiaToday()
  const [profile, { data: agency }, packagesResult, guidesResult, requestsResult, reviewsResult, guestBookingsResult, correctionsResult, unpaidResult] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('agencies')
      .select('agency_name, registration_number, company_bio, application_status')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('tour_packages')
      .select('id, title, description, location, base_price_rmy, duration_hours, max_group_size, itinerary_summary, cover_image_url, is_active, kind, trail_days, muslim_friendly, created_at')
      .eq('agency_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('tour_guide_public_details')
      .select('id, full_name, avatar_url, average_rating, total_reviews, badge_languages')
      .order('full_name', { ascending: true })
      .limit(40),
    supabase
      .from('agency_guide_requests')
      .select('id, tour_guide_id, package_id, booking_id, start_date, end_date, guest_count, message, offered_rate_rmy, status, created_at')
      .eq('agency_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at')
      .eq('reviewee_id', user.id)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('bookings')
      .select('id, package_id, title, booking_date, num_pax, status')
      .eq('agency_id', user.id)
      .in('status', ['pending', 'confirmed'])
      // Confirmed tours stay listed after their date until marked complete.
      .or(`booking_date.gte.${today},status.eq.confirmed`)
      .order('booking_date', { ascending: true }),
    supabase
      .from('job_corrections')
      .select('id, tour_guide_id, request_id, job_title, job_date, previous_status, earnings_rmy, was_paid, reason, created_at, flagged_at, flag_note, undone_at')
      .eq('agency_id', user.id)
      .gte('job_date', firstMonthStart(today))
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('guide_job_payments')
      .select('id, tour_guide_id, booking_id, request_id, job_title, job_date, amount_rmy, due_on, note')
      .eq('agency_id', user.id)
      .eq('status', 'unpaid')
      .order('due_on', { ascending: true })
      .limit(100),
  ])
  if (profile?.role !== 'agency') redirect('/onboarding')
  if (!agency) redirect('/onboarding/agency')

  const guideIds = (guidesResult.data ?? []).map((guide) => guide.id)
  const correctionRows = correctionsResult.data ?? []
  const guestBookings = guestBookingsResult.data ?? []
  const unpaidRows = unpaidResult.data ?? []
  const unpaidBookingIds = unpaidRows.flatMap((row) => row.booking_id ?? [])
  const [{ data: guidePackages }, { data: freeGuides }, { data: correctionGuides }, { data: unpaidBookings }] = await Promise.all([
    supabase
      .from('tour_packages')
      .select('id, tg_id, title')
      .eq('is_active', true)
      .in('tg_id', guideIds),
    supabase
      .from('tour_guide_public_availability')
      .select('tour_guide_id, available_date')
      .in('available_date', [...new Set(guestBookings.map((booking) => booking.booking_date))]),
    supabase
      .from('tour_guide_public_details')
      .select('id, full_name')
      .in('id', [...new Set([...correctionRows, ...unpaidRows].map((row) => row.tour_guide_id))]),
    supabase.from('bookings').select('id, status').in('id', unpaidBookingIds),
  ])

  // Read on their own, so the package list still loads if the photos column is missing.
  const { data: photoRows } = await supabase.from('tour_packages').select('id, photos').eq('agency_id', user.id)
  const photosById = new Map((photoRows ?? []).map((row) => [row.id, row.photos ?? []]))
  const packages: PackageItem[] = (packagesResult.data ?? []).map((pkg) => ({
    ...pkg,
    photos: (photosById.get(pkg.id) ?? []).map((path) => ({ path, url: tourPhotoUrl(path) })),
    itinerary: (() => {
      if (!Array.isArray(pkg.itinerary_summary)) return []
      return pkg.itinerary_summary
        .map((stop: { name?: string; label?: string } | string) => typeof stop === 'string' ? stop : stop.name ?? stop.label ?? '')
        .filter(Boolean)
    })(),
  }))
  const guideOptions: GuideOption[] = (guidesResult.data ?? []).map((guide) => ({
    id: guide.id,
    name: guide.full_name ?? 'Local tour guide',
    avatarUrl: guide.avatar_url,
    rating: Number(guide.average_rating),
    reviewCount: guide.total_reviews,
    languages: guide.badge_languages,
    packages: (guidePackages ?? [])
      .filter((pkg) => pkg.tg_id === guide.id)
      .map((pkg) => ({ id: pkg.id, title: pkg.title })),
  }))
  const guideById = new Map(guideOptions.map((guide) => [guide.id, guide.name]))
  const packageById = new Map([
    ...packages.map((pkg) => [pkg.id, pkg.title] as const),
    ...(guidePackages ?? []).map((pkg) => [pkg.id, pkg.title] as const),
  ])
  const requests: GuideRequestRow[] = (requestsResult.data ?? []).map((request) => ({
    ...request,
    guideName: guideById.get(request.tour_guide_id) ?? 'Tour guide',
    packageTitle: request.package_id ? packageById.get(request.package_id) ?? 'Selected package' : null,
  }))

  const guestRequests: GuestRequest[] = guestBookings.map((booking) => ({
    id: booking.id,
    date: booking.booking_date,
    guests: booking.num_pax,
    status: booking.status,
    packageTitle: booking.title ?? packageById.get(booking.package_id ?? '') ?? 'Tour package',
    freeGuideIds: (freeGuides ?? []).filter((slot) => slot.available_date === booking.booking_date).map((slot) => slot.tour_guide_id),
  }))

  const correctionGuideNames = new Map((correctionGuides ?? []).map((guide) => [guide.id, guide.full_name]))
  const corrections: AgencyJobCorrection[] = correctionRows.map((row) => ({
    id: row.id,
    guideName: correctionGuideNames.get(row.tour_guide_id) ?? guideById.get(row.tour_guide_id) ?? 'Tour guide',
    job_title: row.job_title,
    job_date: row.job_date,
    previous_status: row.previous_status,
    earnings_rmy: Number(row.earnings_rmy),
    was_paid: row.was_paid,
    reason: row.reason,
    created_at: row.created_at,
    flagged_at: row.flagged_at,
    flag_note: row.flag_note,
    undone_at: row.undone_at,
    isAgencyJob: row.request_id !== null,
  }))

  // Jobs since marked cancelled no longer count as owed.
  const liveRequestIds = new Set((requestsResult.data ?? []).filter((request) => request.status === 'accepted').map((request) => request.id))
  const liveBookingIds = new Set((unpaidBookings ?? []).filter((booking) => booking.status === 'confirmed' || booking.status === 'completed').map((booking) => booking.id))
  const unpaidJobs: AgencyUnpaidJob[] = unpaidRows
    .filter((row) => (row.request_id ? liveRequestIds.has(row.request_id) : liveBookingIds.has(row.booking_id ?? '')))
    .map((row) => ({
      id: row.id,
      guideName: correctionGuideNames.get(row.tour_guide_id) ?? guideById.get(row.tour_guide_id) ?? 'Tour guide',
      jobTitle: row.job_title || 'Job',
      jobDate: row.job_date,
      amount: Number(row.amount_rmy),
      dueOn: row.due_on,
      note: row.note,
      isAgencyJob: row.request_id !== null,
    }))

  const publishedPackages = packages.filter((pkg) => pkg.is_active).length
  const pendingRequests = requests.filter((request) => request.status === 'pending').length

  return (
    <>
      <AppHeader />
      <AgencyDashboard
        agency={{
          id: user.id,
          name: agency.agency_name,
          applicationStatus: agency.application_status,
        }}
        packages={packages}
        guides={guideOptions}
        requests={requests}
        guestRequests={guestRequests}
        today={today}
        reviews={reviewsResult.data ?? []}
        publishedPackages={publishedPackages}
        pendingRequests={pendingRequests}
        corrections={corrections}
        unpaidJobs={unpaidJobs}
      />
    </>
  )
}
