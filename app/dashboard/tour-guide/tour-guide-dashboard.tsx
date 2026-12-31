'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ShieldAlert,
  Star,
  Users,
} from 'lucide-react'
import { respondToAgencyGuideRequest, setAvailability } from './actions'
import { BookingStatusActions } from '@/components/booking-status-actions'
import { monthGrid, WEEKDAYS } from '@/lib/month-grid'
import type { BookingTrip } from '@/lib/trip-types'
import { MetricCard } from '@/components/metric-card'
import type { MonthlyEarnings } from '@/lib/guide-analytics'
import { EarningsAnalytics } from './earnings-analytics'
import { PastJobs, type PastJob } from './past-jobs'
import { JobCorrections, type CorrectableJob, type JobCorrection } from './job-corrections'
import { JobPayments, overduePayments, type PaymentJob } from './job-payments'
import { formatRinggit } from './earnings-format'
import { Certifications, countNeedingRenewal } from './certifications'
import type { Certification } from '@/lib/certifications'
import { GuestBookingModal, type GuestBookingDetails } from './guest-booking-modal'

type Booking = GuestBookingDetails & {
  explorerId: string | null
}

type AgencyRequest = {
  id: string
  start_date: string
  end_date: string
  guest_count: number
  message: string
  offered_rate_rmy: number | null
  agencyName: string
  packageTitle: string | null
}

type Review = { id: string; rating: number; comment: string | null; created_at: string }
type Availability = { date: string; isAvailable: boolean }

const money = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 0 })
const shortDate = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short' })

export function TourGuideDashboard({
  bookings,
  agencyRequests,
  reservedDates,
  reviews,
  availability,
  today,
  totalRevenue,
  totalGuests,
  pastJobs,
  monthlyEarnings,
  localToday,
  assignedTrips,
  certifications,
  renewalRemindersOn,
  correctableJobs,
  corrections,
  paymentJobs,
}: {
  bookings: Booking[]
  agencyRequests: AgencyRequest[]
  reservedDates: string[]
  reviews: Review[]
  availability: Availability[]
  today: string
  totalRevenue: number
  totalGuests: number
  pastJobs: PastJob[]
  monthlyEarnings: MonthlyEarnings[]
  /** Today in Malaysia, the latest date a past job can have. */
  localToday: string
  assignedTrips: BookingTrip[]
  certifications: Certification[]
  renewalRemindersOn: boolean
  correctableJobs: CorrectableJob[]
  corrections: JobCorrection[]
  paymentJobs: PaymentJob[]
}) {
  const upcomingBookings = bookings.filter((booking) => booking.booking_date >= localToday)
  const availableDays = availability.filter((slot) => slot.isAvailable).length
  const initialMonth = new Date(`${today}T12:00:00`)
  const [month, setMonth] = useState(new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1))
  const [availableDates, setAvailableDates] = useState(
    () => new Map(availability.map((slot) => [slot.date, slot.isAvailable])),
  )
  const [calendarError, setCalendarError] = useState('')
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null)
  const bookedDates = new Set(reservedDates)
  const needRenewal = countNeedingRenewal(certifications, localToday)
  const overdue = overduePayments(paymentJobs, localToday)
  const overdueTotal = overdue.reduce((sum, job) => sum + job.amount, 0)

  const dates = monthGrid(month)
  const todayDate = new Date(`${today}T00:00:00`)
  const nextMonthLimit = new Date(todayDate.getFullYear(), todayDate.getMonth() + 12, 1)

  async function toggleDate(dateKey: string, currentlyAvailable: boolean) {
    const newAvailable = !currentlyAvailable
    setAvailableDates((current) => new Map(current).set(dateKey, newAvailable))
    setCalendarError('')
    try {
      await setAvailability(dateKey, newAvailable)
    } catch (error) {
      setAvailableDates((current) => new Map(current).set(dateKey, currentlyAvailable))
      setCalendarError(error instanceof Error ? error.message : 'Could not update this date.')
    }
  }

  return (
    <div className="min-h-screen text-body">
      <main className="page-shell py-8 lg:py-10">
        <h1 className="type-h1 mb-6 text-ink">Dashboard</h1>
        {needRenewal > 0 && (
          <a href="#certifications" className="mb-6 flex items-center gap-4 rounded-2xl border border-line bg-warn px-4 py-4 text-sm text-ink hover:underline">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber" />
            <span>{needRenewal === 1 ? 'One of your certifications needs renewing soon or has expired.' : `${needRenewal} of your certifications need renewing soon or have expired.`} See the dates</span>
          </a>
        )}
        {overdue.length > 0 && (
          <a href="#payments" className="mb-6 flex items-center gap-4 rounded-2xl border border-line bg-bad px-4 py-4 text-sm text-ink hover:underline">
            <AlertTriangle className="h-5 w-5 shrink-0 text-danger" />
            <span>{overdue.length === 1 ? `One job you marked unpaid is past its due date (${formatRinggit(overdueTotal)}).` : `${overdue.length} jobs you marked unpaid are past their due date (${formatRinggit(overdueTotal)} in total).`} See which</span>
          </a>
        )}
        <div className="grid items-start gap-8 xl:grid-cols-2 [&>*]:min-w-0">
        <section id="calendar" aria-label="Availability calendar" className="scroll-mt-24 glass-panel">
          <div className="border-b border-line-soft px-4 sm:px-6 py-4">
            <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-clay" /><h2 className="type-h2 text-ink">Availability calendar</h2></div>
            <p className="mt-1 text-sm text-body">Mark open dates for guests to request. Dates with bookings stay reserved.</p>
          </div>
          <div className="p-4">
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                disabled={month.getFullYear() === todayDate.getFullYear() && month.getMonth() === todayDate.getMonth()}
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                className="grid h-10 w-10 place-items-center border border-line text-ink hover:bg-inset disabled:opacity-30 rounded-full press"
              ><ArrowLeft className="h-4 w-4" /></button>
              <h3 className="type-title text-ink">{new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric' }).format(month)}</h3>
              <button
                type="button"
                aria-label="Next month"
                disabled={month >= nextMonthLimit}
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                className="grid h-10 w-10 place-items-center border border-line text-ink hover:bg-inset disabled:opacity-30 rounded-full press"
              ><ArrowRight className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((day) => <span key={day} className="py-1 text-xs font-medium text-faint">{day}</span>)}
              {dates.map(({ key, date, inMonth }) => {
                const available = availableDates.get(key) === true
                const booked = bookedDates.has(key)
                const past = key < today
                const stateClass = booked
                  ? 'bg-bad text-clay'
                  : available
                    ? 'bg-leaf-fill font-semibold text-white'
                    : 'bg-inset text-body hover:bg-inset'
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!inMonth || past || booked}
                    title={booked ? 'Reserved by a booking' : available ? 'Available, select to close' : 'Unavailable, select to open'}
                    aria-label={`${new Intl.DateTimeFormat('en-MY', { dateStyle: 'full' }).format(date)}${booked ? ', booked' : available ? ', available' : ', unavailable'}`}
                    aria-pressed={available}
                    onClick={() => void toggleDate(key, available)}
                    className={`relative h-10 sm:h-14 rounded-xl text-sm transition-colors ${inMonth ? stateClass : 'invisible'} ${past ? 'opacity-35' : ''}`}
                  >{date.getDate()}</button>
                )
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-line-soft pt-4 text-xs text-soft">
              <Legend color="bg-leaf-fill" label="Available" />
              <Legend color="bg-inset border border-line" label="Closed" />
              <Legend color="bg-bad" label="Booked" />
            </div>
            {calendarError && <p role="alert" className="mt-4 text-sm text-danger">{calendarError}</p>}
          </div>
        </section>

        <section id="bookings" aria-labelledby="bookings-title" className="scroll-mt-24 glass-panel">
          <div className="border-b border-line-soft px-4 sm:px-6 py-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="type-eyebrow text-quiet">Coming up</p>
                <h2 id="bookings-title" className="type-h2 mt-1 text-ink">Upcoming bookings</h2>
              </div>
              <span className="text-sm text-quiet">{upcomingBookings.length} upcoming</span>
            </div>
          </div>
          <div className="divide-y divide-line">
            {bookings.length ? (
              bookings.map((booking) => (
                <div key={booking.id} className="flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{booking.packageTitle}</p>
                    <p className="mt-1 text-xs text-quiet">{shortDate.format(new Date(`${booking.booking_date}T12:00:00`))} · {booking.num_pax} guests</p>
                    {booking.explorerId && (
                      <button
                        type="button"
                        onClick={() => setViewingBooking(booking)}
                        className="mt-1 inline-flex items-center gap-1 text-xs text-leaf hover:underline"
                      >
                        View guest <Users className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/bookings/${booking.id}`} aria-label={`Trip plan for ${booking.packageTitle}`} className="press inline-flex h-10 items-center rounded-full border border-line px-4 text-xs font-medium text-ink hover:bg-inset">Trip plan</Link>
                    <BookingStatusActions bookingId={booking.id} status={booking.status} date={booking.booking_date} today={localToday} />
                  </div>
                </div>
              ))
            ) : <div className="px-4 sm:px-6 py-8 text-center text-sm text-quiet">New booking requests will appear here.</div>}
          </div>
        </section>

        </div>

        <div className="mt-8 grid items-start gap-8 xl:grid-cols-2 [&>*]:min-w-0">
        <section aria-labelledby="agency-requests-title" className="glass-panel">
          <div className="border-b border-line-soft px-4 sm:px-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="type-eyebrow text-clay">Agency coordination</p>
                <h2 id="agency-requests-title" className="type-h2 mt-1 text-ink">Guide requests</h2>
              </div>
            </div>
          </div>
          {assignedTrips.length > 0 && (
            <ul aria-label="Trips you guide for agencies" className="divide-y divide-line border-b border-line-soft">
              {assignedTrips.map((trip) => (
                <li key={trip.id} className="flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-4">
                  <div><p className="text-sm font-medium text-ink">{trip.title}</p><p className="mt-1 text-xs text-quiet">You are guiding this for {trip.hostName ?? 'an agency'} · {shortDate.format(new Date(`${trip.date}T12:00:00`))} · {trip.guests} guests</p></div>
                  <Link href={`/bookings/${trip.id}`} aria-label={`Trip plan for ${trip.title}`} className="press inline-flex h-10 items-center rounded-full border border-line px-4 text-xs font-medium text-ink hover:bg-inset">Trip plan</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="divide-y divide-line">
            {agencyRequests.length ? (
              agencyRequests.map((request) => (
                <article key={request.id} className="py-4 px-4 sm:px-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-ink">{request.agencyName}{request.packageTitle ? ` · ${request.packageTitle}` : ''}</p>
                      <p className="mt-1 text-xs text-quiet">{shortDate.format(new Date(`${request.start_date}T12:00:00`))} – {shortDate.format(new Date(`${request.end_date}T12:00:00`))} · {request.guest_count} guests</p>
                      {request.offered_rate_rmy !== null && <p className="mt-1 text-xs text-quiet">Offered RM {money.format(request.offered_rate_rmy)}</p>}
                      {request.message && <p className="mt-2 text-sm text-soft">{request.message}</p>}
                    </div>
                    <div className="mt-4 flex gap-2">
                      <form action={respondToAgencyGuideRequest.bind(null, request.id, 'accepted')}>
                        <button type="submit" className="inline-flex h-8 items-center gap-2 bg-leaf-fill px-3 text-xs font-medium text-white hover:bg-leaf-hover rounded-full press"><Check className="h-4 w-4" />Accept</button>
                      </form>
                      <form action={respondToAgencyGuideRequest.bind(null, request.id, 'declined')}>
                        <button type="submit" className="h-8 border border-danger px-3 text-xs font-medium text-danger hover:bg-bad rounded-full press">Decline</button>
                      </form>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="px-4 sm:px-6 py-8 text-center text-sm text-quiet">Agency booking requests will appear here.</div>
            )}
          </div>
        </section>

        <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-24 glass-panel">
          <div className="px-4 sm:px-6 py-4 border-b border-line-soft">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="type-eyebrow text-clay">Explorer feedback</p>
                <h2 id="reviews-title" className="type-h2 mt-1 text-ink">Recent reviews</h2>
              </div>
              <p className="text-sm text-quiet">{reviews.length} total reviews</p>
            </div>
          </div>
          <div className="divide-y divide-line">
            {reviews.length ? (
              reviews.map((review) => (
                <article key={review.id} className="px-4 sm:px-6 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-medium text-body">Guest review</span>
                    <span className="flex items-center gap-1 text-sm font-medium text-amber"><Star className="h-4 w-4 fill-coral text-coral" /> {review.rating}/5</span>
                  </div>
                  <p className="mt-4 min-h-10 text-sm leading-5 text-soft">{review.comment || 'This guest left a rating without a written comment.'}</p>
                  <p className="mt-4 text-xs text-faint">{shortDate.format(new Date(review.created_at))}</p>
                </article>
              ))
            ) : (
              <div className="px-4 sm:px-6 py-8 text-center text-sm text-quiet">Your guest reviews will appear here after completed tours.</div>
            )}
          </div>
        </section>

        </div>

        <Certifications certifications={certifications} today={localToday} remindersOn={renewalRemindersOn} />

        <section aria-labelledby="analytics-heading" className="mt-12">
          <h2 id="analytics-heading" className="type-h2 text-ink">Analytics</h2>
          <div className="mt-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
              <MetricCard
                href="#bookings"
                label="Upcoming bookings"
                value={upcomingBookings.length}
                detail={upcomingBookings[0] ? `Next ${shortDate.format(new Date(`${upcomingBookings[0].booking_date}T12:00:00`))}` : 'No upcoming dates'}
              />
              <MetricCard
                href="#calendar"
                label="Available dates"
                value={availableDays}
                detail="Marked on calendar"
              />
              <MetricCard
                href="#bookings"
                label="Total revenue"
                value={`RM ${money.format(totalRevenue)}`}
                detail="From upcoming bookings"
              />
              <MetricCard
                href="#bookings"
                label="Total guests"
                value={totalGuests}
                detail="Across upcoming bookings"
              />
              <MetricCard
                href="#reviews"
                label="Guest reviews"
                value={reviews.length}
                detail="Recent feedback"
              />
            </div>
          </div>
          <EarningsAnalytics months={monthlyEarnings} />
          <JobPayments jobs={paymentJobs} today={localToday} />
          <JobCorrections jobs={correctableJobs} corrections={corrections} />
          <PastJobs jobs={pastJobs} today={localToday} />
        </section>
      </main>

      <GuestBookingModal booking={viewingBooking} onClose={() => setViewingBooking(null)} />
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-2"><span className={`h-3 w-3 ${color}`} />{label}</span>
}
