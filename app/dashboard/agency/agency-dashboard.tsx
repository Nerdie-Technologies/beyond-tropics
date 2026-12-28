'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { useState } from 'react'
import { ArrowUpRight, MapPin, Pencil, Star } from 'lucide-react'
import { CreatePackageForm, PackageManagerItem, type PackageItem } from '../tour-guide/tour-guide-dashboard'
import { SignOutButton } from '@/components/sign-out-button'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { createGuideRequest, updateAgencyProfile, type AgencyActionState } from './actions'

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
type Agency = { id: string; name: string; registrationNumber: string | null; bio: string; avatarUrl: string | null; avatarPath: string | null; applicationStatus: 'pending' | 'approved' | 'rejected' }
const initialState: AgencyActionState = {}
const dateFormatter = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })

export function AgencyDashboard({
  agency,
  packages,
  guides,
  requests,
  reviews,
}: {
  agency: Agency
  packages: PackageItem[]
  guides: GuideOption[]
  requests: GuideRequestRow[]
  reviews: Review[]
}) {
  const published = packages.filter((pkg) => pkg.is_active).length
  const pendingRequests = requests.filter((request) => request.status === 'pending').length
  const [query, setQuery] = useState('')
  const visibleGuides = guides.filter((guide) => `${guide.name} ${guide.languages.join(' ')}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-[#F2ECD8]/70 sm:block">Agency workspace</span>
            <Link href="/messages" className="text-sm text-[#F2ECD8] hover:text-white">Messages</Link>
            {agency.applicationStatus === 'approved' ? <Link href={`/agencies/${agency.id}`} className="inline-flex items-center gap-1.5 text-sm text-[#F2ECD8] hover:text-white">Public profile <ArrowUpRight className="h-4 w-4" /></Link> : <span className="text-sm text-[#F2ECD8]/60">Application {agency.applicationStatus}</span>}
            <SignOutButton className="text-[#F2ECD8] hover:text-white" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-[#C7C4B8] pb-7 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={agency.name} avatarUrl={agency.avatarUrl} avatarPath={agency.avatarPath} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-[#A25D49]">Agency profile</p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{agency.name}</h1>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${agency.applicationStatus === 'approved' ? 'bg-[#DCE9DF] text-[#215A3F]' : agency.applicationStatus === 'rejected' ? 'bg-[#F5DDDA] text-[#943F32]' : 'bg-[#F7E9C9] text-[#805E19]'}`}>Application {agency.applicationStatus}</span>
            </div>
            <p className="mt-2 text-sm text-[#59645D]">{agency.registrationNumber ? `Registration ${agency.registrationNumber}` : 'Business registration not added'}</p>
            {agency.bio && <p className="mt-3 max-w-3xl text-sm leading-6 text-[#59645D]">{agency.bio}</p>}
          </div>
          <AgencyProfileEditor agency={agency} />
        </section>

        <section className="grid grid-cols-2 divide-x divide-[#D5D2C7] border-b border-[#D5D2C7] py-5 sm:grid-cols-4">
          <Metric label="Packages" value={packages.length} detail={`${published} published`} />
          <Metric label="Guide requests" value={requests.length} detail={`${pendingRequests} waiting for a response`} />
          <Metric label="Guide network" value={guides.length} detail="Verified guides" />
          <Metric label="Reviews" value={reviews.length} detail="Recent guest feedback" />
        </section>

        <div className="grid gap-10 pt-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <section aria-labelledby="agency-packages-title">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase text-[#A25D49]">Agency listings</p><h2 id="agency-packages-title" className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Tour packages</h2></div>
              <CreatePackageForm />
            </div>
            <div className="divide-y divide-[#CFCFC4] border-y border-[#CFCFC4]">
              {packages.length ? packages.map((pkg) => <PackageManagerItem key={pkg.id} pkg={pkg} />) : (
                <div className="py-12 text-center"><MapPin className="mx-auto h-6 w-6 text-[#7D9585]" /><p className="mt-3 font-medium text-[#264B38]">No packages listed yet</p><p className="mt-1 text-sm text-[#677169]">Create an experience for your travelers.</p></div>
              )}
            </div>
          </section>

          <div className="space-y-10">
            <section aria-labelledby="guide-network-title">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase text-[#62776A]">Local partners</p><h2 id="guide-network-title" className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Book a tour guide</h2></div>
                <label className="sr-only" htmlFor="guide-search">Search guides</label>
                <input id="guide-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or language" className="h-9 w-full max-w-56 border border-[#CFD4CC] bg-white px-3 text-sm focus:border-[#3B765B] focus:outline-none" />
              </div>
              {guides.length ? (
                <div className="divide-y divide-[#D5D2C7] border-y border-[#D5D2C7]">
                  {visibleGuides.slice(0, 10).map((guide) => <GuideCard key={guide.id} guide={guide} canBook={agency.applicationStatus === 'approved'} />)}
                  {!visibleGuides.length && <p className="py-8 text-sm text-[#747A72]">No guides match your search.</p>}
                </div>
              ) : <p className="border-y border-[#D5D2C7] py-8 text-sm text-[#747A72]">No verified guides are available yet.</p>}
            </section>

            <section aria-labelledby="requests-title">
              <div className="mb-3"><p className="text-xs font-semibold uppercase text-[#62776A]">Coordination</p><h2 id="requests-title" className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Guide requests</h2></div>
              {requests.length ? <div className="divide-y divide-[#D5D2C7] border-y border-[#D5D2C7]">{requests.map((request) => <RequestRow key={request.id} request={request} />)}</div> : <p className="border-y border-[#D5D2C7] py-6 text-sm text-[#747A72]">Requests you send will be tracked here.</p>}
            </section>
          </div>
        </div>

        <section aria-labelledby="agency-reviews-title" className="mt-10 border-t border-[#C7C4B8] pt-7">
          <div className="flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase text-[#A25D49]">Guest feedback</p><h2 id="agency-reviews-title" className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Recent reviews</h2></div><span className="text-sm text-[#69746B]">{reviews.length} recent</span></div>
          {reviews.length ? <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{reviews.map((review, index) => <article key={review.id} className="border-t-2 bg-white px-4 py-4" style={{ borderColor: ['#2E7D5B', '#C46B50', '#637A92'][index % 3] }}><div className="flex justify-between gap-2"><span className="text-sm font-medium text-[#304339]">Guest review</span><span className="flex items-center gap-1 text-sm text-[#80562E]"><Star className="h-4 w-4 fill-[#E17B54] text-[#E17B54]" />{review.rating}/5</span></div><p className="mt-3 text-sm leading-5 text-[#4D5951]">{review.comment || 'This guest left a rating without a written comment.'}</p><p className="mt-3 text-xs text-[#878A82]">{dateFormatter.format(new Date(review.created_at))}</p></article>)}</div> : <p className="mt-4 border-y border-[#D5D2C7] py-8 text-sm text-[#747A72]">Guest reviews will appear here after completed tours.</p>}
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
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium text-[#234131]">{guide.name}</h3><span className="inline-flex items-center gap-1 text-xs text-[#80562E]"><Star className="h-3.5 w-3.5 fill-[#E17B54] text-[#E17B54]" />{guide.rating.toFixed(1)} ({guide.reviewCount})</span></div>
          <p className="mt-1 text-xs text-[#6D766E]">{guide.languages.join(' · ') || 'Languages not listed'}</p>
          {guide.packages.length > 0 && <p className="mt-1 text-xs text-[#6D766E]">{guide.packages.length} active {guide.packages.length === 1 ? 'package' : 'packages'}</p>}
        </div>
        <button type="button" disabled={!canBook} onClick={() => setOpen((value) => !value)} title={canBook ? 'Request this guide' : 'Agency approval is required'} className="inline-flex h-9 shrink-0 items-center gap-1.5 bg-[#2E7D5B] px-3 text-sm font-medium text-white hover:bg-[#245F47] disabled:cursor-not-allowed disabled:bg-[#929A93]">{open ? 'Close' : canBook ? 'Request' : 'Pending approval'}</button>
      </div>
      {open && <form action={formAction} className="mt-4 grid gap-3 border-l-2 border-[#8FAE91] pl-4 sm:grid-cols-2">
        <input type="hidden" name="guideId" value={guide.id} />
        <label className="space-y-1 text-xs font-medium text-[#425349]">Package (optional)<select name="packageId" defaultValue="" className={inputClass}><option value="">Discuss a custom tour</option>{guide.packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.title}</option>)}</select></label>
        <label className="space-y-1 text-xs font-medium text-[#425349]">Guests<input name="guestCount" type="number" min="1" max="100" required defaultValue="1" className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-[#425349]">Start date<input name="startDate" type="date" min={new Date().toISOString().slice(0, 10)} required className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-[#425349]">End date<input name="endDate" type="date" min={new Date().toISOString().slice(0, 10)} required className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-[#425349]">Offered fee (RM)<input name="offeredRate" type="number" min="0" step="1" placeholder="Optional" className={inputClass} /></label>
        <label className="space-y-1 text-xs font-medium text-[#425349] sm:col-span-2">Message<textarea name="message" rows={2} maxLength={1000} placeholder="Share itinerary context, group needs, or coordination details." className={inputClass} /></label>
        {state.error && <p role="alert" className="text-sm text-[#A43A2E] sm:col-span-2">{state.error}</p>}
        {state.success && <p role="status" className="text-sm text-[#2E7D5B] sm:col-span-2">{state.success}</p>}
        {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-[#A43A2E] sm:col-span-2">{error}</p>)}
        <button type="submit" disabled={isPending} className="h-9 justify-self-start bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F] disabled:opacity-50 sm:col-span-2">{isPending ? 'Sending…' : 'Send guide request'}</button>
      </form>}
    </article>
  )
}

function AgencyProfileEditor({ agency }: { agency: Agency }) {
  const [state, formAction, isPending] = useActionState(updateAgencyProfile, initialState)
  return (
    <details className="group relative shrink-0">
      <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 border border-[#C7CFC6] px-3 text-sm font-medium text-[#385040] hover:bg-[#E9EEE8] [&::-webkit-details-marker]:hidden"><Pencil className="h-3.5 w-3.5" />Edit profile</summary>
      <form action={formAction} className="absolute right-0 z-10 mt-2 w-[min(90vw,440px)] space-y-3 border border-[#CFCFC4] bg-white p-4 shadow-xl">
        <label className="block space-y-1 text-xs font-medium text-[#425349]">Agency name<input name="agencyName" required minLength={2} maxLength={120} defaultValue={agency.name} className={inputClass} /></label>
        <label className="block space-y-1 text-xs font-medium text-[#425349]">Registration number<input name="registrationNumber" maxLength={80} defaultValue={agency.registrationNumber ?? ''} className={inputClass} /></label>
        <label className="block space-y-1 text-xs font-medium text-[#425349]">Company bio<textarea name="companyBio" maxLength={1200} rows={4} defaultValue={agency.bio} className={inputClass} /></label>
        {state.error && <p role="alert" className="text-sm text-[#A43A2E]">{state.error}</p>}
        {state.success && <p role="status" className="text-sm text-[#2E7D5B]">{state.success}</p>}
        <button type="submit" disabled={isPending} className="h-9 bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F] disabled:opacity-50">{isPending ? 'Saving…' : 'Save profile'}</button>
      </form>
    </details>
  )
}

function RequestRow({ request }: { request: GuideRequestRow }) {
  return <article className="flex items-start justify-between gap-3 py-3"><div><p className="text-sm font-medium text-[#263B2E]">{request.guideName}{request.packageTitle ? ` · ${request.packageTitle}` : ''}</p><p className="mt-1 text-xs text-[#737A73]">{dateFormatter.format(new Date(`${request.start_date}T12:00:00`))} – {dateFormatter.format(new Date(`${request.end_date}T12:00:00`))} · {request.guest_count} guests</p>{request.message && <p className="mt-2 text-xs text-[#737A73]">{request.message}</p>}</div><span className={`shrink-0 text-xs capitalize ${request.status === 'accepted' ? 'text-[#2E7D5B]' : request.status === 'declined' ? 'text-[#A34738]' : 'text-[#A25D49]'}`}>{request.status}</span></article>
}

function Avatar({ name, src, small = false }: { name: string; src: string | null; small?: boolean }) {
  const size = small ? 'h-10 w-10 text-sm' : 'h-20 w-20 text-2xl'
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name} profile`} className={`${size} shrink-0 rounded-full object-cover`} />
  }
  return <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center rounded-full bg-[#3F7560] font-semibold text-white`}>{name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="px-4 first:pl-0 last:pr-0 sm:px-5"><p className="text-xs text-[#737B72]">{label}</p><p className="mt-1 text-2xl font-semibold text-[#193B2B]">{value}</p><p className="mt-1 text-xs text-[#8A8D84]">{detail}</p></div>
}

const inputClass = 'w-full border border-[#CFD4CC] bg-white px-3 py-2 text-sm text-[#25392C] placeholder:text-[#A0A69E] focus:border-[#3B765B] focus:outline-none focus:ring-2 focus:ring-[#3B765B]/15'
