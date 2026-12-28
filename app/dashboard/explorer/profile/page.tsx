import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { Compass, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/sign-out-button'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import Link from 'next/link'

export const instant = false

export default async function ExplorerProfilePage() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fexplorer%2Fprofile')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url, avatar_path, phone')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'explorer') redirect('/onboarding')

  const { data: explorer } = await supabase
    .from('explorers')
    .select('age, country, travel_style, planned_visit_date, search_destinations, group_type, group_age_range, dietary_requirements, special_requirements, budget_per_person_rmy, num_pax')
    .eq('id', user.id)
    .maybeSingle()

  if (!explorer) redirect('/onboarding/explorer')

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </Link>
          <div className="hidden items-center gap-4 md:flex">
            <Link href="/dashboard/explorer" className="text-sm text-[#F2ECD8] hover:text-white">Dashboard</Link>
            <Link href="/packages" className="inline-flex items-center gap-1.5 text-sm text-[#F2ECD8] hover:text-white">Explore tours <Compass className="h-4 w-4" /></Link>
            <Link href="/messages" className="text-sm text-[#F2ECD8] hover:text-white">Messages</Link>
            <SignOutButton className="text-[#F2ECD8] hover:text-white" />
          </div>
          <MobileMenu
            signedIn
            profile={{ role: 'explorer' }}
            tone="dark"
            links={[
              { href: '/dashboard/explorer', label: 'Dashboard' },
              { href: '/packages', label: 'Explore tours' },
              { href: '/messages', label: 'Messages' },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-[#C7C4B8] pb-7 sm:flex-row sm:items-center">
          <div className="h-20 w-20 shrink-0 rounded-full bg-[#3F7560] grid place-items-center font-semibold text-white">
            {profile.full_name?.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'E'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-[#A25D49]">Guest profile</p>
            <h1 className="mt-1 text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{profile.full_name ?? 'Guest'}</h1>
            {profile.phone && <p className="mt-1 text-sm text-[#59645D]">Phone {profile.phone}</p>}
            <p className="mt-2 text-sm text-[#59645D]">{explorer.country} · {explorer.travel_style ? explorer.travel_style.charAt(0).toUpperCase() + explorer.travel_style.slice(1) : 'Traveler'} traveler</p>
          </div>
        </section>

        <section className="mt-8 border border-[#CFCFC4] bg-white p-6">
          <p className="text-xs font-semibold uppercase text-[#A25D49]">Travel details</p>
          <div className="mt-4 grid gap-0 border-y border-[#D5D2C7] sm:grid-cols-2">
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Age</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.age ?? 'Not specified'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Country</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.country ?? 'Not specified'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Travel style</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.travel_style ? explorer.travel_style.charAt(0).toUpperCase() + explorer.travel_style.slice(1) : 'Not specified'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Planned visit</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.planned_visit_date ? new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' }).format(new Date(`${explorer.planned_visit_date}T12:00:00`)) : 'Not set'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Group size</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.num_pax} {explorer.num_pax === 1 ? 'guest' : 'guests'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Budget per guest</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.budget_per_person_rmy === null ? 'Flexible' : `RM ${Number(explorer.budget_per_person_rmy).toLocaleString('en-MY')}`}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Destinations</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{(explorer.search_destinations ?? []).join(', ') || 'None listed'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Dietary</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.dietary_requirements || 'No requirements listed'}</p>
            </div>
            <div className="border-b border-[#E0DDD3] px-3 py-3 first:pl-0 sm:odd:pl-0">
              <p className="text-xs text-[#848980]">Other needs</p>
              <p className="mt-1 text-sm font-medium text-[#34483A]">{explorer.special_requirements || 'No extra requirements'}</p>
            </div>
          </div>
        </section>

        <div className="mt-8 flex justify-start gap-3">
          <Link href="/dashboard/explorer" className="inline-flex h-10 items-center gap-2 bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F]">
            Back to dashboard
          </Link>
          <Link href="/packages" className="inline-flex h-10 items-center gap-2 border border-[#CFD4CC] px-4 text-sm font-medium text-[#163A2E] hover:bg-[#163A2E]/10">
            Browse tours <Users className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
