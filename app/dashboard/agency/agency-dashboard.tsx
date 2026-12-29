'use client'

import { useActionState, useState, useTransition } from 'react'
import Link from 'next/link'
import { MapPin, Star, UserSearch } from 'lucide-react'
import { CreatePackageForm, PackageManagerItem, type PackageItem } from './package-manager'
import { assignGuideRequest, createGuideRequest, type AgencyActionState } from './actions'
import { BookingStatusActions } from '@/components/booking-status-actions'
import { AgencyCalendar, type CalendarEntry } from './agency-calendar'
import { MetricCard } from '@/components/metric-card'
import { Modal } from '@/components/modal'
import { PackageCarousel } from '@/components/package-carousel'

export type GuideOption = {
  id: string
  name: string
  avatarUrl: string | null
  rating: number
  reviewCount: number
  languages: string[]
  packages: { id: string; title: string }[]
}

/** An upcoming booking a guest made for one of the agency's packages. */
export type GuestRequest = {
  id: string
  date: string
  guests: number
  status: string
  packageTitle: string
  /** Guides who marked this date available. */
  freeGuideIds: string[]
}

export type GuideRequestRow = {
  id: string
  tour_guide_id: string
  package_id: string | null
  booking_id: string | null
  start_date: string
  end_date: string
  guest_count: number
  message: string
  offered_rate_rmy: number | null
  status: string
  created_at: string
  guideName: string
  packageTitle: string | null
}

type Review = { id: string; rating: number; comment: string | null; created_at: string }
type Agency = { id: string; name: string; applicationStatus: 'pending' | 'approved' | 'rejected' }
const initialState: AgencyActionState = {}
const dateFormatter = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })

export function AgencyDashboard({
  agency,
  packages,
  guides,
  requests,
  guestRequests,
  today,
  reviews,
  publishedPackages,
  pendingRequests,
}: {
  agency: Agency
  packages: PackageItem[]
  guides: GuideOption[]
  requests: GuideRequestRow[]
  guestRequests: GuestRequest[]
  /** Today in Malaysia. */
  today: string
  reviews: Review[]
  publishedPackages: number
  pendingRequests: number
}) {
  const [query, setQuery] = useState('')
  const [showAllGuides, setShowAllGuides] = useState(false)
  const bookingById = new Map(guestRequests.map((booking) => [booking.id, booking]))
  const calendarEntries = requests
    .filter((request) => request.status === 'pending' || request.status === 'accepted')
    .map((request): CalendarEntry => {
      const job = bookingById.get(request.booking_id ?? '')?.packageTitle ?? request.packageTitle
      return { id: request.id, start: request.start_date, end: request.end_date, title: request.guideName, detail: `${request.status === 'accepted' ? 'Booked' : 'Waiting for an answer'}${job ? ` · ${job}` : ''}` }
    })
  const visibleGuides = guides.filter((guide) => `${guide.name} ${guide.languages.join(' ')}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-10">
        <AgencyCalendar entries={calendarEntries} today={today} />

        <GuestRequests guestRequests={guestRequests} guides={guides} requests={requests} canBook={agency.applicationStatus === 'approved'} today={today} />

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section id="guide-network" aria-labelledby="guide-network-title" className="scroll-mt-24 glass-panel min-w-0 self-start px-5 py-4">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase text-quiet">Local partners</p><h2 id="guide-network-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Book a tour guide</h2></div>
              <label className="sr-only" htmlFor="guide-search">Search guides</label>
              <input id="guide-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or language" className="h-9 w-full max-w-56 border border-line bg-surface px-3 text-sm focus:border-leaf focus:outline-none rounded-xl" />
            </div>
            {guides.length ? (
              <div className="divide-y divide-line-soft border-t border-line-soft">
                {(showAllGuides ? visibleGuides : visibleGuides.slice(0, 10)).map((guide) => <GuideCard key={guide.id} guide={guide} canBook={agency.applicationStatus === 'approved'} />)}
                {!visibleGuides.length && <p className="py-8 text-sm text-quiet">No guides match your search.</p>}
                {visibleGuides.length > 10 && <button type="button" onClick={() => setShowAllGuides(!showAllGuides)} className="w-full py-3 text-sm font-medium text-leaf hover:underline">{showAllGuides ? 'Show fewer' : `Show all ${visibleGuides.length} guides`}</button>}
              </div>
            ) : <p className="border-t border-line-soft py-8 text-sm text-quiet">No verified guides are available yet.</p>}
          </section>

          <section id="guide-requests" aria-labelledby="requests-title" className="scroll-mt-24 glass-panel min-w-0 self-start px-5 py-4">
            <div className="mb-3"><p className="text-xs font-semibold uppercase text-quiet">Coordination</p><h2 id="requests-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Guide requests</h2></div>
            {requests.length ? <div className="divide-y divide-line-soft border-t border-line-soft">{requests.map((request) => <RequestRow key={request.id} request={request} bookingTitle={bookingById.get(request.booking_id ?? '')?.packageTitle} />)}</div> : <p className="border-t border-line-soft py-6 text-sm text-quiet">Requests you send will be tracked here.</p>}
          </section>
        </div>

        <section id="reviews" aria-labelledby="agency-reviews-title" className="scroll-mt-24 mt-10 border-t border-line pt-7">
          <div className="flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase text-clay">Guest feedback</p><h2 id="agency-reviews-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Recent reviews</h2></div><span className="text-sm text-quiet">{reviews.length} recent</span></div>
          {reviews.length ? <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{reviews.map((review, index) => <article key={review.id} className="border-t-2 bg-surface px-4 py-4" style={{ borderColor: ['#2E7D5B', '#C46B50', '#637A92'][index % 3] }}><div className="flex justify-between gap-2"><span className="text-sm font-medium text-body">Guest review</span><span className="flex items-center gap-1 text-sm text-amber"><Star className="h-4 w-4 fill-coral text-coral" />{review.rating}/5</span></div><p className="mt-3 text-sm leading-5 text-soft">{review.comment || 'This guest left a rating without a written comment.'}</p><p className="mt-3 text-xs text-faint">{dateFormatter.format(new Date(review.created_at))}</p></article>)}</div> : <p className="mt-4 border-y border-line py-8 text-sm text-quiet">Guest reviews will appear here after completed tours.</p>}
        </section>

        <section id="packages" aria-labelledby="agency-packages-title" className="scroll-mt-24 glass-panel mt-8">
          <div className="border-b border-line-soft px-5 py-4">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase text-clay">Agency listings</p><h2 id="agency-packages-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Tour packages</h2></div>
              <div className="flex flex-wrap gap-2"><CreatePackageForm guides={guides} kind="tour" /><CreatePackageForm guides={guides} kind="trail" /></div>
            </div>
          </div>
          <PackageCarousel
            showAllLink="/packages"
            emptyState={<div className="px-5 py-8 text-center"><MapPin className="mx-auto h-6 w-6 text-faint" /><p className="mt-3 font-medium text-ink">No packages listed yet</p><p className="mt-1 text-sm text-quiet">Create an experience for your travelers.</p></div>}
          >
            {packages.map((pkg) => <PackageManagerItem key={pkg.id} pkg={pkg} guides={guides} />)}
          </PackageCarousel>
        </section>

        <section aria-labelledby="analytics-heading" className="mt-12">
          <h2 id="analytics-heading" className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Analytics</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard href="#packages" label="Packages" value={packages.length} detail={`${publishedPackages} published`} />
            <MetricCard href="#guide-requests" label="Guide requests" value={requests.length} detail={`${pendingRequests} waiting for a response`} />
            <MetricCard href="#guide-network" label="Guide network" value={guides.length} detail="Verified guides" />
            <MetricCard href="#reviews" label="Reviews" value={reviews.length} detail="Recent guest feedback" />
          </div>
        </section>
      </main>
    </div>
  )
}

function GuestRequests({ guestRequests, guides, requests, canBook, today }: { guestRequests: GuestRequest[]; guides: GuideOption[]; requests: GuideRequestRow[]; canBook: boolean; today: string }) {
  const [selected, setSelected] = useState<GuestRequest | null>(null)
  const contactedFor = (bookingId: string) => requests.filter((request) => request.booking_id === bookingId)
  const assignable = selected
    ? requests.filter((request) => !request.booking_id && (request.status === 'accepted' || request.status === 'pending') && request.start_date <= selected.date && request.end_date >= selected.date)
    : []
  const isFree = (guide: GuideOption) => selected?.freeGuideIds.includes(guide.id) ?? false
  const sortedGuides = [...guides].sort((a, b) => Number(isFree(b)) - Number(isFree(a)))

  return (
    <section aria-labelledby="guest-requests-title" className="mt-8 glass-panel">
      <div className="flex items-end justify-between gap-3 border-b border-line-soft px-5 py-4">
        <div><p className="text-xs font-semibold uppercase text-clay">From your guests</p><h2 id="guest-requests-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Guest requests</h2></div>
        <span className="text-sm text-quiet">{guestRequests.filter((request) => request.date >= today).length} upcoming</span>
      </div>
      {guestRequests.length ? (
        <ul className="divide-y divide-line-soft">
          {guestRequests.map((request) => (
            <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{request.packageTitle}</p>
                <p className="mt-1 text-xs text-quiet">{dateFormatter.format(new Date(`${request.date}T12:00:00`))} · {request.guests} {request.guests === 1 ? 'guest' : 'guests'} · <span className="capitalize">{request.status}</span></p>
                {contactedFor(request.id).map((contact) => <AssignedGuide key={contact.id} contact={contact} />)}
              </div>
              <div className="flex flex-wrap items-center gap-2">
              <Link href={`/bookings/${request.id}`} aria-label={`Trip plan for ${request.packageTitle}`} className="press inline-flex h-9 items-center rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-inset">Trip plan</Link>
              <BookingStatusActions bookingId={request.id} status={request.status} date={request.date} today={today} />
              {request.date >= today && <button type="button" onClick={() => setSelected(request)} className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"><UserSearch className="h-4 w-4" /> Assign a guide</button>}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="px-5 py-8 text-center text-sm text-quiet">When a guest requests one of your packages, you can request a guide and assign them here.</p>}

      <Modal open={selected !== null} onClose={() => setSelected(null)} eyebrow={selected?.packageTitle} title={selected ? `Guides for ${dateFormatter.format(new Date(`${selected.date}T12:00:00`))}` : 'Guides'}>
        {selected && assignable.length > 0 && (
          <div className="mb-4 rounded-2xl bg-inset px-4 py-3">
            <h3 className="text-sm font-medium text-ink">Already asked for this date</h3>
            <ul className="divide-y divide-line-soft">
              {assignable.map((request) => <AssignRow key={request.id} request={request} bookingId={selected.id} onAssigned={() => setSelected(null)} />)}
            </ul>
          </div>
        )}
        {selected && (sortedGuides.length ? (
          <div className="divide-y divide-line-soft">
            {sortedGuides.map((guide) => (
              <GuideCard
                key={guide.id}
                guide={guide}
                canBook={canBook}
                job={{
                  bookingId: selected.id,
                  date: selected.date,
                  guests: selected.guests,
                  message: `Guests have requested our tour “${selected.packageTitle}”. Are you able to guide it?`,
                  isFree: isFree(guide),
                  contactStatus: contactedFor(selected.id).find((contact) => contact.tour_guide_id === guide.id && contact.status !== 'cancelled')?.status,
                }}
              />
            ))}
          </div>
        ) : <p className="py-6 text-center text-sm text-quiet">No verified guides are available yet.</p>)}
      </Modal>
    </section>
  )
}

const guideStatus: Record<string, string> = { accepted: 'accepted', pending: 'waiting for an answer', declined: 'declined', cancelled: 'cancelled' }

function useAssign() {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  function assign(requestId: string, bookingId: string | null, onDone?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await assignGuideRequest(requestId, bookingId)
      if (result.error) setError(result.error)
      else onDone?.()
    })
  }
  return { assign, error, pending }
}

/** A guide linked to a guest booking, with a way to unlink them. */
function AssignedGuide({ contact }: { contact: GuideRequestRow }) {
  const { assign, error, pending } = useAssign()
  return (
    <p className="mt-1 text-xs text-soft">
      Guide: <span className="font-medium text-ink">{contact.guideName}</span> · <span className={contact.status === 'accepted' ? 'text-leaf' : ''}>{guideStatus[contact.status] ?? contact.status}</span>
      {(contact.status === 'accepted' || contact.status === 'pending') && <button type="button" disabled={pending} onClick={() => assign(contact.id, null)} aria-label={`Unassign ${contact.guideName}`} className="ml-2 font-medium text-leaf hover:underline disabled:opacity-50">Unassign</button>}
      {error && <span role="alert" className="ml-2 text-danger">{error}</span>}
    </p>
  )
}

function AssignRow({ request, bookingId, onAssigned }: { request: GuideRequestRow; bookingId: string; onAssigned: () => void }) {
  const { assign, error, pending } = useAssign()
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span><span className="font-medium text-ink">{request.guideName}</span> <span className="text-xs text-quiet">· {guideStatus[request.status]}</span></span>
      <button type="button" disabled={pending} onClick={() => assign(request.id, bookingId, onAssigned)} className="press h-9 rounded-full bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover disabled:opacity-50">{pending ? 'Assigning…' : 'Assign'}</button>
      {error && <p role="alert" className="w-full text-xs text-danger">{error}</p>}
    </li>
  )
}

/** The guest request a guide is being contacted about; it fills in the form. */
type GuideJob = { bookingId: string; date: string; guests: number; message: string; isFree: boolean; contactStatus?: string }

function GuideCard({ guide, canBook, job }: { guide: GuideOption; canBook: boolean; job?: GuideJob }) {
  const [state, formAction, isPending] = useActionState(createGuideRequest, initialState)
  const [open, setOpen] = useState(false)
  return (
    <article className="py-4">
      <div className="flex items-start gap-3">
        <Avatar name={guide.name} src={guide.avatarUrl} small />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium text-ink"><Link href={`/guides/${guide.id}`} className="hover:underline">{guide.name}</Link></h3><span className="inline-flex items-center gap-1 text-xs text-amber"><Star className="h-3.5 w-3.5 fill-coral text-coral" />{guide.rating.toFixed(1)} ({guide.reviewCount})</span></div>
          <p className="mt-1 text-xs text-quiet">{guide.languages.join(' · ') || 'Languages not listed'}</p>
          {guide.packages.length > 0 && <p className="mt-1 text-xs text-quiet">{guide.packages.length} active {guide.packages.length === 1 ? 'package' : 'packages'}</p>}
          {job && <p className={`mt-1 text-xs font-medium ${job.isFree ? 'text-leaf' : 'text-quiet'}`}>{job.contactStatus ? `Contacted · ${job.contactStatus}` : job.isFree ? 'Free that day' : 'Not marked free that day'}</p>}
        </div>
        <button type="button" disabled={!canBook || (job && (!job.isFree || Boolean(job.contactStatus)))} onClick={() => setOpen((value) => !value)} title={canBook ? 'Request this guide' : 'Agency approval is required'} className="inline-flex h-9 shrink-0 items-center gap-1.5 bg-leaf-fill px-3 text-sm font-medium text-white hover:bg-leaf-hover disabled:cursor-not-allowed disabled:bg-faint rounded-full press">{open ? 'Close' : canBook ? 'Request' : 'Pending approval'}</button>
      </div>
      {open && !job?.contactStatus && <form action={formAction} className="mt-4 grid gap-3 border-l-2 border-leaf pl-4 sm:grid-cols-2">
        <input type="hidden" name="guideId" value={guide.id} />
        {job && <input type="hidden" name="bookingId" value={job.bookingId} />}
        {guide.packages.length > 0 && <label className="space-y-1 text-xs font-medium text-soft">Package (optional)<select name="packageId" defaultValue="" className={inputClass}><option value="">Discuss a custom tour</option>{guide.packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.title}</option>)}</select></label>}
        <label className="space-y-1 text-xs font-medium text-soft">Guests<input name="guestCount" type="number" min="1" max="100" required defaultValue={job?.guests ?? 1} className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft">Start date<input name="startDate" type="date" defaultValue={job?.date} min={new Date().toISOString().slice(0, 10)} required className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft">End date<input name="endDate" type="date" defaultValue={job?.date} min={new Date().toISOString().slice(0, 10)} required className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft">Offered fee (RM)<input name="offeredRate" type="number" min="0" step="1" placeholder="Optional" className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft sm:col-span-2">Message<textarea name="message" rows={2} maxLength={1000} defaultValue={job?.message} placeholder="Share itinerary context, group needs, or coordination details." className={inputClass} /></label>
        {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
        {state.success && <p role="status" className="text-sm text-leaf sm:col-span-2">{state.success}</p>}
        {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-danger sm:col-span-2">{error}</p>)}
        <button type="submit" disabled={isPending} className="h-9 justify-self-start bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50 sm:col-span-2 rounded-full press">{isPending ? 'Sending…' : 'Send guide request'}</button>
      </form>}
    </article>
  )
}

function RequestRow({ request, bookingTitle }: { request: GuideRequestRow; bookingTitle?: string }) {
  return <article className="flex items-start justify-between gap-3 py-3"><div><p className="text-sm font-medium text-ink">{request.guideName}{request.packageTitle ? ` · ${request.packageTitle}` : ''}</p><p className="mt-1 text-xs text-quiet">{dateFormatter.format(new Date(`${request.start_date}T12:00:00`))} – {dateFormatter.format(new Date(`${request.end_date}T12:00:00`))} · {request.guest_count} guests</p>{bookingTitle && <p className="mt-1 text-xs font-medium text-leaf">Assigned to {bookingTitle}</p>}{request.message && <p className="mt-2 text-xs text-quiet">{request.message}</p>}</div><span className={`shrink-0 text-xs capitalize ${request.status === 'accepted' ? 'text-leaf' : request.status === 'declined' ? 'text-danger' : 'text-clay'}`}>{request.status}</span></article>
}

function Avatar({ name, src, small = false }: { name: string; src: string | null; small?: boolean }) {
  const size = small ? 'h-10 w-10 text-sm' : 'h-20 w-20 text-2xl'
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name} profile`} className={`${size} shrink-0 rounded-full object-cover`} />
  }
  return <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center rounded-full bg-leaf-fill font-semibold text-white`}>{name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
}

const inputClass = 'w-full border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15 rounded-xl'
