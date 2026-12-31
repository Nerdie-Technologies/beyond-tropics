import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { buildMonthlyEarnings, firstMonthStart, malaysiaToday } from '@/lib/guide-analytics'
import { TourGuideDashboard } from './tour-guide-dashboard'
import type { CorrectableJob } from './job-corrections'
import type { PaymentJob } from './job-payments'

async function getBookingChats(supabase: Awaited<ReturnType<typeof getSupabase>>, bookingIds: string[]) {
  const { data: conversations } = bookingIds.length
    ? await supabase.from('conversations').select('id, booking_id').in('booking_id', bookingIds)
    : { data: [] as { id: string; booking_id: string }[] }
  const conversationIds = (conversations ?? []).map((conversation) => conversation.id)
  const { data: agencyParticipants } = conversationIds.length
    ? await supabase.from('conversation_participants').select('conversation_id').in('conversation_id', conversationIds).eq('participant_role', 'agency')
    : { data: [] as { conversation_id: string }[] }
  return {
    conversationIdByBooking: new Map((conversations ?? []).map((conversation) => [conversation.booking_id, conversation.id])),
    conversationsWithAgency: new Set((agencyParticipants ?? []).map((row) => row.conversation_id)),
  }
}

export default async function TourGuideDashboardPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide')

  const today = new Date().toISOString().slice(0, 10)
  const localToday = malaysiaToday()
  const earningsSince = firstMonthStart(localToday)
  const [profile, bookingsResult, reservedDatesResult, reviewsResult, availabilityResult, agencyRequestsResult, pastJobsResult, finishedToursResult, agencyJobsResult, certificationsResult, correctionsResult, upcomingToursResult, upcomingAgencyJobsResult, paymentsResult] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('bookings')
      .select('id, package_id, title, booking_date, num_pax, total_price_rmy, status, payment_status, explorer_id')
      .eq('tg_id', user.id)
      .in('status', ['pending', 'confirmed'])
      // Confirmed tours stay listed after their date until marked complete.
      .or(`booking_date.gte.${localToday},status.eq.confirmed`)
      .order('booking_date', { ascending: true })
      .limit(40),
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
    supabase
      .from('guide_past_jobs')
      .select('id, title, job_date, location, client_name, guest_count, earnings_rmy')
      .eq('tour_guide_id', user.id)
      .order('job_date', { ascending: false }),
    // Past tours: completed ones count towards earnings; confirmed ones are
    // listed too so the guide can mark either cancelled if it did not happen.
    supabase
      .from('bookings')
      .select('id, package_id, title, booking_date, num_pax, tg_payout_rmy, status, agency_id')
      .eq('tg_id', user.id)
      .in('status', ['completed', 'confirmed'])
      .gte('booking_date', earningsSince)
      .lte('booking_date', localToday)
      .order('booking_date', { ascending: false }),
    // Accepted agency jobs that have started; they count once they have ended.
    supabase
      .from('agency_guide_requests')
      .select('id, agency_id, package_id, start_date, end_date, guest_count, offered_rate_rmy')
      .eq('tour_guide_id', user.id)
      .eq('status', 'accepted')
      .gte('end_date', earningsSince)
      .lte('start_date', localToday)
      .order('end_date', { ascending: false }),
    supabase
      .from('guide_certifications')
      .select('id, name, issuer, reference_number, issued_on, expires_on, remind_days_before, notes, created_at')
      .eq('tour_guide_id', user.id)
      .order('expires_on', { ascending: true, nullsFirst: false }),
    supabase
      .from('job_corrections')
      .select('id, booking_id, request_id, job_date, job_title, previous_status, earnings_rmy, reason, created_at, flagged_at, flag_note, undone_at')
      .eq('tour_guide_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30),
    // Upcoming jobs, so the guide can mark ones paid in advance.
    supabase
      .from('bookings')
      .select('id, package_id, title, booking_date, num_pax, tg_payout_rmy, agency_id')
      .eq('tg_id', user.id)
      .eq('status', 'confirmed')
      .gt('booking_date', localToday)
      .order('booking_date', { ascending: true })
      .limit(100),
    supabase
      .from('agency_guide_requests')
      .select('id, agency_id, package_id, start_date, end_date, guest_count, offered_rate_rmy')
      .eq('tour_guide_id', user.id)
      .eq('status', 'accepted')
      .gt('start_date', localToday)
      .order('start_date', { ascending: true })
      .limit(100),
    supabase
      .from('guide_job_payments')
      .select('booking_id, request_id, past_job_id, status, due_on, paid_on, note')
      .eq('tour_guide_id', user.id),
  ])
  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  // Agency trips this guide accepted and was assigned to.
  const { data: assignments } = await supabase.from('agency_guide_requests').select('booking_id').eq('tour_guide_id', user.id).eq('status', 'accepted').not('booking_id', 'is', null).gte('end_date', localToday).order('start_date', { ascending: true }).limit(20)
  const assignedTrips = (await Promise.all([...new Set((assignments ?? []).flatMap((row) => row.booking_id ?? []))].map((id) => supabase.rpc('booking_trip', { p_booking_id: id }))))
    .flatMap(({ data }) => data && (data.status === 'pending' || data.status === 'confirmed') ? [data] : [])

  const finishedTours = finishedToursResult.data ?? []
  const agencyJobs = agencyJobsResult.data ?? []
  const upcomingTours = upcomingToursResult.data ?? []
  const upcomingAgencyJobs = upcomingAgencyJobsResult.data ?? []
  const packageIds = [...new Set([...(bookingsResult.data ?? []), ...(agencyRequestsResult.data ?? []), ...finishedTours, ...agencyJobs, ...upcomingTours, ...upcomingAgencyJobs].flatMap((row) => row.package_id ?? []))]
  const explorerIds = [...new Set((bookingsResult.data ?? []).map((booking) => booking.explorer_id).filter(Boolean))]
  const bookingIds = (bookingsResult.data ?? []).map((booking) => booking.id)
  const agencyIds = [...new Set([...(agencyRequestsResult.data ?? []), ...agencyJobs, ...upcomingAgencyJobs, ...finishedTours, ...upcomingTours].flatMap((row) => row.agency_id ?? []))]

  // Each lookup stays separate so a failure in one never affects the
  // bookings list itself, but they all run at the same time.
  const [{ data: explorerProfiles }, { data: explorerProfileRows }, { data: explorerPhoneRows }, chats, { data: agencyProfiles }, { data: packageRows }] = await Promise.all([
    supabase
      .from('explorers')
      .select('id, age, country, travel_style, planned_visit_date, search_destinations, group_type, group_age_range, dietary_requirements, special_requirements, budget_per_person_rmy, num_pax')
      .in('id', explorerIds),
    supabase.from('profiles').select('id, full_name, avatar_url').in('id', explorerIds),
    supabase.from('profiles').select('id, phone').in('id', explorerIds),
    getBookingChats(supabase, bookingIds),
    supabase.from('tour_agency_public_profiles').select('id, agency_name').in('id', agencyIds),
    supabase.from('tour_packages').select('id, title').in('id', packageIds),
  ])
  const packageTitleById = new Map((packageRows ?? []).map((pkg) => [pkg.id, pkg.title]))
  const explorerById = new Map((explorerProfiles ?? []).map((e) => [e.id, e]))
  const explorerProfileById = new Map((explorerProfileRows ?? []).map((p) => [p.id, p]))
  const explorerPhoneById = new Map((explorerPhoneRows ?? []).map((p) => [p.id, p.phone]))
  const { conversationIdByBooking, conversationsWithAgency } = chats

  const bookings = (bookingsResult.data ?? []).map((booking) => {
    const explorer = explorerById.get(booking.explorer_id)
    const explorerProfile = explorerProfileById.get(booking.explorer_id)
    return {
      ...booking,
      explorerId: booking.explorer_id,
      packageTitle: booking.title ?? packageTitleById.get(booking.package_id ?? '') ?? 'Tour package',
      guestName: explorerProfile?.full_name ?? 'Guest',
      guestAvatarUrl: explorerProfile?.avatar_url ?? null,
      guestCountry: explorer?.country ?? null,
      guestTravelStyle: explorer?.travel_style ?? null,
      guestNumPax: explorer?.num_pax ?? booking.num_pax,
      guest: {
        age: explorer?.age ?? null,
        phone: explorerPhoneById.get(booking.explorer_id) ?? null,
        plannedVisitDate: explorer?.planned_visit_date ?? null,
        destinations: explorer?.search_destinations ?? [],
        groupType: explorer?.group_type ?? null,
        groupAgeRange: explorer?.group_age_range ?? null,
        dietary: explorer?.dietary_requirements ?? null,
        specialRequirements: explorer?.special_requirements ?? null,
        budgetPerPerson: explorer?.budget_per_person_rmy ?? null,
      },
      conversationId: conversationIdByBooking.get(booking.id) ?? null,
      chatIncludesAgency: conversationsWithAgency.has(conversationIdByBooking.get(booking.id) ?? ''),
    }
  })

  const agencyNameById = new Map((agencyProfiles ?? []).map((agency) => [agency.id, agency.agency_name]))
  const agencyRequests = (agencyRequestsResult.data ?? []).map((request) => ({
    ...request,
    agencyName: agencyNameById.get(request.agency_id) ?? 'Travel agency',
    packageTitle: request.package_id ? packageTitleById.get(request.package_id) ?? 'Selected guide package' : null,
  }))

  const upcomingBookings = bookings.filter((booking) => booking.booking_date >= localToday)
  const totalRevenue = upcomingBookings.reduce((sum, b) => sum + Number(b.total_price_rmy), 0)
  const totalGuests = upcomingBookings.reduce((sum, b) => sum + b.num_pax, 0)

  const availability = (availabilityResult.data ?? []).map((slot) => ({
    date: slot.available_date,
    isAvailable: slot.is_available,
  }))
  const reviews = reviewsResult.data ?? []

  const pastJobs = pastJobsResult.data ?? []
  const monthlyEarnings = buildMonthlyEarnings(localToday, {
    tours: finishedTours.filter((tour) => tour.status === 'completed').map((tour) => ({ date: tour.booking_date, amount: Number(tour.tg_payout_rmy) })),
    agency: agencyJobs.filter((job) => job.end_date < localToday).map((job) => ({ date: job.end_date, amount: Number(job.offered_rate_rmy ?? 0) })),
    logged: pastJobs.map((job) => ({ date: job.job_date, amount: Number(job.earnings_rmy) })),
  })

  // Past jobs the guide can mark cancelled, newest first.
  const correctableJobs: CorrectableJob[] = [
    ...finishedTours.map((tour): CorrectableJob => ({
      kind: 'booking',
      id: tour.id,
      title: tour.title ?? packageTitleById.get(tour.package_id ?? '') ?? 'Tour package',
      date: tour.booking_date,
      detail: `${tour.num_pax} ${tour.num_pax === 1 ? 'guest' : 'guests'}`,
      amount: Number(tour.tg_payout_rmy),
      counted: tour.status === 'completed',
      state: tour.status === 'completed' ? 'Completed' : 'Not marked complete',
    })),
    ...agencyJobs.map((job): CorrectableJob => ({
      kind: 'agency',
      id: job.id,
      title: job.package_id ? packageTitleById.get(job.package_id) ?? 'Agency job' : 'Agency job',
      date: job.end_date,
      detail: [agencyNameById.get(job.agency_id) ?? 'Travel agency', `${job.guest_count} ${job.guest_count === 1 ? 'guest' : 'guests'}`].join(' · '),
      amount: Number(job.offered_rate_rmy ?? 0),
      counted: job.end_date < localToday,
      state: job.end_date < localToday ? 'Counted as done' : 'Under way',
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  // Every job the guide can mark paid or unpaid: the last 12 months and upcoming.
  const paymentByJob = new Map((paymentsResult.data ?? []).map((row) => [row.booking_id ?? row.request_id ?? row.past_job_id ?? '', {
    status: row.status, due_on: row.due_on, paid_on: row.paid_on, note: row.note,
  }]))
  const guests = (count: number) => `${count} ${count === 1 ? 'guest' : 'guests'}`
  const paymentJobs: PaymentJob[] = [
    ...[...finishedTours, ...upcomingTours].map((tour): PaymentJob => ({
      kind: 'booking',
      id: tour.id,
      title: tour.title ?? packageTitleById.get(tour.package_id ?? '') ?? 'Tour package',
      date: tour.booking_date,
      payer: tour.agency_id ? agencyNameById.get(tour.agency_id) ?? 'Travel agency' : '',
      detail: [guests(tour.num_pax), tour.booking_date > localToday && 'Upcoming', 'status' in tour && tour.status === 'confirmed' && tour.booking_date <= localToday && 'Not marked complete'].filter(Boolean).join(' · '),
      amount: Number(tour.tg_payout_rmy),
      sharedWithAgency: Boolean(tour.agency_id),
      payment: paymentByJob.get(tour.id) ?? null,
    })),
    ...[...agencyJobs, ...upcomingAgencyJobs].map((job): PaymentJob => ({
      kind: 'agency',
      id: job.id,
      title: job.package_id ? packageTitleById.get(job.package_id) ?? 'Agency job' : 'Agency job',
      date: job.end_date,
      payer: agencyNameById.get(job.agency_id) ?? 'Travel agency',
      detail: [guests(job.guest_count), job.end_date >= localToday && (job.start_date > localToday ? 'Upcoming' : 'Under way')].filter(Boolean).join(' · '),
      amount: Number(job.offered_rate_rmy ?? 0),
      sharedWithAgency: true,
      payment: paymentByJob.get(job.id) ?? null,
    })),
    ...pastJobs.filter((job) => job.job_date >= earningsSince).map((job): PaymentJob => ({
      kind: 'logged',
      id: job.id,
      title: job.title,
      date: job.job_date,
      payer: job.client_name,
      detail: job.guest_count ? guests(job.guest_count) : '',
      amount: Number(job.earnings_rmy),
      sharedWithAgency: false,
      payment: paymentByJob.get(job.id) ?? null,
    })),
  ]

  return (
    <>
      <AppHeader />
      <TourGuideDashboard
        bookings={bookings}
        agencyRequests={agencyRequests}
        reservedDates={[...new Set((reservedDatesResult.data ?? []).map((booking) => booking.booking_date))]}
        reviews={reviews}
        availability={availability}
        today={today}
        totalRevenue={totalRevenue}
        totalGuests={totalGuests}
        pastJobs={pastJobs}
        monthlyEarnings={monthlyEarnings}
        localToday={localToday}
        assignedTrips={assignedTrips}
        certifications={certificationsResult.data ?? []}
        renewalRemindersOn={user.notificationPrefs.renewals}
        correctableJobs={correctableJobs}
        corrections={(correctionsResult.data ?? []).map((row) => ({ ...row, earnings_rmy: Number(row.earnings_rmy) }))}
        paymentJobs={paymentJobs}
      />
    </>
  )
}
