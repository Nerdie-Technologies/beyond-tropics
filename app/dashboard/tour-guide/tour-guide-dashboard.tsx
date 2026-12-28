'use client'

import Link from 'next/link'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useActionState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { respondToAgencyGuideRequest, setAvailability } from './actions'
import {
  createPackage,
  deletePackage,
  setPackageActive,
  updatePackage,
  type DashboardActionState,
} from '../package-actions'
import { SignOutButton } from '@/components/sign-out-button'
import { MetricCard } from '@/components/metric-card'
import { PackageCarousel } from '@/components/package-carousel'
import { GlassCard } from '@/components/liquid-glass'
import { Modal } from '@/components/modal'
import { GuestBookingModal, type GuestBookingDetails } from './guest-booking-modal'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'

export type PackageItem = {
  id: string
  title: string
  description: string | null
  location: string
  base_price_rmy: number
  duration_hours: number
  max_group_size: number
  itinerary: string[]
  cover_image_url: string | null
  is_active: boolean
  created_at: string
}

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

const initialActionState: DashboardActionState = {}
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const money = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 0 })
const shortDate = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short' })

export function TourGuideDashboard({
  packages,
  bookings,
  agencyRequests,
  reservedDates,
  reviews,
  availability,
  today,
  totalRevenue,
  totalGuests,
  sparklines,
}: {
  packages: PackageItem[]
  bookings: Booking[]
  agencyRequests: AgencyRequest[]
  reservedDates: string[]
  reviews: Review[]
  availability: Availability[]
  today: string
  totalRevenue: number
  totalGuests: number
  sparklines?: {
    revenue: number[]
    bookings: number[]
    available: number[]
    reviews: number[]
  }
}) {
  const activePackages = packages.filter((pkg) => pkg.is_active).length
  const availableDays = availability.filter((slot) => slot.isAvailable).length
  const initialMonth = new Date(`${today}T12:00:00`)
  const [month, setMonth] = useState(new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1))
  const [availableDates, setAvailableDates] = useState(
    () => new Map(availability.map((slot) => [slot.date, slot.isAvailable])),
  )
  const [calendarError, setCalendarError] = useState('')
  const [viewingBooking, setViewingBooking] = useState<Booking | null>(null)
  const bookedDates = new Set(reservedDates)

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1)
  const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - firstDay.getDay())
  const dates = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index)
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
      date,
      inMonth: date.getMonth() === month.getMonth(),
    }
  })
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
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </Link>
          <div className="hidden items-center gap-3 md:flex">
            <span className="text-sm text-[#F2ECD8]/70">Guide workspace</span>
            <Link href="/dashboard/tour-guide/profile" className="text-sm text-[#F2ECD8] hover:text-white">Profile</Link>
            <Link href="/messages" className="text-sm text-[#F2ECD8] hover:text-white">Messages</Link>
            <Link href="/packages" className="inline-flex items-center gap-1.5 text-sm text-[#F2ECD8] hover:text-white">
              Marketplace <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <SignOutButton className="text-[#F2ECD8] hover:text-white" />
          </div>
          <MobileMenu
            signedIn
            profile={{ role: 'tour_guide' }}
            tone="dark"
            links={[
              { href: '/dashboard/tour-guide/profile', label: 'Profile' },
              { href: '/messages', label: 'Messages' },
              { href: '/packages', label: 'Marketplace' },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard
            label="Packages"
            value={packages.length}
            detail={`${activePackages} published`}
          />
          <MetricCard
            label="Upcoming bookings"
            value={bookings.length}
            detail={bookings[0] ? `Next ${shortDate.format(new Date(`${bookings[0].booking_date}T12:00:00`))}` : 'No upcoming dates'}
            points={sparklines?.bookings}
          />
          <MetricCard
            label="Available dates"
            value={availableDays}
            detail="Marked on calendar"
            points={sparklines?.available}
          />
          <MetricCard
            label="Total revenue"
            value={`RM ${money.format(totalRevenue)}`}
            detail="From upcoming bookings"
            points={sparklines?.revenue}
          />
          <MetricCard
            label="Total guests"
            value={totalGuests}
            detail="Across upcoming bookings"
          />
          <MetricCard
            label="Guest reviews"
            value={reviews.length}
            detail="Recent feedback"
            points={sparklines?.reviews}
          />
        </div>

        <section className="mt-8 border border-[#CFCFC4] bg-white">
          <div className="border-b border-[#E1E0D9] px-5 py-4">
            <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#C46B50]" /><h2 className="font-semibold text-[#163A2E]">Availability calendar</h2></div>
            <p className="mt-1 text-sm text-[#1C2420]">Mark open dates for guests to request. Dates with bookings stay reserved.</p>
          </div>
          <div className="p-4">
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                disabled={month.getFullYear() === todayDate.getFullYear() && month.getMonth() === todayDate.getMonth()}
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                className="grid h-9 w-9 place-items-center border border-[#D6D8D0] text-[#284A36] hover:bg-[#F1F4EF] disabled:opacity-30"
              ><ArrowLeft className="h-4 w-4" /></button>
              <h3 className="font-medium text-[#263B2E]">{new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric' }).format(month)}</h3>
              <button
                type="button"
                aria-label="Next month"
                disabled={month >= nextMonthLimit}
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                className="grid h-9 w-9 place-items-center border border-[#D6D8D0] text-[#284A36] hover:bg-[#F1F4EF] disabled:opacity-30"
              ><ArrowRight className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((day) => <span key={day} className="py-1 text-xs font-medium text-[#7B827A]">{day}</span>)}
              {dates.map(({ key, date, inMonth }) => {
                const available = availableDates.get(key) === true
                const booked = bookedDates.has(key)
                const past = key < today
                const stateClass = booked
                  ? 'bg-[#F2DED6] text-[#9A4D3B]'
                  : available
                    ? 'bg-[#2E7D5B] font-semibold text-white'
                    : 'bg-[#F2F1EB] text-[#34453A] hover:bg-[#E3E9E1]'
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!inMonth || past || booked}
                    title={booked ? 'Reserved by a booking' : available ? 'Available, select to close' : 'Unavailable, select to open'}
                    aria-label={`${new Intl.DateTimeFormat('en-MY', { dateStyle: 'full' }).format(date)}${booked ? ', booked' : available ? ', available' : ', unavailable'}`}
                    aria-pressed={available}
                    onClick={() => void toggleDate(key, available)}
                    className={`relative aspect-square min-h-9 text-sm transition-colors ${inMonth ? stateClass : 'invisible'} ${past ? 'opacity-35' : ''}`}
                  >{date.getDate()}</button>
                )
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#E5E3DC] pt-3 text-xs text-[#59645D]">
              <Legend color="bg-[#2E7D5B]" label="Available" />
              <Legend color="bg-[#F2F1EB] border border-[#D9D9D0]" label="Closed" />
              <Legend color="bg-[#F2DED6]" label="Booked" />
            </div>
            {calendarError && <p role="alert" className="mt-3 text-sm text-[#A43A2E]">{calendarError}</p>}
          </div>
        </section>

        <section aria-labelledby="bookings-title" className="mt-8 border border-[#CFCFC4] bg-white">
          <div className="border-b border-[#E1E0D9] px-5 py-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-[#62776A]">Coming up</p>
                <h2 id="bookings-title" className="mt-1 text-xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Bookings</h2>
              </div>
              <span className="text-sm text-[#69746B]">{bookings.length} upcoming</span>
            </div>
          </div>
          <div className="divide-y divide-[#D5D2C7] border-y border-[#D5D2C7]">
            {bookings.length ? (
              bookings.slice(0, 5).map((booking) => (
                <div key={booking.id} className="flex items-center justify-between gap-3 py-4 px-5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#263B2E]">{booking.packageTitle}</p>
                    <p className="mt-1 text-xs text-[#737A73]">{shortDate.format(new Date(`${booking.booking_date}T12:00:00`))} · {booking.num_pax} guests</p>
                    {booking.explorerId && (
                      <button
                        type="button"
                        onClick={() => setViewingBooking(booking)}
                        className="mt-1 inline-flex items-center gap-1 text-xs text-[#2E7D5B] hover:underline"
                      >
                        View guest <Users className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <span className={`shrink-0 text-xs capitalize ${booking.status === 'confirmed' ? 'text-[#2E7D5B]' : 'text-[#A25D49]'}`}>{booking.status}</span>
                </div>
              ))
            ) : <div className="px-5 py-8 text-center text-sm text-[#747A72]">New booking requests will appear here.</div>}
          </div>
        </section>

        <section aria-labelledby="agency-requests-title" className="mt-8 border border-[#CFCFC4] bg-white">
          <div className="border-b border-[#E1E0D9] px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-[#A25D49]">Agency coordination</p>
                <h2 id="agency-requests-title" className="mt-1 text-xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Guide requests</h2>
              </div>
            </div>
          </div>
          <div className="divide-y divide-[#D5D2C7] border-y border-[#D5D2C7]">
            {agencyRequests.length ? (
              agencyRequests.map((request) => (
                <article key={request.id} className="py-4 px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#263B2E]">{request.agencyName}{request.packageTitle ? ` · ${request.packageTitle}` : ''}</p>
                      <p className="mt-1 text-xs text-[#737A73]">{shortDate.format(new Date(`${request.start_date}T12:00:00`))} – {shortDate.format(new Date(`${request.end_date}T12:00:00`))} · {request.guest_count} guests</p>
                      {request.offered_rate_rmy !== null && <p className="mt-1 text-xs text-[#737A73]">Offered RM {money.format(request.offered_rate_rmy)}</p>}
                      {request.message && <p className="mt-2 text-sm text-[#536157]">{request.message}</p>}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <form action={respondToAgencyGuideRequest.bind(null, request.id, 'accepted')}>
                        <button type="submit" className="inline-flex h-8 items-center gap-1.5 bg-[#2E7D5B] px-3 text-xs font-medium text-white hover:bg-[#245F47]"><Check className="h-3.5 w-3.5" />Accept</button>
                      </form>
                      <form action={respondToAgencyGuideRequest.bind(null, request.id, 'declined')}>
                        <button type="submit" className="h-8 border border-[#D8BDB5] px-3 text-xs font-medium text-[#A34738] hover:bg-[#FBF0EC]">Decline</button>
                      </form>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="px-5 py-8 text-center text-sm text-[#747A72]">Agency booking requests will appear here.</div>
            )}
          </div>
        </section>

        <section aria-labelledby="reviews-title" className="mt-8 border-t border-[#C7C4B8] pt-7 border-[#CFCFC4] bg-white">
          <div className="px-5 py-4 border-b border-[#E1E0D9]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-[#A25D49]">Explorer feedback</p>
                <h2 id="reviews-title" className="mt-1 text-xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Recent reviews</h2>
              </div>
              <p className="text-sm text-[#69746B]">{reviews.length} total reviews</p>
            </div>
          </div>
          <div className="divide-y divide-[#D5D2C7]">
            {reviews.length ? (
              reviews.map((review, index) => (
                <article key={review.id} className="px-5 py-4" style={{ borderColor: ['#2E7D5B', '#C46B50', '#637A92'][index % 3] }}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-[#304339]">Guest review</span>
                    <span className="flex items-center gap-1 text-sm font-medium text-[#80562E]"><Star className="h-4 w-4 fill-[#E17B54] text-[#E17B54]" /> {review.rating}/5</span>
                  </div>
                  <p className="mt-3 min-h-10 text-sm leading-5 text-[#4D5951]">{review.comment || 'This guest left a rating without a written comment.'}</p>
                  <p className="mt-3 text-xs text-[#878A82]">{shortDate.format(new Date(review.created_at))}</p>
                </article>
              ))
            ) : (
              <div className="px-5 py-8 text-center text-sm text-[#747A72]">Your guest reviews will appear here after completed tours.</div>
            )}
          </div>
        </section>

        <section aria-labelledby="packages-title" className="mt-8 border border-[#CFCFC4] bg-white">
          <div className="border-b border-[#E1E0D9] px-5 py-4">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-[#A25D49]">Your listings</p>
                <h2 id="packages-title" className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Tour packages</h2>
              </div>
              <CreatePackageForm />
            </div>
          </div>
          <PackageCarousel
            showAllLink="/packages"
            emptyState={
              <div className="px-5 py-8 text-center">
                <MapPin className="mx-auto h-6 w-6 text-[#7D9585]" />
                <p className="mt-3 font-medium text-[#264B38]">No packages listed yet</p>
                <p className="mt-1 text-sm text-[#677169]">Create your first experience to start building your listing.</p>
              </div>
            }
          >
            {packages.map((pkg) => <PackageManagerItem key={pkg.id} pkg={pkg} />)}
          </PackageCarousel>
        </section>
      </main>

      <GuestBookingModal booking={viewingBooking} onClose={() => setViewingBooking(null)} />
    </div>
  )
}

export function CreatePackageForm() {
  const [state, formAction, isPending] = useActionState(createPackage, initialActionState)
  return (
    <details className="group relative">
      <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 bg-[#F0624A] px-4 text-sm font-medium text-white hover:bg-[#D9513D] [&::-webkit-details-marker]:hidden">
        <Plus className="h-4 w-4" /> Add package
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-[min(90vw,540px)] border border-[#C9C9BF] bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div><h3 className="font-semibold text-[#163A2E]">New tour package</h3><p className="mt-1 text-sm text-[#717970]">Add the details guests need to compare your tour.</p></div>
          <button type="button" aria-label="Close new package form" onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')} className="grid h-8 w-8 place-items-center text-[#657067] hover:bg-[#F2F2ED]"><X className="h-4 w-4" /></button>
        </div>
        <form action={formAction} className="space-y-4">
          <PackageFields prefix="new" />
          <ActionMessage state={state} />
          <div className="flex justify-end gap-2 border-t border-[#E5E3DC] pt-4">
            <button type="submit" disabled={isPending} className="inline-flex h-10 items-center gap-2 bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F] disabled:opacity-50">{isPending ? 'Creating…' : 'Create package'}</button>
          </div>
        </form>
      </div>
    </details>
  )
}

export function PackageManagerItem({ pkg }: { pkg: PackageItem }) {
  const [editState, editAction, editPending] = useActionState(updatePackage, initialActionState)
  const [deleteState, deleteAction, deletePending] = useActionState(deletePackage, initialActionState)
  const [editOpen, setEditOpen] = useState(false)
  return (
    <GlassCard className="flex w-full flex-col overflow-hidden border-none shadow-sm">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[26px] bg-[#D9C79C]/30">
        {pkg.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pkg.cover_image_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col justify-end p-5 text-white" style={{ backgroundColor: locationColor(pkg.location) }}>
            <p className="text-xs font-medium uppercase text-white/70">Beyond Tropics</p>
            <p className="mt-1 text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>{pkg.location}</p>
          </div>
        )}
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-[#163A2E]/90 px-2.5 py-1 text-xs font-medium text-[#F2ECD8]">
          <span className={`h-1.5 w-1.5 rounded-full ${pkg.is_active ? 'bg-[#4ADE80]' : 'bg-[#A7AAA3]'}`} />
          {pkg.is_active ? 'Published' : 'Paused'}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-lg font-semibold leading-tight text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{pkg.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#68736A]">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{pkg.location}</span>
            <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{pkg.duration_hours}h</span>
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />Up to {pkg.max_group_size}</span>
          </p>
        </div>
        {pkg.description && <p className="line-clamp-2 text-sm text-[#606B62]">{pkg.description}</p>}
        <p className="mt-auto text-lg font-semibold text-[#F0624A]" style={{ fontFamily: 'var(--font-fraunces)' }}>
          RM {money.format(pkg.base_price_rmy)} <span className="text-sm font-normal text-[#7A807A]" style={{ fontFamily: 'var(--font-work-sans)' }}>per person</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditOpen(true)} className="inline-flex h-8 items-center gap-1.5 border border-[#CFD4CC] bg-white px-3 text-xs font-medium text-[#34483A] hover:bg-[#F2F5F1]"><Pencil className="h-3.5 w-3.5" /> Edit</button>
          <form action={setPackageActive.bind(null, pkg.id, !pkg.is_active)}>
            <button type="submit" className="h-8 border border-[#CFD4CC] bg-white px-3 text-xs font-medium text-[#34483A] hover:bg-[#F2F5F1]">{pkg.is_active ? 'Pause listing' : 'Publish listing'}</button>
          </form>
          <form action={deleteAction} onSubmit={(event: FormEvent<HTMLFormElement>) => { if (!window.confirm(`Delete “${pkg.title}”? This cannot be undone.`)) event.preventDefault() }}>
            <input type="hidden" name="packageId" value={pkg.id} />
            <button type="submit" disabled={deletePending} aria-label={`Delete ${pkg.title}`} className="inline-flex h-8 items-center gap-1.5 border border-[#D8BDB5] bg-white px-3 text-xs font-medium text-[#A34738] hover:bg-[#FBF0EC] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
          </form>
        </div>
        <ActionMessage state={deleteState} />
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} eyebrow="Edit tour package" title={pkg.title}>
        <form action={editAction} className="space-y-4">
          <input type="hidden" name="packageId" value={pkg.id} />
          <PackageFields prefix={`edit-${pkg.id}`} pkg={pkg} />
          <ActionMessage state={editState} />
          <div className="flex justify-end gap-2 border-t border-[#E5E3DC] pt-4">
            <button type="button" onClick={() => setEditOpen(false)} className="h-9 border border-[#CFD4CC] px-4 text-sm font-medium text-[#34483A] hover:bg-[#F2F5F1]">Close</button>
            <button type="submit" disabled={editPending} className="h-9 bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F] disabled:opacity-50">{editPending ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </Modal>
    </GlassCard>
  )
}

function PackageFields({ prefix, pkg }: { prefix: string; pkg?: PackageItem }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Package title" htmlFor={`${prefix}-title`} className="sm:col-span-2"><input id={`${prefix}-title`} name="title" required minLength={3} maxLength={90} defaultValue={pkg?.title} placeholder="Penang food and heritage walk" className={inputClass} /></Field>
      <Field label="Destination" htmlFor={`${prefix}-location`}><input id={`${prefix}-location`} name="location" required maxLength={80} defaultValue={pkg?.location} placeholder="George Town, Penang" className={inputClass} /></Field>
      <Field label="Price per guest (RM)" htmlFor={`${prefix}-price`}><input id={`${prefix}-price`} name="basePrice" type="number" min="0" max="100000" step="1" required defaultValue={pkg?.base_price_rmy} className={inputClass} /></Field>
      <Field label="Duration (hours)" htmlFor={`${prefix}-duration`}><input id={`${prefix}-duration`} name="durationHours" type="number" min="1" max="72" step="1" required defaultValue={pkg?.duration_hours} className={inputClass} /></Field>
      <Field label="Maximum group size" htmlFor={`${prefix}-group-size`}><input id={`${prefix}-group-size`} name="maxGroupSize" type="number" min="1" max="100" step="1" required defaultValue={pkg?.max_group_size} className={inputClass} /></Field>
      <Field label="Cover image URL" htmlFor={`${prefix}-cover`} className="sm:col-span-2"><input id={`${prefix}-cover`} name="coverImageUrl" type="url" defaultValue={pkg?.cover_image_url ?? ''} placeholder="https://… (optional)" className={inputClass} /></Field>
      <Field label="Description" htmlFor={`${prefix}-description`} className="sm:col-span-2"><textarea id={`${prefix}-description`} name="description" rows={3} maxLength={1200} defaultValue={pkg?.description ?? ''} className={inputClass} /></Field>
      <Field label="Itinerary stops" htmlFor={`${prefix}-itinerary`} className="sm:col-span-2"><textarea id={`${prefix}-itinerary`} name="itinerary" rows={3} maxLength={1500} defaultValue={pkg?.itinerary.join('\n') ?? ''} placeholder={'Old town walk\nLocal lunch\nSunset viewpoint'} className={inputClass} /></Field>
    </div>
  )
}

function Field({ label, htmlFor, className = '', children }: { label: string; htmlFor: string; className?: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className={`block space-y-1.5 text-xs font-medium text-[#425349] ${className}`}><span>{label}</span>{children}</label>
}

function ActionMessage({ state }: { state: DashboardActionState }) {
  if (!state.error && !state.success) return null
  return <p role={state.error ? 'alert' : 'status'} className={`text-sm ${state.error ? 'text-[#A43A2E]' : 'text-[#2E7D5B]'}`}>{state.error ?? state.success}</p>
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 ${color}`} />{label}</span>
}

function locationColor(location: string) {
  const colors: Record<string, string> = {
    Johor: '#5B7A67', Kedah: '#B58A4A', Kelantan: '#A65D52', 'Kuala Lumpur': '#5D6878',
    Malacca: '#C06C47', 'Negeri Sembilan': '#3D7A78', Pahang: '#557A4C', Penang: '#B66B78',
    Perak: '#6D7F9A', Perlis: '#8A7653', Selangor: '#537B8C', Terengganu: '#4C8A80',
  }
  return colors[location] ?? '#5B7A67'
}

const inputClass = 'w-full border border-[#CFD4CC] bg-white px-3 py-2 text-sm text-[#25392C] placeholder:text-[#A0A69E] focus:border-[#3B765B] focus:outline-none focus:ring-2 focus:ring-[#3B765B]/15'
