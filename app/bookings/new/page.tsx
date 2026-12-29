import Link from 'next/link'
import { connection } from 'next/server'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, CalendarDays, MapPin, Users } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { BookingRequestForm } from './booking-request-form'
import { PackageGallery } from '@/components/package-gallery'
import { getPackagePhotos } from '@/lib/supabase/queries'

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
    <main className="page-shell min-h-screen py-8 text-body lg:py-12">
        <Link href="/packages" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to tours</Link>
        <p className="mt-8 type-eyebrow text-clay">Booking request</p>
        <h1 className="type-h1 mt-2 text-ink">Request this tour</h1>
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <article>
          <PackageGallery photos={await getPackagePhotos(pkg.id)} title={pkg.title} className="mb-6" />
          <h2 className="type-h3 text-ink">{pkg.title}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-quiet"><MapPin className="h-4 w-4" />{pkg.location} · Hosted by {hostName}</p>
          {pkg.description && <p className="mt-4 text-sm leading-6 text-soft">{pkg.description}</p>}
          <div className="mt-4 flex flex-wrap gap-6 text-sm text-soft"><span>RM {Math.round(Number(pkg.base_price_rmy))} per guest</span><span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />Up to {pkg.max_group_size}</span><span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" />{pkg.tg_id ? `${availableDates.length} dates available` : 'Choose any date'}</span></div>
        </article>
        <div className="glass-panel p-4 sm:p-6">
        <BookingRequestForm packageId={pkg.id} maxGroupSize={pkg.max_group_size} defaultGuests={1} guideHosted={Boolean(pkg.tg_id)} availableDates={availableDates} today={today} />
        <p className="mt-6 text-xs leading-5 text-quiet">This sends a pending booking request. A private group chat opens with your host after the request is created.</p>
        </div>
        </div>
    </main>
  )
}
