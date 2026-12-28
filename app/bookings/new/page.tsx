import Link from 'next/link'
import { connection } from 'next/server'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, CalendarDays, MapPin, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { BookingRequestForm } from './booking-request-form'

export const instant = false

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ packageId?: string }> }) {
  await connection()
  const { packageId } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/bookings/new?packageId=${packageId ?? ''}`)}`)
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'explorer') redirect('/onboarding')
  if (!packageId) notFound()

  const { data: pkg } = await supabase
    .from('tour_packages')
    .select('id, title, description, location, base_price_rmy, max_group_size, tg_id, agency_id')
    .eq('id', packageId)
    .eq('is_active', true)
    .maybeSingle()
  if (!pkg) notFound()

  const { data: guideHost } = pkg.tg_id
    ? await supabase.from('tour_guide_public_details').select('id, full_name').eq('id', pkg.tg_id).maybeSingle()
    : { data: null }
  const { data: agencyHost } = pkg.agency_id
    ? await supabase.from('tour_agency_public_profiles').select('id, agency_name').eq('id', pkg.agency_id).maybeSingle()
    : { data: null }
  const hostName = guideHost?.full_name ?? agencyHost?.agency_name ?? 'Local host'
  const today = new Date().toISOString().slice(0, 10)
  const { data: availableDateRows } = pkg.tg_id
    ? await supabase.from('tour_guide_public_availability').select('available_date').eq('tour_guide_id', pkg.tg_id).gte('available_date', today).order('available_date', { ascending: true })
    : { data: [] as { available_date: string }[] }
  const availableDates = (availableDateRows ?? []).map((row) => row.available_date)

  return (
    <main className="min-h-screen bg-[#F4F2EC] px-4 py-8 text-[#202B25] sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/packages" className="inline-flex items-center gap-2 text-sm text-[#637166] hover:text-[#163A2E]"><ArrowLeft className="h-4 w-4" /> Back to tours</Link>
        <p className="mt-7 text-xs font-semibold uppercase text-[#A25D49]">Booking request</p>
        <h1 className="mt-2 text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Request this tour</h1>
        <article className="mt-6 border-y border-[#CFCFC4] py-5">
          <h2 className="text-xl font-semibold text-[#234131]">{pkg.title}</h2>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#68736A]"><MapPin className="h-4 w-4" />{pkg.location} · Hosted by {hostName}</p>
          {pkg.description && <p className="mt-3 text-sm leading-6 text-[#566359]">{pkg.description}</p>}
          <div className="mt-4 flex flex-wrap gap-5 text-sm text-[#59645D]"><span>RM {Math.round(Number(pkg.base_price_rmy))} per guest</span><span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />Up to {pkg.max_group_size}</span><span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" />{pkg.tg_id ? `${availableDates.length} dates available` : 'Date by arrangement'}</span></div>
        </article>
        <BookingRequestForm packageId={pkg.id} maxGroupSize={pkg.max_group_size} defaultGuests={1} guideHosted={Boolean(pkg.tg_id)} availableDates={availableDates} today={today} />
        <p className="mt-5 text-xs leading-5 text-[#747A72]">This sends a pending booking request. A private group chat opens with your host after the request is created.</p>
      </div>
    </main>
  )
}
