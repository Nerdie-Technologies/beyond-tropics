import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { notFound, redirect } from 'next/navigation'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import Link from 'next/link'

export default async function GuestProfilePage({ params }: { params: Promise<{ explorerId: string }> }) {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login')

  const profile = await getViewerProfile()

  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  const { explorerId } = await params
  if (!explorerId) notFound()

  const [{ data: explorerProfile }, { data: explorer }, { data: bookings }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, avatar_url, avatar_path, phone')
      .eq('id', explorerId)
      .maybeSingle(),
    supabase
      .from('explorers')
      .select('age, country, travel_style, planned_visit_date, search_destinations, group_type, group_age_range, dietary_requirements, special_requirements, budget_per_person_rmy, num_pax')
      .eq('id', explorerId)
      .maybeSingle(),
    supabase
      .from('bookings')
      .select('id, booking_date, num_pax, total_price_rmy, status, payment_status, package_id')
      .eq('explorer_id', explorerId)
      .eq('tg_id', user.id)
      .order('booking_date', { ascending: false }),
  ])
  if (!explorerProfile) notFound()

  const packageIds = [...new Set((bookings ?? []).map((b) => b.package_id))]
  const { data: packages } = packageIds.length
    ? await supabase.from('tour_packages').select('id, title').in('id', packageIds)
    : { data: [] as { id: string; title: string }[] }
  const packageById = new Map((packages ?? []).map((p) => [p.id, p.title]))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role="tour_guide" links={[{ href: '/dashboard/tour-guide', label: 'Dashboard' }, { href: '/messages', label: 'Messages' }]} />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-center">
          <div className="h-20 w-20 shrink-0 rounded-full bg-leaf-fill grid place-items-center font-semibold text-white">
            {explorerProfile.full_name?.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'G'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-quiet">Guest profile</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{explorerProfile.full_name ?? 'Guest'}</h1>
            {explorerProfile.phone && <p className="mt-1 text-sm text-soft">Phone {explorerProfile.phone}</p>}
            {explorer && (
              <p className="mt-2 text-sm text-soft">
                {explorer.country} · {explorer.travel_style ? explorer.travel_style.charAt(0).toUpperCase() + explorer.travel_style.slice(1) : 'Traveler'}
              </p>
            )}
          </div>
        </section>

        {explorer && (
          <section className="mt-8 glass-panel p-6">
            <p className="text-xs font-semibold uppercase text-clay">Travel details</p>
            <div className="mt-4 grid gap-0 border-y border-line sm:grid-cols-2">
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Age</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.age ?? 'Not specified'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Country</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.country ?? 'Not specified'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Travel style</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.travel_style ? explorer.travel_style.charAt(0).toUpperCase() + explorer.travel_style.slice(1) : 'Not specified'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Planned visit</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.planned_visit_date ? new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' }).format(new Date(`${explorer.planned_visit_date}T12:00:00`)) : 'Not set'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Group size</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.num_pax} {explorer.num_pax === 1 ? 'guest' : 'guests'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Budget per guest</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.budget_per_person_rmy === null ? 'Flexible' : `RM ${Number(explorer.budget_per_person_rmy).toLocaleString('en-MY')}`}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Destinations</p>
                <p className="mt-1 text-sm font-medium text-body">{(explorer.search_destinations ?? []).join(', ') || 'None listed'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Dietary</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.dietary_requirements || 'No requirements listed'}</p>
              </div>
              <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0">
                <p className="text-xs text-faint">Other needs</p>
                <p className="mt-1 text-sm font-medium text-body">{explorer.special_requirements || 'No extra requirements'}</p>
              </div>
            </div>
          </section>
        )}

        <section className="mt-8 glass-panel">
          <div className="border-b border-line-soft px-5 py-4">
            <h2 className="font-semibold text-ink">Bookings with you</h2>
          </div>
          <div className="divide-y divide-line">
            {(bookings ?? []).length ? (
              (bookings ?? []).map((booking) => (
                <div key={booking.id} className="flex items-center justify-between gap-3 py-4 px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{packageById.get(booking.package_id) ?? 'Tour package'}</p>
                    <p className="mt-1 text-xs text-quiet">{new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' }).format(new Date(`${booking.booking_date}T12:00:00`))} · {booking.num_pax} guests</p>
                  </div>
                  <span className={`shrink-0 text-xs capitalize ${booking.status === 'confirmed' ? 'text-leaf' : booking.status === 'cancelled' ? 'text-danger' : 'text-clay'}`}>{booking.status}</span>
                </div>
              ))
            ) : (
              <div className="px-5 py-10 text-center text-sm text-quiet">No bookings with this guest yet.</div>
            )}
          </div>
        </section>

        <div className="mt-8 flex justify-start">
          <Link href="/dashboard/tour-guide" className="inline-flex h-10 items-center gap-2 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover rounded-full press">
            Back to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
