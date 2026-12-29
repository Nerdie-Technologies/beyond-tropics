import Link from 'next/link'
import { connection } from 'next/server'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, CalendarDays, MapPin, Users } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { BookingRequestForm } from './booking-request-form'

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ packageId?: string }> }) {
  await connection()
  const { packageId } = await searchParams
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/bookings/new?packageId=${packageId ?? ''}`)}`)
  if (!packageId) notFound()

  const [profile, { data: pkg }] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('tour_packages')
      .select('id, title, description, location, base_price_rmy, max_group_size, tg_id, agency_id')
      .eq('id', packageId)
      .eq('is_active', true)
      .maybeSingle(),
  ])
  if (profile?.role !== 'explorer') redirect('/onboarding')
  if (!pkg) notFound()

  const today = new Date().toISOString().slice(0, 10)
  const [{ data: guideHost }, { data: agencyHost }, { data: availableDateRows }] = await Promise.all([
    pkg.tg_id
      ? supabase.from('tour_guide_public_details').select('id, full_name').eq('id', pkg.tg_id).maybeSingle()
      : { data: null },
    pkg.agency_id
      ? supabase.from('tour_agency_public_profiles').select('id, agency_name').eq('id', pkg.agency_id).maybeSingle()
      : { data: null },
    pkg.tg_id
      ? supabase.from('tour_guide_public_availability').select('available_date').eq('tour_guide_id', pkg.tg_id).gte('available_date', today).order('available_date', { ascending: true })
      : { data: [] as { available_date: string }[] },
  ])
  const hostName = guideHost?.full_name ?? agencyHost?.agency_name ?? 'Local host'
  const availableDates = (availableDateRows ?? []).map((row) => row.available_date)

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-body sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/packages" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to tours</Link>
        <p className="mt-7 text-xs font-semibold uppercase text-clay">Booking request</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Request this tour</h1>
        <article className="mt-6 border-y border-line py-5">
          <h2 className="text-xl font-semibold text-ink">{pkg.title}</h2>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-quiet"><MapPin className="h-4 w-4" />{pkg.location} · Hosted by {hostName}</p>
          {pkg.description && <p className="mt-3 text-sm leading-6 text-soft">{pkg.description}</p>}
          <div className="mt-4 flex flex-wrap gap-5 text-sm text-soft"><span>RM {Math.round(Number(pkg.base_price_rmy))} per guest</span><span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />Up to {pkg.max_group_size}</span><span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" />{pkg.tg_id ? `${availableDates.length} dates available` : 'Date by arrangement'}</span></div>
        </article>
        <BookingRequestForm packageId={pkg.id} maxGroupSize={pkg.max_group_size} defaultGuests={1} guideHosted={Boolean(pkg.tg_id)} availableDates={availableDates} today={today} />
        <p className="mt-5 text-xs leading-5 text-quiet">This sends a pending booking request. A private group chat opens with your host after the request is created.</p>
      </div>
    </main>
  )
}
