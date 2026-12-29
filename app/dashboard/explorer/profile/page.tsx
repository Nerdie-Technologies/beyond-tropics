import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import Link from 'next/link'

export default async function ExplorerProfilePage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fexplorer%2Fprofile')

  const [profile, { data: explorer }] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('explorers')
      .select('age, country, travel_style, planned_visit_date, search_destinations, group_type, group_age_range, dietary_requirements, special_requirements, budget_per_person_rmy, num_pax')
      .eq('id', user.id)
      .maybeSingle(),
  ])
  if (profile?.role !== 'explorer') redirect('/onboarding')

  if (!explorer) redirect('/onboarding/explorer')

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role="explorer" links={[{ href: '/dashboard/explorer', label: 'Dashboard' }, { href: '/packages', label: 'Explore tours' }, { href: '/messages', label: 'Messages' }]} />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-center">
          <div className="h-20 w-20 shrink-0 rounded-full bg-leaf-fill grid place-items-center font-semibold text-white">
            {profile.full_name?.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'E'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-clay">Guest profile</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{profile.full_name ?? 'Guest'}</h1>
            {profile.phone && <p className="mt-1 text-sm text-soft">Phone {profile.phone}</p>}
            <p className="mt-2 text-sm text-soft">{explorer.country} · {explorer.travel_style ? explorer.travel_style.charAt(0).toUpperCase() + explorer.travel_style.slice(1) : 'Traveler'} traveler</p>
          </div>
        </section>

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

        <div className="mt-8 flex justify-start gap-3">
          <Link href="/dashboard/explorer" className="inline-flex h-10 items-center gap-2 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover rounded-full press">
            Back to dashboard
          </Link>
          <Link href="/packages" className="inline-flex h-10 items-center gap-2 border border-line px-4 text-sm font-medium text-ink hover:bg-ink/10 rounded-full press">
            Browse tours <Users className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
