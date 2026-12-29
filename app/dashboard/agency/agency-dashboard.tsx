'use client'

import { AppHeader } from '@/components/app-header'
import { useActionState } from 'react'
import { useState } from 'react'
import { MapPin, Star } from 'lucide-react'
import { CreatePackageForm, PackageManagerItem, type PackageItem } from '../tour-guide/tour-guide-dashboard'
import { createGuideRequest, type AgencyActionState } from './actions'
import { MetricCard } from '@/components/metric-card'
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

export type GuideRequestRow = {
  id: string
  tour_guide_id: string
  package_id: string | null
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
  reviews,
  publishedPackages,
  pendingRequests,
}: {
  agency: Agency
  packages: PackageItem[]
  guides: GuideOption[]
  requests: GuideRequestRow[]
  reviews: Review[]
  publishedPackages: number
  pendingRequests: number
}) {
  const [query, setQuery] = useState('')
  const visibleGuides = guides.filter((guide) => `${guide.name} ${guide.languages.join(' ')}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader
        role="agency"
        label={agency.applicationStatus === 'approved' ? 'Agency workspace' : `Application ${agency.applicationStatus}`}
        links={[
          ...(agency.applicationStatus === 'approved' ? [{ href: `/agencies/${agency.id}`, label: 'Public profile' }] : []),
          { href: '/messages', label: 'Messages' },
          { href: '/dashboard/agency/profile', label: 'Profile' },
        ]}
      />

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="Packages" value={packages.length} detail={`${publishedPackages} published`} />
          <MetricCard label="Guide requests" value={requests.length} detail={`${pendingRequests} waiting for a response`} />
          <MetricCard label="Guide network" value={guides.length} detail="Verified guides" />
          <MetricCard label="Reviews" value={reviews.length} detail="Recent guest feedback" />
        </div>

        <div className="grid gap-10 pt-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <section aria-labelledby="agency-packages-title" className="min-w-0 self-start glass-panel">
            <div className="border-b border-line-soft px-5 py-4">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase text-clay">Agency listings</p><h2 id="agency-packages-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Tour packages</h2></div>
                <CreatePackageForm />
              </div>
            </div>
            <PackageCarousel
              showAllLink="/packages"
              emptyState={<div className="px-5 py-8 text-center"><MapPin className="mx-auto h-6 w-6 text-faint" /><p className="mt-3 font-medium text-ink">No packages listed yet</p><p className="mt-1 text-sm text-quiet">Create an experience for your travelers.</p></div>}
            >
              {packages.map((pkg) => <PackageManagerItem key={pkg.id} pkg={pkg} />)}
            </PackageCarousel>
          </section>

          <div className="space-y-10">
            <section aria-labelledby="guide-network-title">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase text-quiet">Local partners</p><h2 id="guide-network-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Book a tour guide</h2></div>
                <label className="sr-only" htmlFor="guide-search">Search guides</label>
                <input id="guide-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or language" className="h-9 w-full max-w-56 border border-line bg-surface px-3 text-sm focus:border-leaf focus:outline-none rounded-xl" />
              </div>
              {guides.length ? (
                <div className="divide-y divide-line border-y border-line">
                  {visibleGuides.slice(0, 10).map((guide) => <GuideCard key={guide.id} guide={guide} canBook={agency.applicationStatus === 'approved'} />)}
                  {!visibleGuides.length && <p className="py-8 text-sm text-quiet">No guides match your search.</p>}
                </div>
              ) : <p className="border-y border-line py-8 text-sm text-quiet">No verified guides are available yet.</p>}
            </section>

            <section aria-labelledby="requests-title">
              <div className="mb-3"><p className="text-xs font-semibold uppercase text-quiet">Coordination</p><h2 id="requests-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Guide requests</h2></div>
              {requests.length ? <div className="divide-y divide-line border-y border-line">{requests.map((request) => <RequestRow key={request.id} request={request} />)}</div> : <p className="border-y border-line py-6 text-sm text-quiet">Requests you send will be tracked here.</p>}
            </section>
          </div>
        </div>

        <section aria-labelledby="agency-reviews-title" className="mt-10 border-t border-line pt-7">
          <div className="flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase text-clay">Guest feedback</p><h2 id="agency-reviews-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Recent reviews</h2></div><span className="text-sm text-quiet">{reviews.length} recent</span></div>
          {reviews.length ? <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{reviews.map((review, index) => <article key={review.id} className="border-t-2 bg-surface px-4 py-4" style={{ borderColor: ['#2E7D5B', '#C46B50', '#637A92'][index % 3] }}><div className="flex justify-between gap-2"><span className="text-sm font-medium text-body">Guest review</span><span className="flex items-center gap-1 text-sm text-amber"><Star className="h-4 w-4 fill-coral text-coral" />{review.rating}/5</span></div><p className="mt-3 text-sm leading-5 text-soft">{review.comment || 'This guest left a rating without a written comment.'}</p><p className="mt-3 text-xs text-faint">{dateFormatter.format(new Date(review.created_at))}</p></article>)}</div> : <p className="mt-4 border-y border-line py-8 text-sm text-quiet">Guest reviews will appear here after completed tours.</p>}
        </section>
      </main>
    </div>
  )
}

function GuideCard({ guide, canBook }: { guide: GuideOption; canBook: boolean }) {
  const [state, formAction, isPending] = useActionState(createGuideRequest, initialState)
  const [open, setOpen] = useState(false)
  return (
    <article className="py-4">
      <div className="flex items-start gap-3">
        <Avatar name={guide.name} src={guide.avatarUrl} small />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium text-ink">{guide.name}</h3><span className="inline-flex items-center gap-1 text-xs text-amber"><Star className="h-3.5 w-3.5 fill-coral text-coral" />{guide.rating.toFixed(1)} ({guide.reviewCount})</span></div>
          <p className="mt-1 text-xs text-quiet">{guide.languages.join(' · ') || 'Languages not listed'}</p>
          {guide.packages.length > 0 && <p className="mt-1 text-xs text-quiet">{guide.packages.length} active {guide.packages.length === 1 ? 'package' : 'packages'}</p>}
        </div>
        <button type="button" disabled={!canBook} onClick={() => setOpen((value) => !value)} title={canBook ? 'Request this guide' : 'Agency approval is required'} className="inline-flex h-9 shrink-0 items-center gap-1.5 bg-leaf-fill px-3 text-sm font-medium text-white hover:bg-leaf-hover disabled:cursor-not-allowed disabled:bg-faint rounded-full press">{open ? 'Close' : canBook ? 'Request' : 'Pending approval'}</button>
      </div>
      {open && <form action={formAction} className="mt-4 grid gap-3 border-l-2 border-leaf pl-4 sm:grid-cols-2">
        <input type="hidden" name="guideId" value={guide.id} />
        <label className="space-y-1 text-xs font-medium text-soft">Package (optional)<select name="packageId" defaultValue="" className={inputClass}><option value="">Discuss a custom tour</option>{guide.packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.title}</option>)}</select></label>
        <label className="space-y-1 text-xs font-medium text-soft">Guests<input name="guestCount" type="number" min="1" max="100" required defaultValue="1" className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft">Start date<input name="startDate" type="date" min={new Date().toISOString().slice(0, 10)} required className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft">End date<input name="endDate" type="date" min={new Date().toISOString().slice(0, 10)} required className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft">Offered fee (RM)<input name="offeredRate" type="number" min="0" step="1" placeholder="Optional" className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-soft sm:col-span-2">Message<textarea name="message" rows={2} maxLength={1000} placeholder="Share itinerary context, group needs, or coordination details." className={inputClass} /></label>
        {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
        {state.success && <p role="status" className="text-sm text-leaf sm:col-span-2">{state.success}</p>}
        {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-danger sm:col-span-2">{error}</p>)}
        <button type="submit" disabled={isPending} className="h-9 justify-self-start bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50 sm:col-span-2 rounded-full press">{isPending ? 'Sending…' : 'Send guide request'}</button>
      </form>}
    </article>
  )
}

function RequestRow({ request }: { request: GuideRequestRow }) {
  return <article className="flex items-start justify-between gap-3 py-3"><div><p className="text-sm font-medium text-ink">{request.guideName}{request.packageTitle ? ` · ${request.packageTitle}` : ''}</p><p className="mt-1 text-xs text-quiet">{dateFormatter.format(new Date(`${request.start_date}T12:00:00`))} – {dateFormatter.format(new Date(`${request.end_date}T12:00:00`))} · {request.guest_count} guests</p>{request.message && <p className="mt-2 text-xs text-quiet">{request.message}</p>}</div><span className={`shrink-0 text-xs capitalize ${request.status === 'accepted' ? 'text-leaf' : request.status === 'declined' ? 'text-danger' : 'text-clay'}`}>{request.status}</span></article>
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
